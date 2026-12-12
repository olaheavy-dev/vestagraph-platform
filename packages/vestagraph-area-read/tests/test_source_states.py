"""Missing, late and failed sources (R8; design, "Missing, late and failed sources", rule 7): one
test per row of the status table, against the pipeline's PostGIS test database with synthetic rows.

Lateness is worked out per request from the state file's last-confirmed time and the register's
`allowedAge`, never from the state file's word. The crime source's allowed age is P45D, so the
worked example uses it: last confirmed 1 Oct 2026 00:00 UTC; checked 16 Nov 2026 00:00 UTC is 46
days (1 Oct to 31 Oct is 30 days, 1 Nov to 16 Nov is 16 more), which is more than 45: late. Checked
15 Nov 2026 00:00 UTC it is 45 days: not more than 45, so not late.
"""

from __future__ import annotations

import json
import os
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

from area_read_support import Conn
from area_read_topics_support import (
    NOW,
    assert_valid_record,
    live_states,
    load_batch_2,
)
from test_database_store_found import (
    FAR_POSTCODE,
    _check,
    _load_far_postcode_with_crime,
    _record,
    _statuses,
    _store,
)
from vestagraph_area_read.reference import read_register
from vestagraph_area_read.state import StateFile, is_late, parse_allowed_age

CONFIRMED = datetime(2026, 10, 1, tzinfo=UTC)
LONG_AGO = datetime(2020, 1, 1, tzinfo=UTC)  # past the P400D allowed age
DEPRIVATION = "indices-of-deprivation-2025"


def _crime_store(conn: Conn, now: datetime, **overrides: Any) -> Any:
    return _store(
        conn,
        states=lambda: live_states(conn, confirmed=CONFIRMED, **overrides),
        now=lambda: now,
    )


def test_late_source_no_rows_no_record_in_source_freshness_late(
    loaded: Conn, tmp_path: Path
) -> None:
    """A late source whose query finds nothing reads `no-record-in-source` with no value (a
    `stale` record needs a value), and `found.sources` says `late`. The record validates."""
    load_batch_2(loaded, tmp_path)
    loaded.execute(
        "UPDATE area.indices_of_deprivation_2025_e1 SET imd_rank = NULL, imd_decile = NULL "
        "WHERE lsoa_code = 'E01999021'"
    )
    store = _store(
        loaded,
        states=lambda: live_states(loaded, indices_of_deprivation_2025__confirmed=LONG_AGO),
    )
    answer = _check(store)
    record = _record(answer, "deprivation-rank")
    assert record["status"] == "no-record-in-source"
    assert "value" not in record
    assert_valid_record(record)
    by_id = {s["sourceId"]: s for s in answer.sources}
    assert by_id[DEPRIVATION]["freshness"] == "late"
    assert by_id[DEPRIVATION]["confirmedOn"] == "2020-01-01"
    assert by_id[DEPRIVATION]["provenance"] == "cached"
    assert by_id["mhclg-council-tax"]["freshness"] == "fresh"


def test_late_source_records_stale_value_kept(loaded: Conn, tmp_path: Path) -> None:
    """The worked example: allowed age P45D, last confirmed 1 Oct 2026 00:00 UTC. At 16 Nov 2026
    00:00 UTC that is 46 days, so the crime record is `stale` and keeps its value; at 15 Nov 2026
    00:00 UTC it is 45 days, so it is `recorded`. The value is the same either way."""
    assert parse_allowed_age("P45D") == timedelta(days=45)
    _load_far_postcode_with_crime(loaded, tmp_path)
    assert read_register(
        Path(__file__).resolve().parents[2] / "fixtures" / "reference" / "source-register.json"
    )["police-uk-crime"].allowed_age == timedelta(days=45)

    on_time = _check(_crime_store(loaded, datetime(2026, 11, 15, tzinfo=UTC)), FAR_POSTCODE)
    late = _check(_crime_store(loaded, datetime(2026, 11, 16, tzinfo=UTC)), FAR_POSTCODE)
    assert _statuses(on_time)["crime"] == {"recorded"}
    assert _statuses(late)["crime"] == {"stale"}
    assert _record(late, "crime")["value"] == _record(on_time, "crime")["value"]
    assert_valid_record(_record(late, "crime"))
    assert _record(late, "crime")["label"] == _record(on_time, "crime")["label"]
    by_id = {s["sourceId"]: s for s in late.sources}
    assert by_id["police-uk-crime"]["freshness"] == "late"
    assert by_id["police-uk-crime"]["confirmedOn"] == "2026-10-01"
    assert {s["sourceId"]: s for s in on_time.sources}["police-uk-crime"]["freshness"] == "fresh"


def test_lateness_ignores_state_file_word(loaded: Conn, tmp_path: Path) -> None:
    """A state file written hours ago says "fresh" for a source whose last confirmation is now
    past its allowed age: it reads `stale`. One that says "late" for a source confirmed within its
    age reads `recorded`: the word is not used for lateness."""
    _load_far_postcode_with_crime(loaded, tmp_path)
    after = datetime(2026, 11, 16, tzinfo=UTC)
    word_fresh = _crime_store(loaded, after, police_uk_crime="fresh")
    assert _statuses(_check(word_fresh, FAR_POSTCODE))["crime"] == {"stale"}
    word_late = _crime_store(loaded, datetime(2026, 11, 15, tzinfo=UTC), police_uk_crime="late")
    assert _statuses(_check(word_late, FAR_POSTCODE))["crime"] == {"recorded"}


def test_failing_source_within_age_recorded(loaded: Conn, tmp_path: Path) -> None:
    """The last run failed but the live edition is within its age: the fact is shown as recorded,
    and `found.sources` says fresh (the live edition is still the checked one)."""
    _load_far_postcode_with_crime(loaded, tmp_path)
    store = _crime_store(loaded, datetime(2026, 11, 15, tzinfo=UTC), police_uk_crime="failing")
    answer = _check(store, FAR_POSTCODE)
    assert _statuses(answer)["crime"] == {"recorded"}
    assert {s["sourceId"]: s for s in answer.sources}["police-uk-crime"]["freshness"] == "fresh"


def test_missing_state_file_every_topic_source_failed(loaded: Conn, tmp_path: Path) -> None:
    """No state file (the provider gives None), a path that does not exist, and an unreadable one:
    every topic reads source-failed with no value, although every edition is loaded and live, and
    every source is unavailable with no dates."""
    load_batch_2(loaded, tmp_path)
    unreadable = tmp_path / "garbage.json"
    unreadable.write_text("{not json", encoding="utf-8")
    providers = [lambda: None, StateFile(tmp_path / "missing.json"), StateFile(unreadable)]
    for provider in providers:
        answer = _check(_store(loaded, states=provider))
        assert set().union(*_statuses(answer).values()) == {"source-failed"}
        assert all("value" not in record for record in answer.records)
        assert {(s["provenance"], s["confirmedOn"], s["freshness"]) for s in answer.sources} == {
            ("unavailable", None, None)
        }
        assert answer.place["name"] == "Northbridge"  # the header still comes from the lookup


def test_not_cleared_source_source_failed(loaded: Conn, tmp_path: Path) -> None:
    """The pipeline lists only cleared sources, so a live edition with no entry in the state file
    (its register record is not cleared) is source-failed; the other topics are unaffected."""
    load_batch_2(loaded, tmp_path)
    store = _store(loaded, states=lambda: live_states(loaded, mhclg_council_tax=None))
    answer = _check(store)
    assert _statuses(answer)["council-tax"] == {"source-failed"}
    assert "value" not in _record(answer, "council-tax")
    assert _statuses(answer)["deprivation-rank"] == {"recorded"}
    by_id = {s["sourceId"]: s for s in answer.sources}
    assert by_id["mhclg-council-tax"]["provenance"] == "unavailable"


def test_source_failed_never_zero_or_none(loaded: Conn, tmp_path: Path) -> None:
    """A source-failed record carries no value at all: not zero, not none, not an empty list, and
    its gap label is the wording's "not known right now" one."""
    load_batch_2(loaded, tmp_path)
    answer = _check(_store(loaded, states=lambda: None))
    for record in answer.records:
        assert record["status"] == "source-failed"
        assert "value" not in record
        assert "note" not in record
        assert_valid_record(record)
    text = json.dumps(answer.records)
    assert '"count": 0' not in text


def test_lateness_is_a_strict_difference_in_utc() -> None:
    """More than the allowed age is late; exactly the allowed age is not; never confirmed or no
    readable allowed age is late. Across the clock change (UTC+1 to UTC) the difference is counted
    in UTC, not by wall clocks."""
    day = timedelta(days=1)
    assert not is_late(CONFIRMED, 45 * day, CONFIRMED + 45 * day)
    assert is_late(CONFIRMED, 45 * day, CONFIRMED + 45 * day + timedelta(seconds=1))
    assert is_late(None, 45 * day, NOW)
    assert is_late(CONFIRMED, None, NOW)
    assert parse_allowed_age("P1Y") is None
    assert parse_allowed_age("P2W1D") == timedelta(days=15)


def test_state_file_read_again_when_it_changes(tmp_path: Path) -> None:
    path = tmp_path / "data-state.json"
    provider = StateFile(path)
    assert provider() is None  # no file yet
    entry = {
        "state": "fresh",
        "late": False,
        "edition": 3,
        "publisherDate": "2026-10-01",
        "lastConfirmedAt": "2026-10-02T03:00:00+00:00",
    }
    path.write_text(json.dumps({"police-uk-crime": entry}), encoding="utf-8")
    states = provider()
    assert states is not None
    assert states["police-uk-crime"].edition == 3
    assert states["police-uk-crime"].last_confirmed_at == datetime(2026, 10, 2, 3, tzinfo=UTC)
    path.write_text(json.dumps({"police-uk-crime": {**entry, "edition": 4}}), encoding="utf-8")
    os.utime(path, ns=(1, 2))  # a coarse clock could give two quick writes the same time
    again = provider()
    assert again is not None
    assert again["police-uk-crime"].edition == 4
    path.write_text(json.dumps({"police-uk-crime": {**entry, "lastConfirmedAt": "2026-10-02"}}))
    assert provider() is None  # a time with no zone is not the pipeline's file
    path.unlink()
    assert provider() is None
