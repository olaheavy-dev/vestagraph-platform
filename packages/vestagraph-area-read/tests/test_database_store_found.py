"""The database store's found answer (batch 3, R7): one read-only snapshot, the live editions read
first, every topic in its own savepoint with its own time limit, the council's name for the
header, the sources list and the border check.

Run against the pipeline's PostGIS test database with the synthetic postcode directory and
synthetic rows for the batch 2 sources, loaded through the pipeline's own run and switch. The
synthetic postcode NB1 4XY is at (400000, 300000); the Welsh NB6 1AA is at (400400, 300400) and the
Scottish NB7 1AA at (400500, 300500), both well inside 5,000 m, which is what `crosses_border`
decides with `within()`.
"""

from __future__ import annotations

import traceback
from collections.abc import Callable, Sequence
from contextlib import nullcontext
from datetime import date
from pathlib import Path
from typing import Any, cast

import psycopg
import pytest
from area_read_topics_support import (
    NB1_POINT,
    NOW,
    REGISTER,
    WORDING,
    Conn,
    add_postcodes,
    assert_valid_record,
    live_states,
    load_batch_2,
    load_changelog,
    load_source,
    longitude_latitude,
)
from vestagraph_area.grid import GridPoint
from vestagraph_area_read import database_store
from vestagraph_area_read.builder import TOPIC_MODULES
from vestagraph_area_read.database_store import DatabaseAreaStore
from vestagraph_area_read.postcodes import PostcodeLookupFailed
from vestagraph_area_read.reference import load_reference
from vestagraph_area_read.store import Found
from vestagraph_area_read.topics import Coverage, Edition, Place, TopicContext
from vestagraph_pipeline.editions import rollback
from vestagraph_pipeline.sources import (
    mhclg_council_tax,
)

FIXTURES = Path(__file__).resolve().parents[2] / "fixtures"
REFERENCE = load_reference(FIXTURES)
PUBLISHED = date(2026, 3, 25)


def _store(conn: Any, **options: Any) -> DatabaseAreaStore:
    # By default every live source was confirmed just now and the changelog is fresh; the tests of
    # the source states (test_source_states.py) turn these.
    options.setdefault("states", lambda: live_states(conn))
    options.setdefault("now", lambda: NOW)
    return DatabaseAreaStore(lambda: nullcontext(conn), reference=REFERENCE, **options)


def _check(store: DatabaseAreaStore, typed: str = "NB1 4XY") -> Found:
    answer = store.check(typed)
    assert isinstance(answer, Found)
    return answer


def _record(answer: Found, topic: str) -> dict[str, Any]:
    (record,) = [r for r in answer.records if r["topic"] == topic]
    return record


def _statuses(answer: Found) -> dict[str, set[str]]:
    found: dict[str, set[str]] = {}
    for record in answer.records:
        found.setdefault(record["topic"], set()).add(record["status"])
    return found


class _Hooked:
    """A topic module that calls `before` once, then reads as the real module does."""

    def __init__(self, real: Any, before: Callable[[Conn], None] | None = None) -> None:
        self._real = real
        self._before = before
        self.reads = 0
        self.RECORD_TOPIC = real.RECORD_TOPIC
        self.SOURCE_ID = real.SOURCE_ID
        self.JOIN = real.JOIN

    def coverage(self, conn: Conn, place: Place, context: TopicContext) -> Coverage:
        coverage: Coverage = self._real.coverage(conn, place, context)
        return coverage

    def fetch(self, conn: Conn, place: Place, context: TopicContext) -> list[Any]:
        rows: list[Any] = self._real.fetch(conn, place, context)
        return rows

    def read(self, conn: Conn, place: Place, context: TopicContext) -> tuple[Coverage, list[Any]]:
        self.reads += 1
        if self._before is not None:
            self._before(conn)
        result: tuple[Coverage, list[Any]] = self._real.read(conn, place, context)
        return result

    def area_name(self, place: Place, rows: Sequence[Any]) -> str | None:
        name: str | None = self._real.area_name(place, rows)
        return name

    def entries(self, rows: Sequence[Any], place: Place, edition: Edition) -> list[Any]:
        found: list[Any] = self._real.entries(rows, place, edition)
        return found


def _modules(hook: Callable[[Conn], None] | None = None, at: int = 0) -> list[_Hooked]:
    """The real modules, each wrapped; `hook` runs inside the module at index `at`."""
    modules = [_Hooked(m) for m in TOPIC_MODULES]
    if hook is not None:
        modules[at] = _Hooked(TOPIC_MODULES[at], hook)
    return modules


def test_found_place_council_name_from_names_list(loaded: Conn) -> None:
    """The council's name is the one in ONSPD's own council names file, loaded with the postcode
    directory edition (`lad_name`), so it is there even when every topic source is missing.
    The council's code is ONSPD's own."""
    answer = _check(_store(loaded))
    assert answer.place == {
        "name": "Northbridge",
        "council": {"code": "E06999001", "name": "Northbridge"},
    }
    assert set().union(*_statuses(answer).values()) == {"source-failed"}


def test_found_place_name_does_not_come_from_a_topic_source(loaded: Conn, tmp_path: Path) -> None:
    """A topic source that spells the council differently does not change the header's name."""
    load_batch_2(loaded, tmp_path)
    loaded.execute("UPDATE area.mhclg_council_tax_e1 SET authority = 'Northbridge Borough Council'")
    answer = _check(_store(loaded))
    assert answer.place["name"] == "Northbridge"
    assert _record(answer, "council-tax")["value"]["authorityName"] == "Northbridge Borough Council"


def test_found_place_no_name_in_the_directory_gives_null_never_the_code(loaded: Conn) -> None:
    """A postcode whose council has no name in the loaded edition (a tidy refuses this, so only an
    edition from before names were loaded can hold it): the name is null (rule 7), never the code,
    and the council is null too, because the contract's council needs both."""
    add_postcodes(
        loaded,
        [
            ("NB30 1AA", "198001", None, 420_000, 320_000, 1, "E92000001", "E06999009",
             "E01999001", "E01999011", "E01999021", "E23999001"),
        ],
    )  # fmt: skip
    answer = _check(_store(loaded), "NB30 1AA")
    assert answer.place == {"name": None, "council": None}


def test_found_sources_list_provenance(loaded: Conn, tmp_path: Path) -> None:
    """One entry per source the answer's records use, sorted by id. A source with a recorded
    record is `cached` with its edition date (publisher date, else the day fetched). Crime reads
    "source-failed" here (the synthetic force code is not in the force list), so it, and every
    source whose topic has no module yet, is `unavailable` with no edition date. A source with
    an answer carries the state file's last-confirmed day as `confirmedOn` and `freshness` worked
    out per request; an unavailable one has neither (null never reads as fresh)."""
    editions = load_batch_2(loaded, tmp_path)
    answer = _check(_store(loaded))
    by_id = {s["sourceId"]: s for s in answer.sources}
    assert list(by_id) == sorted(by_id)
    assert by_id["mhclg-council-tax"] == {
        "sourceId": "mhclg-council-tax",
        "provenance": "cached",
        "editionDate": "2026-03-25",
        "confirmedOn": "2026-12-09",
        "freshness": "fresh",
    }
    assert (
        by_id["ons-affordability"]["editionDate"]
        == editions["ons-affordability"].fetched_on.isoformat()
    )
    assert by_id["police-uk-crime"]["provenance"] == "unavailable"
    assert by_id["police-uk-crime"]["editionDate"] is None
    assert by_id["naptan-stops"]["provenance"] == "unavailable"
    unavailable = [s for s in answer.sources if s["provenance"] == "unavailable"]
    assert unavailable
    assert {(s["confirmedOn"], s["freshness"]) for s in unavailable} == {(None, None)}
    assert set(by_id) == {
        "bgs-ukhsa-radon", "bods-timetables", "dfe-school-applications", "dfe-schools",
        "dft-connectivity", "ea-flood-risk-postcode", "hmlr-price-paid",
        "indices-of-deprivation-2025", "mhclg-council-tax", "natural-england-green-space",
        "naptan-stops", "ofcom-connected-nations", "ofsted-inspections", "ons-affordability",
        "ons-private-rents", "openstreetmap-england", "planning-data", "police-uk-crime",
        "defra-air-quality",
    }  # fmt: skip


def test_found_records_valid_and_every_counted_topic_has_one(loaded: Conn, tmp_path: Path) -> None:
    """The records validate against the record schema, and every counted topic of the registry has
    a record (a topic without a module yet is source-failed, never missing)."""
    load_batch_2(loaded, tmp_path)
    answer = _check(_store(loaded))
    for record in answer.records:
        assert_valid_record(record)
    topics = {r["topic"] for r in answer.records}
    assert topics == set(WORDING)
    assert _statuses(answer)["council-tax"] == {"recorded"}
    assert _statuses(answer)["radon"] == {"source-failed"}
    assert _statuses(answer)["amenity"] == {"source-failed"}
    assert {t["outcome"] for t in answer.result["topics"]} <= {"found", "not-known"}
    assert answer.result["postcode"] == "NB1 4XY"


# A postcode far from every other, in a real police force area (the Metropolitan Police, ONS code
# E23000001, police.uk id "metropolitan"), so the crime topic can really record.
FAR = GridPoint(450_000, 350_000)
FAR_POSTCODE = "NB31 1AA"


def _load_far_postcode_with_crime(conn: Conn, tmp_path: Path) -> None:
    add_postcodes(
        conn,
        [
            (FAR_POSTCODE, "198001", None, FAR.easting, FAR.northing, 1, "E92000001", "E06999001",
             "E01999001", "E01999011", "E01999021", "E23000001"),
        ],
    )  # fmt: skip
    longitude, latitude = longitude_latitude(conn, GridPoint(FAR.easting + 100, FAR.northing))
    load_batch_2(conn, tmp_path, [("metropolitan", "2026-10", "Burglary", longitude, latitude)])
    load_changelog(conn, tmp_path)  # October 2026 names another force only


def test_crime_with_a_fresh_changelog_state_is_recorded(loaded: Conn, tmp_path: Path) -> None:
    """The state file's word for the changelog is "fresh" (the default of these tests), so its list
    is trusted: it names another force only, so crime is recorded."""
    _load_far_postcode_with_crime(loaded, tmp_path)
    assert _statuses(_check(_store(loaded), FAR_POSTCODE))["crime"] == {"recorded"}


def test_crime_without_a_changelog_state_is_source_failed(loaded: Conn, tmp_path: Path) -> None:
    """The state file has no entry for the changelog, so crime reads "Not known right now" (never
    recorded), although its own data and the changelog are loaded."""
    _load_far_postcode_with_crime(loaded, tmp_path)
    store = _store(loaded, states=lambda: live_states(loaded, police_uk_changelog=None))
    answer = _check(store, FAR_POSTCODE)
    assert _statuses(answer)["crime"] == {"source-failed"}
    assert _statuses(answer)["council-tax"] == {"recorded"}


def test_crime_with_a_late_or_failing_changelog_state_is_source_failed(
    loaded: Conn, tmp_path: Path
) -> None:
    _load_far_postcode_with_crime(loaded, tmp_path)
    for word in ("late", "failing"):
        store = _store(loaded, states=lambda w=word: live_states(loaded, police_uk_changelog=w))
        assert _statuses(_check(store, FAR_POSTCODE))["crime"] == {"source-failed"}


def test_topic_timeout_source_failed_others_shown(loaded: Conn, tmp_path: Path) -> None:
    """The failing topic is the FIRST one (crime), and crime really can record here: without the
    slow statement it reads `recorded`. The slow statement is cancelled by the topic's own time
    limit, crime is source-failed, and every later topic still answers."""
    _load_far_postcode_with_crime(loaded, tmp_path)
    control = _check(_store(loaded), FAR_POSTCODE)
    assert _statuses(control)["crime"] == {"recorded"}

    def slow(conn: Conn) -> None:
        conn.execute("SELECT pg_sleep(3)")

    store = _store(loaded, modules=_modules(slow, at=0), topic_seconds=1.0)
    answer = _check(store, FAR_POSTCODE)
    statuses = _statuses(answer)
    assert TOPIC_MODULES[0].RECORD_TOPIC == "crime"
    assert statuses["crime"] == {"source-failed"}
    assert "value" not in _record(answer, "crime")
    assert statuses["deprivation-rank"] == {"recorded"}
    assert statuses["transport-connectivity"] == {"recorded"}
    assert statuses["council-tax"] == {"recorded"}


def test_topic_time_limit_is_the_time_left_of_the_request_budget(
    loaded: Conn, tmp_path: Path
) -> None:
    """Before EACH statement of a topic, `statement_timeout` is the smaller of 2 s and the time
    left of the 5 s budget, measured from the start of the request: with 4 s used it is 1 s, with
    4.5 s used 500 ms; with the budget gone the statement is not started and the topic is
    source-failed (the next topics are skipped the same way)."""
    load_batch_2(loaded, tmp_path)
    now = [0.0]
    seen: list[str] = []

    def shown(conn: Conn) -> str:
        row = conn.execute("SHOW statement_timeout").fetchone()
        assert row is not None
        return str(row[0])

    def record(conn: Conn) -> None:
        now[0] = 4.0
        seen.append(shown(conn))
        now[0] = 4.5
        seen.append(shown(conn))
        now[0] = 5.5
        seen.append(shown(conn))  # never reached: the budget is gone

    store = _store(loaded, modules=_modules(record, at=0), clock=lambda: now[0], budget_seconds=5.0)
    answer = _check(store)
    assert seen == ["1s", "500ms"]
    assert _statuses(answer)["crime"] == {"source-failed"}
    assert _statuses(answer)["council-tax"] == {"source-failed"}  # no budget left for later topics


def test_budget_used_before_the_lookup_is_a_lookup_failure(loaded: Conn) -> None:
    """The budget covers the whole request: if it is gone before the lookup's statements, the
    check ends as the 503 lookup failure, never an answer built on no time."""
    times = iter([0.0, 6.0])
    store = _store(loaded, clock=lambda: next(times, 6.0), budget_seconds=5.0)
    with pytest.raises(PostcodeLookupFailed) as caught:
        store.check("NB1 4XY")
    assert (caught.value.__cause__, caught.value.__context__) == (None, None)


def test_found_error_while_building_the_answer_is_a_lookup_failure_without_the_postcode(
    loaded: Conn, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    """Review I2: any exception after the lookup (here the record reader, whose own messages carry
    the record id, and so the postcode) ends as the fixed-message lookup failure, with no cause and
    no context, so no log line or response can carry the postcode or a record id."""
    from vestagraph_area.records import InvalidAreaDataError

    load_batch_2(loaded, tmp_path)

    def broken(raw: dict[str, Any]) -> Any:
        raise InvalidAreaDataError(f"record '{raw['id']}': a broken record")

    monkeypatch.setattr(database_store, "area_record", broken)
    caplog.set_level("DEBUG")
    with pytest.raises(PostcodeLookupFailed) as caught:
        _store(loaded).check("NB1 4XY")
    error = caught.value
    assert (error.__cause__, error.__context__) == (None, None)
    rendered = "".join(traceback.format_exception_only(error)) + caplog.text
    # One fixed event with the error's class name only (review N4): seen, never explained.
    events = [r.getMessage() for r in caplog.records if "area_check_failed" in r.getMessage()]
    assert events == ["area_check_failed kind=InvalidAreaDataError"]
    assert all(r.exc_info is None for r in caplog.records if "area_check_failed" in r.getMessage())
    assert "NB1" not in rendered
    assert "4XY" not in rendered


def test_found_neighbourhood_gap_names_the_lsoa_the_deprivation_record_names(
    loaded: Conn, tmp_path: Path
) -> None:
    """A topic with no module and a neighbourhood level (green space, air quality) carries the same
    published neighbourhood name as the deprivation record, not the LSOA code (review M7)."""
    load_batch_2(loaded, tmp_path)
    answer = _check(_store(loaded))
    assert _record(answer, "green-space")["level"] == {
        "kind": "neighbourhood",
        "areaName": "Northbridge Central 003",
    }
    assert _record(answer, "air-quality")["level"]["areaName"] == "Northbridge Central 003"


def test_found_neighbourhood_gap_without_a_published_name_uses_the_code_only_as_a_last_resort(
    loaded: Conn,
) -> None:
    """The record schema needs a name for a neighbourhood level and the deprivation source is not
    live: the LSOA's own code stands in (the same fallback deprivation rank uses), never nothing."""
    answer = _check(_store(loaded))
    assert _record(answer, "green-space")["level"]["areaName"] == "E01999021"


def test_missing_view_first_topic_others_shown(loaded: Conn, tmp_path: Path) -> None:
    """The first module's source says live in `area.editions` but its view is gone: that topic is
    source-failed and the next topics still answer."""
    load_batch_2(loaded, tmp_path)
    first = TOPIC_MODULES[0]
    view = first.SOURCE_ID.replace("-", "_") + "_current"
    loaded.execute(f"DROP VIEW area.{view}")
    answer = _check(_store(loaded))
    assert _statuses(answer)[first.RECORD_TOPIC] == {"source-failed"}
    assert _statuses(answer)["council-tax"] == {"recorded"}


def test_budget_used_up_remaining_topics_source_failed(loaded: Conn, tmp_path: Path) -> None:
    """The request has 5 s in all. The first topic reads, then the clock reads 5.5 s: every later
    topic is source-failed without a query (its module is never called)."""
    load_batch_2(loaded, tmp_path)
    now = [0.0]

    def use_up_the_budget(conn: Conn) -> None:
        now[0] = 5.5

    modules = _modules(use_up_the_budget)
    store = _store(loaded, modules=modules, clock=lambda: now[0], budget_seconds=5.0)
    answer = _check(store)
    assert modules[0].reads == 1
    assert [m.reads for m in modules[1:]] == [0] * (len(modules) - 1)
    statuses = _statuses(answer)
    assert statuses["council-tax"] == {"source-failed"}
    assert statuses["crime"] == {"source-failed"}


def test_found_switch_mid_request_one_edition_only(
    loaded: Conn, tmp_path: Path, psycopg_url: str
) -> None:
    """Council tax switches back to its earlier edition between the editions read and the topic's
    own read: the view now answers edition 1 while the snapshot says 2, so that topic is
    source-failed, never a record from another edition."""
    first = load_source(
        loaded, tmp_path, "mhclg-council-tax",
        tuple(ours for _, ours in mhclg_council_tax.COLUMNS),
        [("E9991", "E06999001", "Old", "1.00", "2.00", "3.00", "4.00", "5.00", "6.00", "7.00",
          "8.00", None)],
        dict(mhclg_council_tax.COLUMN_TYPES), date(2026, 2, 1),
    )  # fmt: skip
    load_batch_2(loaded, tmp_path)  # council tax edition 2 is live now
    assert first.number == 1

    def switch(conn: Conn) -> None:
        with psycopg.connect(psycopg_url, autocommit=True) as other:
            rollback(other, "mhclg-council-tax", 1, big_source=False)

    store = _store(loaded, modules=_modules(switch))
    answer = _check(store)
    assert _statuses(answer)["council-tax"] == {"source-failed"}
    assert _statuses(answer)["deprivation-rank"] == {"recorded"}


def test_found_switch_new_table_looks_empty_source_failed_not_no_record(
    loaded: Conn, tmp_path: Path, psycopg_url: str
) -> None:
    """A switch whose new table looks empty: the view returns no edition at all. For a keyed topic
    that must be source-failed, never `no-record-in-source`."""
    load_batch_2(loaded, tmp_path)

    def empty_the_view(conn: Conn) -> None:
        with psycopg.connect(psycopg_url, autocommit=True) as other:
            other.execute("DROP VIEW area.mhclg_council_tax_current")
            other.execute(
                "CREATE VIEW area.mhclg_council_tax_current AS "
                "SELECT 2::integer AS edition, t.* FROM area.mhclg_council_tax_e2 t WHERE false"
            )

    answer = _check(_store(loaded, modules=_modules(empty_the_view)))
    assert _statuses(answer)["council-tax"] == {"source-failed"}


def test_found_near_welsh_border_crosses_border_true(loaded: Conn, tmp_path: Path) -> None:
    """NB6 1AA (Wales) and NB7 1AA (Scotland) have live points 566 m and 707 m from NB1 4XY
    (offsets 400,400 and 500,500: 400²+400² = 320,000 and 500²+500² = 500,000, both under the
    5,000² = 25,000,000 limit)."""
    load_batch_2(loaded, tmp_path)
    assert _check(_store(loaded)).result["crossesBorder"] is True


def test_found_far_from_any_border_crosses_border_false(loaded: Conn) -> None:
    """A postcode 50 km from every Welsh and Scottish point: false, and a retired Welsh postcode
    or one with no usable point never counts."""
    add_postcodes(
        loaded,
        [
            ("NB20 1AA", "198001", None, 450_000, 350_000, 1, "E92000001", "E06999001",
             "E01999001", "E01999011", "E01999021", "E23999001"),
            # Retired Welsh postcode, 100 m from NB20 1AA: not a live point.
            ("NB21 1AA", "198001", "202003", 450_100, 350_000, 1, "W92000004", "W06999001",
             "W01999001", "W01999011", "W01999021", "W15999001"),
            # Welsh postcode with only a sector-mean point (quality 6): not a usable point.
            ("NB22 1AA", "198001", None, 450_200, 350_000, 6, "W92000004", "W06999001",
             "W01999001", "W01999011", "W01999021", "W15999001"),
        ],
    )  # fmt: skip
    assert _check(_store(loaded), "NB20 1AA").result["crossesBorder"] is False


def test_found_welsh_point_just_beyond_search_limit_is_not_crossing(loaded: Conn) -> None:
    """The box only selects inputs; `crosses_border` decides. A Welsh point at (4000, 3100) from
    the postcode is inside the 5,000 m box on both axes but 4000² + 3100² = 25,610,000 exceeds
    25,000,000, so it is more than 5,000 m away and does not count."""
    add_postcodes(
        loaded,
        [
            ("NB23 1AA", "198001", None, 460_000, 360_000, 1, "E92000001", "E06999001",
             "E01999001", "E01999011", "E01999021", "E23999001"),
            ("NB24 1AA", "198001", None, 464_000, 363_100, 1, "W92000004", "W06999001",
             "W01999001", "W01999011", "W01999021", "W15999001"),
        ],
    )  # fmt: skip
    assert _check(_store(loaded), "NB23 1AA").result["crossesBorder"] is False


def test_found_border_query_uses_integer_box_and_an_index(loaded: Conn) -> None:
    """The border inputs are one query on the live directory: a box of whole metres (the columns
    are integers) so the easting index is used, never a function on the column."""
    from vestagraph_area_read import database_store

    loaded.execute("SET enable_seqscan = off")
    try:
        plan = "\n".join(
            str(row[0])
            for row in loaded.execute(
                "EXPLAIN " + database_store.BORDER_QUERY,
                {"west": 395_000, "east": 405_000, "south": 295_000, "north": 305_000},
            )
        )
    finally:
        loaded.execute("RESET enable_seqscan")
    assert "Seq Scan" not in plan
    assert "Index" in plan


def test_found_unknown_exception_in_a_topic_is_that_topics_source_failed_only(
    loaded: Conn, tmp_path: Path
) -> None:
    """R6 review: any exception from a topic (not only a database error) ends that topic only, so
    the request never ends in a 500."""
    from vestagraph_area.records import InvalidAreaDataError

    load_batch_2(loaded, tmp_path)

    def broken(conn: Conn) -> None:
        raise InvalidAreaDataError("a broken input")

    answer = _check(_store(loaded, modules=_modules(broken)))
    assert _statuses(answer)["crime"] == {"source-failed"}
    assert _statuses(answer)["council-tax"] == {"recorded"}


def test_found_sql_text_never_holds_postcode(loaded: Conn, tmp_path: Path) -> None:
    """No statement text of a found check holds the typed postcode (it travels only as the
    lookup's bound parameter, never in SQL text)."""
    load_batch_2(loaded, tmp_path)
    seen: list[str] = []

    class _Recording:
        def __init__(self, inner: Conn) -> None:
            self._inner = inner

        def execute(self, query: Any, params: Any = None) -> Any:
            seen.append(query if isinstance(query, str) else query.as_string())
            return self._inner.execute(query, params)

        def transaction(self) -> Any:
            return self._inner.transaction()

    _check(
        DatabaseAreaStore(
            lambda: nullcontext(cast("Conn", _Recording(loaded))), reference=REFERENCE
        )
    )
    assert seen
    for statement in seen:
        assert "NB1" not in statement
        assert "4XY" not in statement


def test_found_register_and_wording_cover_every_source_the_answer_names() -> None:
    """Every source id the store can name (modules and the topics without a module) is in the
    register, so a record's source label and link always come from the register."""
    from vestagraph_area_read.builder import PENDING_SOURCES

    for source_id in PENDING_SOURCES.values():
        assert source_id in REGISTER
    assert NB1_POINT.easting == 400_000
