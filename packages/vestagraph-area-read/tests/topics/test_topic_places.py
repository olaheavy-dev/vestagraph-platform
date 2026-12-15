"""The place topics on real data (batch 6, 6C): the nearest NaPTAN stops (`transport-stop`) and
GIAS schools (`school`) to a postcode's point.

Run against the pipeline's PostGIS test database, with synthetic rows loaded through the
pipeline's own run and switch, in the loaders' own columns (`naptan_stops.COLUMNS`,
`dfe_schools.COLUMNS`). NB1 4XY is at (400000, 300000). Every distance below is worked by hand
from Pythagoras on the grid differences (rounded to the nearest metre, halves away from zero), so
a wrong calculation cannot confirm itself. The search limit is 5,000 m (FE-12,
`SEARCH_LIMIT_METRES`) and the limit itself counts (FE-40); at most 10 places per category
(FE-19, the real-data design).
"""

from __future__ import annotations

import dataclasses
from datetime import date
from pathlib import Path
from typing import Any

import pytest
from area_read_topics_support import (
    OGL_LINE,
    REGISTER,
    Conn,
    check_topic,
    load_places,
    place,
    school_row,
    stop_row,
    with_attribution,
)
from vestagraph_area_read.topics import school, transport_stop

ATTRIBUTED = with_attribution(REGISTER)
NAPTAN_DATE = date(2026, 12, 14)


def _values(records: list[dict[str, Any]]) -> list[tuple[str | None, int, str]]:
    return [
        (r.get("sourceRecordId"), r["value"]["distanceMetres"], r["value"]["kindLabel"])
        for r in records
    ]


def test_transport_stop_nearest_first_with_kind_labels(loaded: Conn, tmp_path: Path) -> None:
    """Four stops, worked by hand from NB1 4XY (400000, 300000):
    - 490000001A, BCT marked (MKD), 120 east: 120 m, "Bus stop";
    - 490000002H, BCT hail and ride (HAR), 300 north: 300 m, "Hail-and-ride section" (founder,
      15 Dec 2026), never "Bus stop";
    - 490000003F, BCT flexible zone (FLX), 500 west: 500 m, "Flexible bus zone";
    - 9100NBRIDGE, RLY, 600 east and 800 north: d^2 = 360,000 + 640,000 = 1,000,000, 1,000 m,
      "Railway station" (the page's existing word). Its ATCO block 910 is national, so the loader
      stores no nation: a nation-NULL station is still a real nearby place (controller ruling).
    Nearest first: 120, 300, 500, 1,000."""
    load_places(
        loaded,
        tmp_path,
        "naptan-stops",
        [
            stop_row("9100NBRIDGE", 600, 800, stop_type="RLY", bus_stop_type=None, nation=None),
            stop_row("490000003F", -500, 0, bus_stop_type="FLX"),
            stop_row("490000001A", 120, 0),
            stop_row("490000002H", 0, 300, bus_stop_type="HAR"),
        ],
        NAPTAN_DATE,
    )
    records, _ = check_topic(loaded, transport_stop, place(), register=ATTRIBUTED)
    assert [r["status"] for r in records] == ["recorded"] * 4
    assert _values(records) == [
        ("490000001A", 120, "Bus stop"),
        ("490000002H", 300, "Hail-and-ride section"),
        ("490000003F", 500, "Flexible bus zone"),
        ("9100NBRIDGE", 1000, "Railway station"),
    ]
    assert [r["value"]["stopType"] for r in records] == [
        "bus-stop",
        "hail-and-ride",
        "flexible-zone",
        "rail-station",
    ]
    first = records[0]
    assert first["id"] == "NB1-4XY-AREA-TRANSPORT-STOP-1"
    assert first["label"] == "Stop 490000001A"
    assert first["value"]["stopName"] == "Stop 490000001A"
    assert first["value"]["distanceMethod"] == "straight-line from the postcode centre"
    assert "walkingMinutes" not in first["value"]


def test_transport_stop_source_stamp_names_source_date_attribution(
    loaded: Conn, tmp_path: Path
) -> None:
    """Each place's source stamp: the register's name, the edition's date (NaPTAN's newest
    modification date), OGL's line (DA-49) and, beside it, the ATCO code (#349)."""
    load_places(loaded, tmp_path, "naptan-stops", [stop_row("490000001A", 120, 0)], NAPTAN_DATE)
    (record,) = check_topic(loaded, transport_stop, place(), register=ATTRIBUTED)[0]
    assert record["source"] == {
        "origin": "official-dataset",
        "label": REGISTER["naptan-stops"].name,
        "date": "2026-12-14",
        "synthetic": False,
        "citationUrl": REGISTER["naptan-stops"].source_url,
        "attribution": OGL_LINE,
    }
    assert record["sourceId"] == "naptan-stops"
    assert record["sourceRecordId"] == "490000001A"


def test_transport_stop_none_within_limit_none_recorded_in_source(
    loaded: Conn, tmp_path: Path
) -> None:
    """One stop 6,000 m east (beyond 5,000 m) and one 3,000 east, 4,001 north: d^2 =
    9,000,000 + 16,008,001 = 25,008,001 > 25,000,000, just beyond. Neither is within the limit,
    so the topic says none recorded in this source (never "none nearby", never a zero)."""
    load_places(
        loaded,
        tmp_path,
        "naptan-stops",
        [stop_row("490000009Z", 6000, 0), stop_row("490000008Y", 3000, 4001)],
        NAPTAN_DATE,
    )
    (record,) = check_topic(loaded, transport_stop, place(), register=ATTRIBUTED)[0]
    assert record["status"] == "no-record-in-source"
    assert record["label"] == "No stops recorded in this source"
    assert "nearby" not in record["label"]
    assert "value" not in record
    assert "sourceRecordId" not in record


def test_transport_stop_exactly_at_limit_included(loaded: Conn, tmp_path: Path) -> None:
    """3,000 east and 4,000 north: d^2 = 25,000,000 = 5,000^2, exactly at the limit, which
    counts (FE-40): one recorded stop at 5,000 m."""
    load_places(loaded, tmp_path, "naptan-stops", [stop_row("490000007X", 3000, 4000)], NAPTAN_DATE)
    (record,) = check_topic(loaded, transport_stop, place(), register=ATTRIBUTED)[0]
    assert record["status"] == "recorded"
    assert record["value"]["distanceMetres"] == 5000


def test_transport_stop_on_box_edge_at_limit_included(loaded: Conn, tmp_path: Path) -> None:
    """5,000 east (d = 5,000 m) and 5,000 south (d = 5,000 m) lie on the search box's own edges
    (west, east, south, north = postcode point -/+ 5,000), so SQL's BETWEEN must include its
    ends for the limit to count (FE-40). 490000008A before 490000008B (equal metres)."""
    load_places(
        loaded,
        tmp_path,
        "naptan-stops",
        [stop_row("490000008B", 5000, 0), stop_row("490000008A", 0, -5000)],
        NAPTAN_DATE,
    )
    records, _ = check_topic(loaded, transport_stop, place(), register=ATTRIBUTED)
    assert [(r["sourceRecordId"], r["value"]["distanceMetres"]) for r in records] == [
        ("490000008A", 5000),
        ("490000008B", 5000),
    ]


def test_transport_stop_equal_distance_ordered_by_atco_code(loaded: Conn, tmp_path: Path) -> None:
    """490000005B at 200 east and 490000005A at 200 north are both 200 m: the lower ATCO code
    first, whatever order the rows were loaded in."""
    load_places(
        loaded,
        tmp_path,
        "naptan-stops",
        [stop_row("490000005B", 200, 0), stop_row("490000005A", 0, 200)],
        NAPTAN_DATE,
    )
    records, _ = check_topic(loaded, transport_stop, place(), register=ATTRIBUTED)
    assert [(r["sourceRecordId"], r["value"]["distanceMetres"]) for r in records] == [
        ("490000005A", 200),
        ("490000005B", 200),
    ]


def test_transport_stop_eleven_within_limit_ten_nearest(loaded: Conn, tmp_path: Path) -> None:
    """Eleven stops 100 m apart along the easting (100 m to 1,100 m): the ten nearest are kept
    (FE-19), so the one at 1,100 m is left out."""
    rows = [stop_row(f"4900001{n:02d}A", 100 * n, 0) for n in range(1, 12)]
    load_places(loaded, tmp_path, "naptan-stops", rows, NAPTAN_DATE)
    records, _ = check_topic(loaded, transport_stop, place(), register=ATTRIBUTED)
    assert [r["value"]["distanceMetres"] for r in records] == [100 * n for n in range(1, 11)]


@pytest.mark.parametrize(
    ("stop_type", "bus_stop_type", "kind", "label"),
    [
        ("BCT", "CUS", "bus-stop", "Bus stop"),
        ("BCT", None, "street-stop", "Bus, coach or tram stop"),
        ("MET", None, "tram-metro-stop", "Tram, metro or underground stop"),
        ("FER", None, "ferry-terminal", "Ferry terminal"),
        ("BCS", None, "bus-station", "Bus or coach station"),
        ("BST", None, "bus-station", "Bus or coach station"),
    ],
)
def test_transport_stop_kind_from_stop_type(
    loaded: Conn,
    tmp_path: Path,
    stop_type: str,
    bus_stop_type: str | None,
    kind: str,
    label: str,
) -> None:
    """NaPTAN's StopType (and, for BCT, BusStopType) gives the stop's kind and its words."""
    row = stop_row("490000006C", 100, 0, stop_type=stop_type, bus_stop_type=bus_stop_type)
    load_places(loaded, tmp_path, "naptan-stops", [row], NAPTAN_DATE)
    (record,) = check_topic(loaded, transport_stop, place(), register=ATTRIBUTED)[0]
    assert (record["value"]["stopType"], record["value"]["kindLabel"]) == (kind, label)


def test_transport_stop_unknown_stop_type_source_failed(loaded: Conn, tmp_path: Path) -> None:
    """A stop type the loader never keeps (taxi rank TXR) cannot be named: the topic is not
    known right now, never a guessed kind (rule 7). The register's Table Schema refuses such a row
    at load, so the row is loaded past that check to test the reader's own guard."""
    row = stop_row("490000006C", 100, 0, stop_type="TXR", bus_stop_type=None)
    load_places(loaded, tmp_path, "naptan-stops", [row], NAPTAN_DATE, past_the_register_check=True)
    (record,) = check_topic(loaded, transport_stop, place(), register=ATTRIBUTED)[0]
    assert record["status"] == "source-failed"


def test_school_nearest_with_kind_label(loaded: Conn, tmp_path: Path) -> None:
    """900001, an academy converter (34) with phase Primary, 450 south: 450 m, "Primary school,
    academy". 900002, other independent school (11), phase Secondary, 300 east and 400 north:
    d^2 = 90,000 + 160,000 = 250,000, 500 m, "Secondary school, independent"."""
    edition = load_places(
        loaded,
        tmp_path,
        "dfe-schools",
        [
            school_row("900002", 300, 400, type_code="11", phase_name="Secondary"),
            school_row("900001", 0, -450),
        ],
    )
    records, _ = check_topic(loaded, school, place(), register=ATTRIBUTED)
    assert _values(records) == [
        ("900001", 450, "Primary school, academy"),
        ("900002", 500, "Secondary school, independent"),
    ]
    first = records[0]
    assert first["label"] == "School 900001"
    assert first["value"]["name"] == "School 900001"
    assert (first["value"]["phase"], first["value"]["schoolType"]) == ("primary", "state-funded")
    assert records[1]["value"]["schoolType"] == "independent"
    # GIAS's file carries no date of its own, so the date is the day the edition was fetched.
    assert edition.publisher_date is None
    assert first["source"]["date"] == edition.fetched_on.isoformat()
    assert first["source"]["attribution"] == OGL_LINE
    assert first["sourceId"] == "dfe-schools"


def test_school_welsh_near_english_border_postcode_shown(loaded: Conn, tmp_path: Path) -> None:
    """A Welsh establishment (GIAS type 30, nation wales) 2,000 m west of an English postcode is
    a real nearby school (controller ruling: places are found by distance, whatever their
    nation); England-first applies to the postcode, not the place."""
    row = school_row("401234", -2000, 0, type_code="30", nation="wales")
    load_places(loaded, tmp_path, "dfe-schools", [row])
    (record,) = check_topic(loaded, school, place(), register=ATTRIBUTED)[0]
    assert record["status"] == "recorded"
    assert record["value"]["distanceMetres"] == 2000
    assert record["value"]["schoolType"] == "welsh-establishment"
    assert record["value"]["kindLabel"] == "Primary school, Welsh establishment"


@pytest.mark.parametrize(
    ("type_code", "phase_name", "phase", "label"),
    [
        ("01", "Nursery", "nursery", "Nursery school, local authority maintained"),
        ("07", "Not applicable", "not-applicable", "School, local authority maintained special"),
        ("35", "All-through", "all-through", "All-through school, free school"),
        ("08", "Middle deemed secondary", "middle-deemed-secondary",
         "Middle school (deemed secondary), non-maintained special"),
        ("40", "16 plus", "16-plus", "School for ages 16 and over, university technical college"),
    ],
)  # fmt: skip
def test_school_phase_and_type_words(
    loaded: Conn, tmp_path: Path, type_code: str, phase_name: str, phase: str, label: str
) -> None:
    """GIAS's published phase name and type code give the phase and the kind's words."""
    row = school_row("900003", 100, 0, type_code=type_code, phase_name=phase_name)
    load_places(loaded, tmp_path, "dfe-schools", [row])
    (record,) = check_topic(loaded, school, place(), register=ATTRIBUTED)[0]
    assert (record["value"]["phase"], record["value"]["kindLabel"]) == (phase, label)


def test_school_unknown_phase_name_source_failed(loaded: Conn, tmp_path: Path) -> None:
    """A phase name GIAS did not publish when this was built is not guessed: not known right
    now (rule 7)."""
    row = school_row("900004", 100, 0, phase_name="Upper school")
    load_places(loaded, tmp_path, "dfe-schools", [row])
    (record,) = check_topic(loaded, school, place(), register=ATTRIBUTED)[0]
    assert record["status"] == "source-failed"


def test_place_topic_register_without_attribution_source_failed(
    loaded: Conn, tmp_path: Path
) -> None:
    """OGL v3 asks for the attribution statement wherever the information is used, so a place
    source whose register record holds no attribution line is never shown: not known right now
    (the register's 6R record adds the line)."""
    load_places(loaded, tmp_path, "naptan-stops", [stop_row("490000001A", 120, 0)], NAPTAN_DATE)
    no_line = with_attribution(REGISTER, None)
    (record,) = check_topic(loaded, transport_stop, place(), register=no_line)[0]
    assert record["status"] == "source-failed"
    assert "value" not in record


def test_place_topic_late_source_left_out_not_stale(loaded: Conn, tmp_path: Path) -> None:
    """A late (stale) stop source is not shown as stale places: its category reads not known
    right now, so the page hides it and the places-held count (DA-48 "Hide the count"; 6C)."""
    load_places(loaded, tmp_path, "naptan-stops", [stop_row("490000001A", 120, 0)], NAPTAN_DATE)
    (record,) = check_topic(
        loaded, transport_stop, place(), register=ATTRIBUTED, late_sources=("naptan-stops",)
    )[0]
    assert record["status"] == "source-failed"


def test_place_topics_read_postcode_point_only(loaded: Conn, tmp_path: Path) -> None:
    """The same rows read from another point give that point's distances: the topic reads the
    postcode's own point (NB1 4XY's neighbour 1,000 m east sees the stop at 120 east as 880 m)."""
    load_places(loaded, tmp_path, "naptan-stops", [stop_row("490000001A", 120, 0)], NAPTAN_DATE)
    here = place()
    there = dataclasses.replace(
        here,
        postcode="NB1 4XZ",
        point=type(here.point)(here.point.easting + 1000, here.point.northing),
    )
    (record,) = check_topic(loaded, transport_stop, there, register=ATTRIBUTED)[0]
    assert record["value"]["distanceMetres"] == 880


def _ten_bus_stops() -> list[tuple[Any, ...]]:
    """Ten bus stops 490000200A to 490000209A at 50 m to 500 m (50 m apart along the easting)."""
    return [stop_row(f"4900002{n:02d}A", 50 * (n + 1), 0) for n in range(10)]


def test_transport_stop_nearest_station_added_as_eleventh(loaded: Conn, tmp_path: Path) -> None:
    """Founder, 15 Dec 2026 ("10 each, plus nearest station"): ten bus stops at 50 m to 500 m and
    a railway station 600 m north. The station is not among the ten nearest, so it is added:
    11 records, the station last at 600 m."""
    rail = stop_row("9100NBRIDGE", 0, 600, stop_type="RLY", bus_stop_type=None, nation=None)
    load_places(loaded, tmp_path, "naptan-stops", [rail, *_ten_bus_stops()], NAPTAN_DATE)
    records, _ = check_topic(loaded, transport_stop, place(), register=ATTRIBUTED)
    assert [r["value"]["distanceMetres"] for r in records] == [50 * n for n in range(1, 11)] + [600]
    assert records[-1]["sourceRecordId"] == "9100NBRIDGE"
    assert records[-1]["id"] == "NB1-4XY-AREA-TRANSPORT-STOP-11"


def test_transport_stop_station_in_ten_not_repeated(loaded: Conn, tmp_path: Path) -> None:
    """A tram or metro station (MET) 120 m east is already among the ten nearest: 10 records,
    the station once; the bus stop at 500 m is left out."""
    tram = stop_row("9400ZZNBT", 120, 0, stop_type="MET", bus_stop_type=None, nation=None)
    load_places(loaded, tmp_path, "naptan-stops", [tram, *_ten_bus_stops()], NAPTAN_DATE)
    records, _ = check_topic(loaded, transport_stop, place(), register=ATTRIBUTED)
    codes = [r["sourceRecordId"] for r in records]
    assert len(records) == 10
    assert codes.count("9400ZZNBT") == 1
    assert 500 not in [r["value"]["distanceMetres"] for r in records]


def test_transport_stop_no_station_within_limit_ten(loaded: Conn, tmp_path: Path) -> None:
    """The only railway station is 6,000 m east, beyond the limit: 10 records, no station."""
    rail = stop_row("9100FAR", 6000, 0, stop_type="RLY", bus_stop_type=None, nation=None)
    load_places(loaded, tmp_path, "naptan-stops", [rail, *_ten_bus_stops()], NAPTAN_DATE)
    records, _ = check_topic(loaded, transport_stop, place(), register=ATTRIBUTED)
    assert len(records) == 10
    assert "9100FAR" not in {r["sourceRecordId"] for r in records}


@pytest.mark.parametrize("stop_type", ["FER", "BCS", "BCQ", "BCE", "BST"])
def test_transport_stop_ferry_or_bus_station_not_added_as_station(
    loaded: Conn, tmp_path: Path, stop_type: str
) -> None:
    """Founder, 15 Dec 2026: the extra place is the nearest "railway, tram or metro station". A
    ferry berth or a bus or coach station 600 m north, beyond the ten bus stops (50 m to 500 m),
    is not one: 10 records, it is left out."""
    other = stop_row("9300OTHER", 0, 600, stop_type=stop_type, bus_stop_type=None, nation=None)
    load_places(loaded, tmp_path, "naptan-stops", [other, *_ten_bus_stops()], NAPTAN_DATE)
    records, _ = check_topic(loaded, transport_stop, place(), register=ATTRIBUTED)
    assert len(records) == 10
    assert "9300OTHER" not in {r["sourceRecordId"] for r in records}
