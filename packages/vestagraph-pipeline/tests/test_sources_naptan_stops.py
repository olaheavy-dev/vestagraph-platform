"""The NaPTAN stops adapter (batch 6, 6A, issue #128).

The XML files are made here by hand (synthetic: made-up codes, names, areas and points, in the
publisher's element layout and namespace). No real content is stored.

Worked by hand from `POINTS` below (each point's type, status, areas and code decide the outcome):

* one row each: `0100BUS1` (BCT, marked, Bristol, England), `0100HAR1` (BCT, hail and ride, kept
  and labelled), `5110WALES1` (BCT, Wales), `6200SCOT1` (BCT, Scotland), `0100NOPT1` (BCT, no
  point), `0100NSA1` (a bus station bay with no stop area), `9300FERRY1` (FER, national block);
* a rail station: `9100CJ1`, `9100CJ2` and `9100CJ3` (RLY) all in stop area `RS1`, so one row,
  `9100CJ1` (the smallest code with a point; `9100CJ0` has no point, so it is passed over);
* a second rail station, `9100RAIL2` (RLY, area `RS2`), and a metro station where `1500MET1`
  (MET, England) and `9400MET1` (MET, national) share area `MS1`: one row, `1500MET1`;
* a bus station: bays `0100BAY1`, `0100BAY2` (BCS, area `BS1`), the entrance `0100BSE1` (BCE,
  area `BS1`) and `0100BAY9` (BCS, areas `BS1` and `BS2`) are one station with `BS2`'s other
  point `0100BQ1` (BCQ): one row, `0100BAY1`; a bus access area `0100BST1` (BST, area `BS3`)
  is another row; a bay `0100BAY5` whose area `BS9` has status `inactive` has no active area,
  so it is its own row;
* a bus bay and a rail access area that share the area code `MIX1` are not merged (different
  modes): `0100MIXB` and `9100MIXR` are two rows;
* dropped: the inactive stop `0100OLD1`, the pending stop `0100PEND1`, the taxi rank
  `0100TAXI1` (TXR), the rail entrance `0100ENTR1` (RSE), the platform `9100PLAT1` (RPL) and the
  airport `0100AIR1` (AIR). `0100CAPS1` has the status `Active` and is kept (case).

That is 19 rows (`EXPECTED`; the stations `0100BQ2` and `0100BE2` show BCQ and BCE as rows).
The newest modification time among all points (the inactive stop, 2026-11-20) gives
`publisher_date`; a point dated 2099 is ignored.
"""

import io
import pyexpat
import urllib.request
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

import psycopg
import pytest
from edition_support import conn as conn
from edition_support import psycopg_url as psycopg_url
from edition_support import record
from vestagraph_pipeline.raw_store import LocalRawStore
from vestagraph_pipeline.register import FieldSpec, SourceRecord
from vestagraph_pipeline.run import FetchError, TidyError, run_source
from vestagraph_pipeline.sources import naptan_stops as source

NOW = datetime(2026, 12, 14, 12, 0, tzinfo=UTC)
Conn = psycopg.Connection[Any]


def auto_point(code: str, kind: str) -> tuple[int, int]:
    if kind == "BCT":
        return 359953, 172314
    number = sum(ord(c) * (i + 1) for i, c in enumerate(code))
    return 200000 + (number % 400) * 1000, 100000 + (number % 397) * 1000


def point(
    code: str,
    kind: str,
    name: str = "Some Stop",
    *,
    status: str = "active",
    areas: tuple[str, ...] = (),
    area_status: str = "active",
    easting: str | None = "auto",
    northing: str | None = "auto",
    bus_type: str | None = None,
    locality: str = "N0000001",
    modified: str | None = "2026-08-11T15:51:27",
) -> str:
    """One `StopPoint` in the publisher's layout; `None` leaves the element out.

    "auto" puts an on-street stop at (359953, 172314) and every other stop on its own spot,
    1,000 m or more from any other, so that the distance rule never merges them by accident.
    """
    if easting == "auto":
        easting = str(auto_point(code, kind)[0])
    if northing == "auto":
        northing = str(auto_point(code, kind)[1])
    attrs = f' Status="{status}"'
    if modified is not None:
        attrs += f' ModificationDateTime="{modified}"'
    place = ""
    if easting is not None or northing is not None:
        place = f"<Place><NptgLocalityRef>{locality}</NptgLocalityRef><Location><Translation>"
        place += "<GridType>UKOS</GridType>"
        if easting is not None:
            place += f"<Easting>{easting}</Easting>"
        if northing is not None:
            place += f"<Northing>{northing}</Northing>"
        place += "</Translation></Location></Place>"
    cls = f"<StopClassification><StopType>{kind}</StopType>"
    if bus_type is not None:
        cls += f"<OnStreet><Bus><BusStopType>{bus_type}</BusStopType></Bus></OnStreet>"
    cls += "</StopClassification>"
    refs = "".join(f'<StopAreaRef Status="{area_status}">{a}</StopAreaRef>' for a in areas)
    area_xml = f"<StopAreas>{refs}</StopAreas>" if refs else ""
    return (
        f"<StopPoint{attrs}><AtcoCode>{code}</AtcoCode><NaptanCode>abc</NaptanCode>"
        f'<Descriptor><CommonName xml:lang="en">{name}</CommonName></Descriptor>'
        f"{place}{cls}{area_xml}<AdministrativeAreaRef>009</AdministrativeAreaRef></StopPoint>"
    )


NS = "http://www.naptan.org.uk/"

POINTS = [
    point("0100BUS1", "BCT", "Temple Quarter Campus", bus_type="MKD"),
    point("0100HAR1", "BCT", "Hail Section", bus_type="HAR"),
    point("5110WALES1", "BCT", "Rhyl Road", easting="302000", northing="381000"),
    point("6200SCOT1", "BCT", "Princes Street", easting="325000", northing="673000"),
    point("0100NOPT1", "BCT", "No Point Stop", easting=None, northing=None),
    point("0100NSA1", "BCS", "Bay With No Area"),
    point("9300FERRY1", "FER", "Aberdeen Ferry Terminal", areas=("FS1",)),
    point("9100CJ0", "RLY", "Clapham Junction", areas=("RS1",), easting=None, northing=None),
    point("9100CJ1", "RLY", "Clapham Junction Rail Station", areas=("RS1",)),
    point("9100CJ2", "RLY", "Clapham Junction (2)", areas=("RS1",)),
    point("9100CJ3", "RLY", "Clapham Junction (3)", areas=("RS1",)),
    point("9100RAIL2", "RLY", "Temple Meads Rail Station", areas=("RS2",)),
    point("1500MET1", "MET", "Chigwell Underground", areas=("MS1",), easting="544000"),
    point("9400MET1", "MET", "Chigwell Tube", areas=("MS1",), easting="544010"),
    point("0100BAY1", "BCS", "Bus Station Stand A", areas=("BS1",), easting="360000"),
    point("0100BAY2", "BCS", "Bus Station Stand B", areas=("BS1",)),
    point("0100BSE1", "BCE", "Bus Station Entrance", areas=("BS1",)),
    point("0100BAY9", "BCS", "Bus Station Stand Z", areas=("BS1", "BS2")),
    point("0100BQ1", "BCQ", "Bus Station Variable Bay", areas=("BS2",)),
    point("0100BST1", "BST", "Other Interchange", areas=("BS3",)),
    point("0100BQ2", "BCQ", "Variable Bay Station", areas=("BS4",)),
    point("0100BE2", "BCE", "Entrance Only Station", areas=("BS5",)),
    point("0100BAY5", "BCS", "Lonely Bay", areas=("BS9",), area_status="inactive"),
    point("0100MIXB", "BCS", "Mixed Bus", areas=("MIX1",)),
    point("9100MIXR", "RLY", "Mixed Rail", areas=("MIX1",)),
    point("0100CAPS1", "BCT", "Capital Status", status="Active"),
    point("0100OLD1", "BCT", "Closed Stop", status="inactive", modified="2026-11-20T09:30:00.123"),
    point("0100PEND1", "BCT", "Pending Stop", status="pending"),
    point("0100TAXI1", "TXR", "Taxi Rank"),
    point("0100ENTR1", "RSE", "Temple Meads Rail Station"),
    point("9100PLAT1", "RPL", "Platform 1"),
    point("0100AIR1", "AIR", "Bristol Airport"),
    point("0100FUT1", "BCT", "Future Date", modified="2099-01-01T00:00:00"),
]
EXPECTED = {
    "0100BUS1",
    "0100HAR1",
    "5110WALES1",
    "6200SCOT1",
    "0100NOPT1",
    "0100NSA1",
    "9300FERRY1",
    "9100CJ1",
    "9100RAIL2",
    "1500MET1",
    "0100BAY1",
    "0100BST1",
    "0100BQ2",
    "0100BE2",
    "0100BAY5",
    "0100MIXB",
    "9100MIXR",
    "0100CAPS1",
    "0100FUT1",
}


def write_xml(path: Path, points: list[str] | None = None, root: str = "NaPTAN") -> Path:
    body = "".join(POINTS if points is None else points)
    text = (
        f'<?xml version="1.0" encoding="utf-8"?><{root} xmlns="{NS}" '
        'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">'
        f"<StopPoints>{body}</StopPoints>"
        "<StopAreas><StopArea><StopAreaCode>BS1</StopAreaCode><Name>Elsewhere</Name></StopArea>"
        f"</StopAreas></{root}>"
    )
    path.write_bytes(b"\xef\xbb\xbf" + text.encode("utf-8"))
    return path


def tidy_rows(raw: Path) -> list[tuple[str | None, ...]]:
    return list(source.ADAPTER.tidy(raw).rows)


def by_code(rows: list[tuple[str | None, ...]]) -> dict[str | None, tuple[str | None, ...]]:
    return {r[0]: r for r in rows}


def test_tidy_good_sample_keeps_exactly_the_expected_rows(tmp_path: Path) -> None:
    result = source.ADAPTER.tidy(write_xml(tmp_path / "raw"))
    assert tuple(result.columns) == source.COLUMNS
    assert source.COLUMNS == (
        "atco_code",
        "common_name",
        "stop_type",
        "bus_stop_type",
        "easting",
        "northing",
        "nation",
        "modified",
    )
    rows = list(result.rows)
    assert len(rows) == len(EXPECTED)
    assert {r[0] for r in rows} == EXPECTED


def test_tidy_row_has_every_published_field(tmp_path: Path) -> None:
    rows = by_code(tidy_rows(write_xml(tmp_path / "raw")))
    assert rows["0100BUS1"] == (
        "0100BUS1",
        "Temple Quarter Campus",
        "BCT",
        "MKD",
        "359953",
        "172314",
        "England",
        "2026-08-11",
    )


def test_tidy_every_kept_type_is_present(tmp_path: Path) -> None:
    rows = tidy_rows(write_xml(tmp_path / "raw"))
    assert {r[2] for r in rows} == set(source.KEPT_STOP_TYPES)


def test_tidy_hail_and_ride_is_kept_and_labelled(tmp_path: Path) -> None:
    rows = by_code(tidy_rows(write_xml(tmp_path / "raw")))
    assert rows["0100HAR1"][3] == "HAR"
    assert rows["0100NSA1"][3] is None


@pytest.mark.parametrize("code", ["0100OLD1", "0100PEND1"])
def test_tidy_inactive_and_pending_stops_are_dropped(code: str, tmp_path: Path) -> None:
    assert code not in {r[0] for r in tidy_rows(write_xml(tmp_path / "raw"))}


def test_tidy_status_is_read_without_regard_to_case(tmp_path: Path) -> None:
    assert "0100CAPS1" in {r[0] for r in tidy_rows(write_xml(tmp_path / "raw"))}


@pytest.mark.parametrize("code", ["0100TAXI1", "0100ENTR1", "9100PLAT1", "0100AIR1"])
def test_tidy_excluded_types_are_dropped(code: str, tmp_path: Path) -> None:
    assert code not in {r[0] for r in tidy_rows(write_xml(tmp_path / "raw"))}


def test_tidy_rail_station_with_several_access_areas_in_one_stop_area_is_one_row(
    tmp_path: Path,
) -> None:
    rows = tidy_rows(write_xml(tmp_path / "raw"))
    clapham = [r for r in rows if r[0] in {"9100CJ0", "9100CJ1", "9100CJ2", "9100CJ3"}]
    assert [r[0] for r in clapham] == ["9100CJ1"]


def test_tidy_station_whose_smallest_code_has_no_point_uses_another_members_point(
    tmp_path: Path,
) -> None:
    row = by_code(tidy_rows(write_xml(tmp_path / "raw")))["9100CJ1"]
    assert row[4:6] == tuple(str(v) for v in auto_point("9100CJ1", "RLY"))


def test_tidy_station_where_no_member_has_a_point_still_appears_without_one(
    tmp_path: Path,
) -> None:
    points = [
        point("9100A2", "RLY", areas=("Z",), easting=None, northing=None),
        point("9100A1", "RLY", areas=("Z",), easting=None, northing=None),
        point("0100OK1", "BCT"),
    ]
    rows = by_code(tidy_rows(write_xml(tmp_path / "raw", points)))
    assert rows["9100A1"][4:6] == (None, None)
    assert "9100A2" not in rows


def test_tidy_metro_station_in_two_blocks_is_one_row_with_the_known_nation(
    tmp_path: Path,
) -> None:
    rows = tidy_rows(write_xml(tmp_path / "raw"))
    metro = [r for r in rows if r[2] == "MET"]
    assert len(metro) == 1
    assert metro[0][0] == "1500MET1"
    assert metro[0][6] == "England"
    assert metro[0][4] == "544000"


def test_tidy_bus_station_bays_with_different_names_in_one_stop_area_are_one_row(
    tmp_path: Path,
) -> None:
    rows = tidy_rows(write_xml(tmp_path / "raw"))
    station = [r for r in rows if r[0] in {"0100BAY1", "0100BAY2", "0100BSE1", "0100BAY9"}]
    assert [r[0] for r in station] == ["0100BAY1"]
    assert station[0][1] == "Bus Station Stand A"
    assert station[0][4] == "360000"


def test_tidy_point_joined_to_two_areas_chains_them_into_one_station(tmp_path: Path) -> None:
    rows = tidy_rows(write_xml(tmp_path / "raw"))
    assert "0100BQ1" not in {r[0] for r in rows}


def test_tidy_other_stop_area_is_another_station(tmp_path: Path) -> None:
    assert "0100BST1" in {r[0] for r in tidy_rows(write_xml(tmp_path / "raw"))}


def test_tidy_point_with_no_stop_area_is_one_row_on_its_own(tmp_path: Path) -> None:
    assert "0100NSA1" in {r[0] for r in tidy_rows(write_xml(tmp_path / "raw"))}


def test_tidy_inactive_stop_area_does_not_group(tmp_path: Path) -> None:
    points = [
        point("0100A1", "BCS", areas=("Q",), area_status="inactive"),
        point("0100A2", "BCS", areas=("Q",), area_status="inactive"),
    ]
    assert len(tidy_rows(write_xml(tmp_path / "raw", points))) == 2


def test_tidy_same_area_code_in_different_modes_is_not_merged(tmp_path: Path) -> None:
    codes = {r[0] for r in tidy_rows(write_xml(tmp_path / "raw"))}
    assert {"0100MIXB", "9100MIXR"} <= codes


# -- the distance rule (the agent's ruling, 15 Dec 2026): 200 m from the group's first point ----
# Worked by hand: a point at (x, y) is 150 m from one at (x + 150, y), by Pythagoras on a line.


def bay(code: str, east: int, locality: str = "L1", name: str = "Bus Station") -> str:
    return point(code, "BCS", name, easting=str(east), northing="100000", locality=locality)


def codes(rows: list[tuple[str | None, ...]]) -> list[str]:
    return sorted(str(r[0]) for r in rows)


def test_tidy_two_bays_150_m_apart_in_one_locality_are_one_row(tmp_path: Path) -> None:
    points = [bay("0100B2", 300150), bay("0100B1", 300000)]
    rows = tidy_rows(write_xml(tmp_path / "raw", points))
    assert codes(rows) == ["0100B1"]
    assert rows[0][4] == "300000"  # the first (smallest code) point stays, not a midpoint


def test_tidy_two_bays_150_m_apart_in_different_localities_are_two_rows(tmp_path: Path) -> None:
    points = [bay("0100B1", 300000, "L1"), bay("0100B2", 300150, "L2")]
    assert len(tidy_rows(write_xml(tmp_path / "raw", points))) == 2


def test_tidy_line_of_bays_150_m_apart_over_450_m_makes_two_groups_not_one(
    tmp_path: Path,
) -> None:
    # A at 0, B at 150 (joins A), C at 300 (300 m from A: new group), D at 450 (150 m from C).
    points = [bay(f"0100B{i}", 300000 + 150 * i) for i in range(4)]
    assert codes(tidy_rows(write_xml(tmp_path / "raw", points))) == ["0100B0", "0100B2"]


def test_tidy_bays_exactly_200_m_apart_merge_and_201_m_apart_do_not(tmp_path: Path) -> None:
    merged = [bay("0100B1", 300000), bay("0100B2", 300200)]
    assert len(tidy_rows(write_xml(tmp_path / "a", merged))) == 1
    apart = [bay("0100B1", 300000), bay("0100B2", 300201)]
    assert len(tidy_rows(write_xml(tmp_path / "b", apart))) == 2


def test_tidy_ordinary_bus_stop_50_m_from_a_bus_station_is_not_merged(tmp_path: Path) -> None:
    points = [
        bay("0100B1", 300000),
        point("0100STOP", "BCT", easting="300050", northing="100000", locality="L1"),
        point("0100HAR", "BCT", bus_type="HAR", easting="300060", northing="100000", locality="L1"),
    ]
    assert codes(tidy_rows(write_xml(tmp_path / "raw", points))) == [
        "0100B1",
        "0100HAR",
        "0100STOP",
    ]


def test_tidy_bus_station_points_with_different_stop_areas_still_merge_when_near(
    tmp_path: Path,
) -> None:
    points = [
        point("0100B1", "BCS", areas=("A1",), easting="300000", northing="100000", locality="L1"),
        point("0100B2", "BCS", areas=("A2",), easting="300100", northing="100000", locality="L1"),
    ]
    assert codes(tidy_rows(write_xml(tmp_path / "raw", points))) == ["0100B1"]


def rail(code: str, name: str, east: int, mode: str = "RLY") -> str:
    return point(code, mode, name, areas=(f"AREA{code}",), easting=str(east), northing="175000")


def test_tidy_same_name_rail_access_areas_120_m_apart_are_one_row(tmp_path: Path) -> None:
    points = [
        rail("9100CJ2", "CLAPHAM  JUNCTION rail station", 500120),
        rail("9100CJ1", "Clapham Junction Rail Station", 500000),
    ]
    assert codes(tidy_rows(write_xml(tmp_path / "raw", points))) == ["9100CJ1"]


def test_tidy_different_name_rail_stations_150_m_apart_are_two_rows(tmp_path: Path) -> None:
    points = [
        rail("9100AAA", "Alpha Rail Station", 500000),
        rail("9100BBB", "Beta Rail Station", 500150),
    ]
    assert len(tidy_rows(write_xml(tmp_path / "raw", points))) == 2


def test_tidy_same_name_rail_stations_far_apart_are_two_rows(tmp_path: Path) -> None:
    points = [rail("9100AAA", "Newport", 500000), rail("9100BBB", "Newport", 510000)]
    assert len(tidy_rows(write_xml(tmp_path / "raw", points))) == 2


def test_tidy_suffix_is_only_stripped_from_the_same_mode(tmp_path: Path) -> None:
    # A metro and a rail station of the same name 100 m apart are two stations.
    points = [
        rail("9100AAA", "Chigwell Station", 500000),
        rail("1500BBB", "Chigwell Underground Station", 500100, mode="MET"),
    ]
    assert len(tidy_rows(write_xml(tmp_path / "raw", points))) == 2


def test_tidy_station_row_without_a_point_is_never_merged(tmp_path: Path) -> None:
    points = [
        bay("0100B1", 300000),
        point("0100B2", "BCS", "Bus Station", locality="L1", easting=None, northing=None),
    ]
    assert codes(tidy_rows(write_xml(tmp_path / "raw", points))) == ["0100B1", "0100B2"]


def test_tidy_metro_stations_of_one_name_merge_by_name_and_keep_the_known_nation(
    tmp_path: Path,
) -> None:
    # 100 m apart on a line; the second name has no suffix and a different area and block.
    points = [
        rail("9400ABC", "Buckhurst Hill", 540100, mode="MET"),
        rail("1500ABC", "Buckhurst Hill Underground Station", 540000, mode="MET"),
    ]
    rows = tidy_rows(write_xml(tmp_path / "raw", points))
    assert [(r[0], r[6]) for r in rows] == [("1500ABC", "England")]


def test_tidy_metro_stations_of_different_names_100_m_apart_are_two_rows(tmp_path: Path) -> None:
    points = [rail("1500AAA", "Alpha", 540000, "MET"), rail("1500BBB", "Beta", 540100, "MET")]
    assert len(tidy_rows(write_xml(tmp_path / "raw", points))) == 2


def test_tidy_ferry_points_of_one_name_150_m_apart_are_one_row(tmp_path: Path) -> None:
    points = [
        rail("9300F2", "Aberdeen Ferry Terminal", 500150, "FER"),
        rail("9300F1", "ABERDEEN FERRY TERMINAL", 500000, "FER"),
    ]
    assert codes(tidy_rows(write_xml(tmp_path / "raw", points))) == ["9300F1"]


def test_tidy_ferry_points_of_one_name_in_one_locality_but_far_apart_are_two_rows(
    tmp_path: Path,
) -> None:
    # Ferry matches on the name, not the locality, and the distance still applies (400 m).
    points = [rail("9300F1", "Pier", 500000, "FER"), rail("9300F2", "Pier", 500400, "FER")]
    assert len(tidy_rows(write_xml(tmp_path / "raw", points))) == 2


def test_tidy_easting_outside_the_place_location_is_ignored(tmp_path: Path) -> None:
    stray = "<AlternativeDescriptors><Easting>999999</Easting><Northing>888888</Northing>"
    stray += "</AlternativeDescriptors>"
    plain = point("0100X1", "BCT")
    odd = plain.replace("<NaptanCode>abc</NaptanCode>", f"<NaptanCode>abc</NaptanCode>{stray}")
    assert odd != plain
    rows = tidy_rows(write_xml(tmp_path / "raw", [odd]))
    assert rows[0][4:6] == ("359953", "172314")


@pytest.mark.parametrize(("version", "fails"), [((2, 7, 1), True), ((2, 7, 2), False)])
def test_tidy_old_expat_fails_closed(
    version: tuple[int, int, int], fails: bool, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    raw = write_xml(tmp_path / "raw")
    monkeypatch.setattr(pyexpat, "version_info", version)
    if fails:
        with pytest.raises(TidyError) as raised:
            tidy_rows(raw)
        assert "Expat" in str(raised.value)
    else:
        assert tidy_rows(raw)


def test_tidy_missing_point_is_none_never_zero(tmp_path: Path) -> None:
    row = by_code(tidy_rows(write_xml(tmp_path / "raw")))["0100NOPT1"]
    assert row[4] is None
    assert row[5] is None


def test_tidy_only_one_co_ordinate_missing_is_none_for_that_one(tmp_path: Path) -> None:
    points = [point("0100X1", "BCT", northing=None), point("0100X2", "BCT")]
    rows = by_code(tidy_rows(write_xml(tmp_path / "raw", points)))
    assert rows["0100X1"][4:6] == ("359953", None)


@pytest.mark.parametrize("bad", ["35.5", "abc", "-1", "1e5"])
def test_tidy_co_ordinate_that_is_not_a_whole_number_fails(bad: str, tmp_path: Path) -> None:
    raw = write_xml(tmp_path / "raw", [point("0100X1", "BCT", easting=bad)])
    with pytest.raises(TidyError) as raised:
        tidy_rows(raw)
    assert "easting" in str(raised.value)
    assert bad not in str(raised.value)


def test_tidy_co_ordinate_outside_the_grid_is_kept_as_published(tmp_path: Path) -> None:
    # One real stop has an easting of 759596 (a publisher typing error): kept; the read path bounds.
    rows = tidy_rows(write_xml(tmp_path / "raw", [point("5710X1", "BCT", easting="759596")]))
    assert rows[0][4] == "759596"


def test_tidy_nation_comes_from_the_atco_area_code(tmp_path: Path) -> None:
    rows = by_code(tidy_rows(write_xml(tmp_path / "raw")))
    assert rows["0100BUS1"][6] == "England"
    assert rows["5110WALES1"][6] == "Wales"
    assert rows["6200SCOT1"][6] == "Scotland"
    # National blocks (910 to 945) say nothing about the nation: unknown, not England.
    assert rows["9300FERRY1"][6] is None
    assert rows["9100RAIL2"][6] is None


def test_tidy_northern_ireland_code_is_kept_with_its_nation(tmp_path: Path) -> None:
    rows = tidy_rows(write_xml(tmp_path / "raw", [point("7000NI1", "BCT")]))
    assert rows[0][6] == "Northern Ireland"


def test_tidy_unknown_code_block_has_no_nation(tmp_path: Path) -> None:
    rows = tidy_rows(write_xml(tmp_path / "raw", [point("8000X1", "BCT")]))
    assert rows[0][6] is None


def test_tidy_atco_code_without_a_three_digit_area_fails(tmp_path: Path) -> None:
    with pytest.raises(TidyError) as raised:
        tidy_rows(write_xml(tmp_path / "raw", [point("AB", "BCT")]))
    assert "ATCO" in str(raised.value)


def test_tidy_stop_point_without_atco_code_fails(tmp_path: Path) -> None:
    broken = point("0100X1", "BCT").replace("<AtcoCode>0100X1</AtcoCode>", "")
    with pytest.raises(TidyError):
        tidy_rows(write_xml(tmp_path / "raw", [broken]))


def test_tidy_stop_point_without_status_fails(tmp_path: Path) -> None:
    broken = point("0100X1", "BCT").replace(' Status="active"', "")
    with pytest.raises(TidyError):
        tidy_rows(write_xml(tmp_path / "raw", [broken]))


def test_tidy_stop_point_with_renamed_stop_type_fails(tmp_path: Path) -> None:
    broken = point("0100X1", "BCT").replace("StopType", "StopKind")
    with pytest.raises(TidyError):
        tidy_rows(write_xml(tmp_path / "raw", [broken]))


def test_tidy_renamed_easting_element_fails_closed(tmp_path: Path) -> None:
    points = [p.replace("Easting", "East") for p in POINTS]
    with pytest.raises(TidyError) as raised:
        tidy_rows(write_xml(tmp_path / "raw", points))
    assert "point" in str(raised.value)


def test_tidy_other_root_element_fails(tmp_path: Path) -> None:
    with pytest.raises(TidyError):
        tidy_rows(write_xml(tmp_path / "raw", root="Other"))


def test_tidy_other_namespace_fails(tmp_path: Path) -> None:
    raw = write_xml(tmp_path / "raw")
    raw.write_bytes(raw.read_bytes().replace(NS.encode(), b"http://example.org/"))
    with pytest.raises(TidyError):
        tidy_rows(raw)


def test_tidy_publisher_date_is_the_newest_date_that_is_not_in_the_future(tmp_path: Path) -> None:
    result = source.ADAPTER.tidy(write_xml(tmp_path / "raw"))
    assert result.publisher_date == date(2026, 11, 20)


def test_tidy_modification_with_fraction_and_missing_modification(tmp_path: Path) -> None:
    rows = tidy_rows(
        write_xml(
            tmp_path / "raw",
            [
                point("0100A1", "BCT", modified="2026-11-20T09:30:00.123"),
                point("0100A2", "BCT", modified=None),
            ],
        )
    )
    assert [r[7] for r in rows] == ["2026-11-20", None]


def test_tidy_unreadable_modification_fails(tmp_path: Path) -> None:
    raw = write_xml(tmp_path / "raw", [point("0100A1", "BCT", modified="yesterday")])
    with pytest.raises(TidyError) as raised:
        source.ADAPTER.tidy(raw)
    assert "yesterday" not in str(raised.value)


def test_tidy_no_modification_at_all_gives_no_publisher_date(tmp_path: Path) -> None:
    raw = write_xml(tmp_path / "raw", [point("0100A1", "BCT", modified=None)])
    assert source.ADAPTER.tidy(raw).publisher_date is None


def test_tidy_empty_file_fails(tmp_path: Path) -> None:
    raw = tmp_path / "raw"
    raw.write_bytes(b"")
    with pytest.raises(TidyError):
        tidy_rows(raw)


def test_tidy_file_that_is_not_xml_fails(tmp_path: Path) -> None:
    raw = tmp_path / "raw"
    raw.write_bytes(b"ATCOCode,CommonName\n0100X1,Some stop\n")
    with pytest.raises(TidyError):
        tidy_rows(raw)


def test_tidy_truncated_file_fails(tmp_path: Path) -> None:
    raw = write_xml(tmp_path / "raw")
    raw.write_bytes(raw.read_bytes()[:-200])
    with pytest.raises(TidyError):
        tidy_rows(raw)


def test_tidy_file_with_no_kept_stop_fails(tmp_path: Path) -> None:
    # A file in which nothing is kept is a broken file, not "no stops anywhere".
    raw = write_xml(tmp_path / "raw", [point("0100X1", "TXR")])
    with pytest.raises(TidyError):
        tidy_rows(raw)


def test_tidy_cells_are_trimmed_and_blank_name_is_none(tmp_path: Path) -> None:
    rows = tidy_rows(write_xml(tmp_path / "raw", [point("0100A1", "BCT", " ")]))
    assert rows[0][1] is None


def test_tidy_person_or_contact_columns_do_not_reach_the_table() -> None:
    assert set(source.COLUMNS) == {
        "atco_code",
        "common_name",
        "stop_type",
        "bus_stop_type",
        "easting",
        "northing",
        "nation",
        "modified",
    }


# -- fetch --------------------------------------------------------------------------------------


class Response(io.BytesIO):
    """Stands in for `urlopen`'s response."""

    def __init__(self, body: bytes, url: str = source.DOWNLOAD_URL) -> None:
        super().__init__(body)
        self.url = url

    def geturl(self) -> str:
        return self.url

    def __enter__(self) -> Response:
        return self

    def __exit__(self, *_: object) -> None:
        self.close()


def test_fetch_writes_the_response_to_the_file(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(urllib.request, "urlopen", lambda *a, **k: Response(b"xml bytes"))
    dest = tmp_path / "raw"
    source.ADAPTER.fetch(dest)
    assert dest.read_bytes() == b"xml bytes"


def test_fetch_asks_the_publishers_documented_national_xml_address(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    asked: list[str] = []

    def fake(request: urllib.request.Request, *a: object, **k: object) -> Response:
        asked.append(request.full_url)
        return Response(b"x")

    monkeypatch.setattr(urllib.request, "urlopen", fake)
    source.ADAPTER.fetch(tmp_path / "raw")
    assert asked == ["https://naptan.api.dft.gov.uk/v1/access-nodes?dataFormat=xml"]


def test_fetch_larger_than_allowed_fails(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(source, "_MAX_DOWNLOAD_BYTES", 4)
    monkeypatch.setattr(urllib.request, "urlopen", lambda *a, **k: Response(b"xml bytes"))
    with pytest.raises(FetchError) as raised:
        source.ADAPTER.fetch(tmp_path / "raw")
    assert "larger" in str(raised.value)


# -- the loader, with a record built here (the register record is a separate pull request) ------


def sample_record() -> SourceRecord:
    """What the register record's Table Schema will say (6R); built here so this pull request
    leaves the register alone."""
    nations = ("England", "Wales", "Scotland", "Northern Ireland")
    return record(
        (
            FieldSpec("atco_code", "string", required=True),
            FieldSpec("common_name", "string"),
            FieldSpec("stop_type", "string", required=True, enum=tuple(source.KEPT_STOP_TYPES)),
            FieldSpec("bus_stop_type", "string"),
            FieldSpec("easting", "integer", minimum=0),
            FieldSpec("northing", "integer", minimum=0),
            FieldSpec("nation", "string", enum=nations),
            FieldSpec("modified", "string"),
        ),
        source=source.SOURCE_ID,
    )


def test_run_source_sample_goes_live_and_stores_typed_columns(conn: Conn, tmp_path: Path) -> None:
    class SampleAdapter:
        def fetch(self, dest: Path) -> None:
            write_xml(dest)

        tidy = source.ADAPTER.tidy

    outcome = run_source(
        conn, LocalRawStore(tmp_path / "raw"), sample_record(), SampleAdapter(), NOW
    )
    assert outcome == "live"
    # A source that does not know where its file came from stores no run_ref (NULL).
    assert conn.execute(
        "SELECT run_ref FROM area.editions WHERE source = %s", (source.SOURCE_ID,)
    ).fetchone() == (None,)
    rows = conn.execute(
        "SELECT atco_code, easting, northing, nation, modified FROM area.naptan_stops_current "
        "ORDER BY atco_code"
    ).fetchall()
    assert len(rows) == len(EXPECTED)
    by = {r[0]: r for r in rows}
    assert by["0100BUS1"][1:3] == (359953, 172314)
    assert by["0100NOPT1"][1:3] == (None, None)
    assert by["0100BUS1"][4] == "2026-08-11"
