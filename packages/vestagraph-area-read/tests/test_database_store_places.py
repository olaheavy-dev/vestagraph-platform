"""The database store's answer with real stops and schools (batch 6, 6C): both kinds present, one
source missing, one source late, and the places-held count and distance bars that
`vestagraph_area` works out from them (DA-48's D1 rules, unchanged).

Run against the pipeline's PostGIS test database. NB1 4XY is at (400000, 300000). No
OpenStreetMap edition is loaded here, so the amenity records (7C) are source-failed and the page
keeps the count hidden; the answer's count and bars are still the D1 figures of the records it
holds (amenity places on real data: `topics/test_topic_amenity.py`).
"""

from __future__ import annotations

import dataclasses
from contextlib import nullcontext
from datetime import date, timedelta
from pathlib import Path
from typing import Any

from area_read_topics_support import (
    NOW,
    OGL_LINE,
    REGISTER,
    Conn,
    assert_valid_record,
    live_states,
    load_places,
    school_row,
    stop_row,
    with_attribution,
)
from vestagraph_area_read.database_store import DatabaseAreaStore
from vestagraph_area_read.reference import load_reference
from vestagraph_area_read.store import Found

FIXTURES = Path(__file__).resolve().parents[2] / "fixtures"
REFERENCE = dataclasses.replace(
    load_reference(FIXTURES), register=with_attribution(load_reference(FIXTURES).register)
)
NAPTAN_DATE = date(2026, 12, 14)


def _check(conn: Conn, **options: Any) -> Found:
    options.setdefault("states", lambda: live_states(conn))
    options.setdefault("now", lambda: NOW)
    store = DatabaseAreaStore(lambda: nullcontext(conn), reference=REFERENCE, **options)
    answer = store.check("NB1 4XY")
    assert isinstance(answer, Found)
    for record in answer.records:
        assert_valid_record(record)
    return answer


def _topic(answer: Found, topic: str) -> list[dict[str, Any]]:
    return [r for r in answer.records if r["topic"] == topic]


def _source(answer: Found, source_id: str) -> dict[str, Any]:
    (entry,) = [s for s in answer.sources if s["sourceId"] == source_id]
    return entry


def _load_both(conn: Conn, tmp_path: Path) -> None:
    """Stops: 490000001A 120 east (120 m); 9100NBRIDGE (rail) 600 east, 800 north (d^2 =
    360,000 + 640,000 = 1,000,000, 1,000 m). Schools: 900001 450 south (450 m)."""
    load_places(
        conn,
        tmp_path,
        "naptan-stops",
        [
            stop_row("490000001A", 120, 0),
            stop_row("9100NBRIDGE", 600, 800, stop_type="RLY", bus_stop_type=None, nation=None),
        ],
        NAPTAN_DATE,
    )
    load_places(conn, tmp_path, "dfe-schools", [school_row("900001", 0, -450)])


def test_found_places_both_kinds_held_count_and_bars(loaded: Conn, tmp_path: Path) -> None:
    """Both kinds present. Held places (D1): the 3 recorded stop and school records. Farthest
    held distance 1,000 m. Bars, a whole percent of 1,000 m, halves away from zero:
    120 x 100 / 1,000 = 12; 1,000 gives 100; 450 x 100 / 1,000 = 45. Bars are listed by record
    id: SCHOOL-1, TRANSPORT-STOP-1, TRANSPORT-STOP-2."""
    _load_both(loaded, tmp_path)
    answer = _check(loaded)
    stops, schools = _topic(answer, "transport-stop"), _topic(answer, "school")
    assert [(r["id"], r["value"]["distanceMetres"]) for r in stops] == [
        ("NB1-4XY-AREA-TRANSPORT-STOP-1", 120),
        ("NB1-4XY-AREA-TRANSPORT-STOP-2", 1000),
    ]
    assert [(r["id"], r["value"]["distanceMetres"]) for r in schools] == [
        ("NB1-4XY-AREA-SCHOOL-1", 450)
    ]
    for record in [*stops, *schools]:
        assert record["source"]["attribution"] == OGL_LINE
        assert record["sourceRecordId"]
    assert answer.result["heldPlaces"] == {
        "count": 3,
        "farthestMetres": 1000,
        "bars": [
            {"recordId": "NB1-4XY-AREA-SCHOOL-1", "percent": 45},
            {"recordId": "NB1-4XY-AREA-TRANSPORT-STOP-1", "percent": 12},
            {"recordId": "NB1-4XY-AREA-TRANSPORT-STOP-2", "percent": 100},
        ],
    }
    assert _source(answer, "naptan-stops")["provenance"] == "cached"
    assert _source(answer, "naptan-stops")["editionDate"] == "2026-12-14"
    assert _source(answer, "dfe-schools")["provenance"] == "cached"


def test_found_places_one_source_missing_category_not_known(loaded: Conn, tmp_path: Path) -> None:
    """Only the stops are loaded: the school category is source-failed (not known right now,
    never "none" or 0) and its source unavailable. The count's input (D1) holds only the two
    stops; the page hides the count because a place record failed (DA-48 "Hide the count")."""
    load_places(loaded, tmp_path, "naptan-stops", [stop_row("490000001A", 120, 0)], NAPTAN_DATE)
    answer = _check(loaded)
    (school,) = _topic(answer, "school")
    assert school["status"] == "source-failed"
    assert "value" not in school
    assert _source(answer, "dfe-schools")["provenance"] == "unavailable"
    assert [r["status"] for r in _topic(answer, "transport-stop")] == ["recorded"]


def test_found_places_not_in_state_file_not_shown(loaded: Conn, tmp_path: Path) -> None:
    """A loaded school edition that the state file does not list (not confirmed live) is not
    shown: source-failed."""
    _load_both(loaded, tmp_path)
    answer = _check(loaded, states=lambda: live_states(loaded, dfe_schools=None))
    assert [r["status"] for r in _topic(answer, "school")] == ["source-failed"]


def test_found_places_late_source_shows_stale_and_counts(loaded: Conn, tmp_path: Path) -> None:
    """DA-54. GIAS's allowed age is 3 days (P3D). Last confirmed 4 days before the check, it is
    late: the school keeps its row, its distance and its bar, with the status `stale`. The stops,
    confirmed now, stay `recorded`. Worked count, one late source and one live: places held (D1)
    are the recorded or stale stop and school records, 2 stops + 1 school = 3. Farthest 1,000 m;
    bars as the all-live case: 120 x 100 / 1,000 = 12, 450 x 100 / 1,000 = 45, 100."""
    _load_both(loaded, tmp_path)
    four_days = NOW - timedelta(days=4)
    answer = _check(loaded, states=lambda: live_states(loaded, dfe_schools__confirmed=four_days))
    (school,) = _topic(answer, "school")
    assert school["status"] == "stale"
    assert school["value"]["distanceMetres"] == 450
    assert [r["status"] for r in _topic(answer, "transport-stop")] == ["recorded", "recorded"]
    # The school's source is late: its record carries the one stale line (DA-54), with the
    # source's name and the date of its data. The live stops carry none.
    assert school["staleNote"] == (
        "This list may be out of date. "
        f"{school['source']['label']} data is from {_long(school['source']['date'])}."
    )
    assert all("staleNote" not in r for r in _topic(answer, "transport-stop"))
    assert answer.result["heldPlaces"] == {
        "count": 3,
        "farthestMetres": 1000,
        "bars": [
            {"recordId": "NB1-4XY-AREA-SCHOOL-1", "percent": 45},
            {"recordId": "NB1-4XY-AREA-TRANSPORT-STOP-1", "percent": 12},
            {"recordId": "NB1-4XY-AREA-TRANSPORT-STOP-2", "percent": 100},
        ],
    }


def test_found_places_late_source_no_place_in_range_answered_with_stale_line(
    loaded: Conn, tmp_path: Path
) -> None:
    """DA-54: a late stops source with no stop within 5,000 m (6,000 m east) reads
    `no-record-in-source` ("No stops recorded in this source"), not `source-failed`, with the
    same stale line, dated by the edition (14 Dec 2026: "14 December 2026"). It counts as
    answered: the schools (live, 450 m) give a held count of 1, and no place record failed."""
    load_places(loaded, tmp_path, "naptan-stops", [stop_row("490000009Z", 6000, 0)], NAPTAN_DATE)
    load_places(loaded, tmp_path, "dfe-schools", [school_row("900001", 0, -450)])
    late = NOW - timedelta(days=60)
    answer = _check(loaded, states=lambda: live_states(loaded, naptan_stops__confirmed=late))
    (stops,) = _topic(answer, "transport-stop")
    assert stops["status"] == "no-record-in-source"
    assert "value" not in stops
    assert stops["label"] == "No stops recorded in this source"
    assert stops["source"]["date"] == "2026-12-14"
    assert stops["staleNote"] == (
        f"This list may be out of date. {stops['source']['label']} data is from 14 December 2026."
    )
    assert answer.result["heldPlaces"]["count"] == 1


def _long(iso: str) -> str:
    year, month, day = (int(part) for part in iso.split("-"))
    names = "January February March April May June July August September October November December"
    return f"{day} {names.split()[month - 1]} {year}"


def test_found_places_at_the_postcode_point_are_recorded_at_0_m(
    loaded: Conn, tmp_path: Path
) -> None:
    """#670: a stop and a school exactly on the postcode's grid point are 0 m away (two equal
    points are 0 apart; whole-metre rounding keeps 0). With the clock pinned to `NOW` (the
    editions are loaded at `NOW`, so no source is late), both are `recorded`, each with
    `distanceMetres` 0, and the records validate against the schema (0 allowed)."""
    load_places(loaded, tmp_path, "naptan-stops", [stop_row("490000001A", 0, 0)], NAPTAN_DATE)
    load_places(loaded, tmp_path, "dfe-schools", [school_row("900001", 0, 0)])
    answer = _check(loaded)
    (stop,) = _topic(answer, "transport-stop")
    (school,) = _topic(answer, "school")
    assert (stop["status"], stop["value"]["distanceMetres"]) == ("recorded", 0)
    assert (school["status"], school["value"]["distanceMetres"]) == ("recorded", 0)
    assert answer.result["heldPlaces"]["count"] == 2


def test_found_places_missing_source_still_hidden_never_zero(loaded: Conn, tmp_path: Path) -> None:
    """DA-54 keeps rule 7 for a source that is not loaded: with the schools never loaded and the
    stops late, the school category is `source-failed` with no value, the late stops are `stale`,
    and the count holds only the 2 stop records (the page hides the count while a place record
    failed), never a 0 that reads as "no places"."""
    load_places(
        loaded,
        tmp_path,
        "naptan-stops",
        [stop_row("490000001A", 120, 0), stop_row("490000002A", 300, 0)],
        NAPTAN_DATE,
    )
    late = NOW - timedelta(days=60)
    answer = _check(loaded, states=lambda: live_states(loaded, naptan_stops__confirmed=late))
    (school,) = _topic(answer, "school")
    assert school["status"] == "source-failed"
    assert "value" not in school
    assert [r["status"] for r in _topic(answer, "transport-stop")] == ["stale", "stale"]
    assert answer.result["heldPlaces"]["count"] == 2


def test_found_places_none_within_limit_none_recorded(loaded: Conn, tmp_path: Path) -> None:
    """Stops and schools loaded, none within 5,000 m (6,000 m east): each category says none
    recorded in this source, with the search distance the answer quotes beside it (TOPIC-09)."""
    load_places(loaded, tmp_path, "naptan-stops", [stop_row("490000009Z", 6000, 0)], NAPTAN_DATE)
    load_places(loaded, tmp_path, "dfe-schools", [school_row("900009", 6000, 0)])
    answer = _check(loaded)
    labels = {
        r["topic"]: r["label"] for r in answer.records if r["topic"] in ("transport-stop", "school")
    }
    assert labels == {
        "transport-stop": "No stops recorded in this source",
        "school": "No schools recorded in this source",
    }
    searched = {d["recordId"]: d for d in answer.result["searchDistances"]}
    assert searched["NB1-4XY-AREA-TRANSPORT-STOP-1"]["metres"] == 5000
    assert searched["NB1-4XY-AREA-SCHOOL-1"]["metres"] == 5000


def test_found_places_real_register_until_attribution_recorded(
    loaded: Conn, tmp_path: Path
) -> None:
    """With the register as it stands in this branch (no attribution for NaPTAN or GIAS until
    6R), loaded places are never shown without their licence line: source-failed."""
    _load_both(loaded, tmp_path)
    reference = dataclasses.replace(REFERENCE, register=with_attribution(REGISTER, None))
    store = DatabaseAreaStore(
        lambda: nullcontext(loaded),
        reference=reference,
        states=lambda: live_states(loaded),
        now=lambda: NOW,
    )
    answer = store.check("NB1 4XY")
    assert isinstance(answer, Found)
    for topic in ("transport-stop", "school"):
        assert {r["status"] for r in _topic(answer, topic)} == {"source-failed"}


def test_found_places_nearest_station_counted_in_held_places(loaded: Conn, tmp_path: Path) -> None:
    """Ten bus stops at 50 m to 500 m and a railway station at 600 m: 11 stop records (founder,
    15 Dec 2026, "10 each, plus nearest station"), so the places-held count (D1) is 11, the
    farthest held distance 600 m and the station's bar 600 x 100 / 600 = 100; the bus stop at
    300 m: 300 x 100 / 600 = 50."""
    rows = [stop_row(f"4900002{n:02d}A", 50 * (n + 1), 0) for n in range(10)]
    rows.append(stop_row("9100NBRIDGE", 0, 600, stop_type="RLY", bus_stop_type=None))
    load_places(loaded, tmp_path, "naptan-stops", rows, NAPTAN_DATE)
    answer = _check(loaded)
    assert len(_topic(answer, "transport-stop")) == 11
    held = answer.result["heldPlaces"]
    assert held["count"] == 11
    assert held["farthestMetres"] == 600
    bars = {b["recordId"]: b["percent"] for b in held["bars"]}
    assert bars["NB1-4XY-AREA-TRANSPORT-STOP-11"] == 100
    assert bars["NB1-4XY-AREA-TRANSPORT-STOP-6"] == 50
