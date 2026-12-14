"""The NaPTAN stops adapter (batch 6, 6A, issue #128).

The CSVs are made here by hand (synthetic: made-up codes, names and points, with the publisher's
real 43-column header). No real content is stored.

Worked by hand from `ROWS` below (each row's stop type, status and code decide the outcome):

* kept as published: `0100BUS1` (BCT, Bristol, England), `9100RAIL1` (RLY, a national code, so
  nation unknown), `1500MET1` (MET, England), `9300FERRY1` (FER, national), `5110WALES1` (BCT,
  Denbighshire, Wales), `6200SCOT1` (BCT, Edinburgh, Scotland);
* a bus station with three bays (BCS) and an entrance (BCE) in the same locality with the same
  name is one stop: the one with the smallest code, `0100BAY1`;
* dropped: the inactive stop `0100OLD1`, the taxi rank `0100TAXI1` (TXR), the rail entrance
  `0100ENTR1` (RSE) and platform `9100PLAT1` (RPL), the airport `0100AIR1` (AIR);
* `0100NOPT1` (BCT) has no point: kept, with `None` for both co-ordinates (never 0).

That is 6 + 1 + 1 = 8 rows. The newest modification time among all rows (inactive ones too) is
2026-11-20, so `publisher_date` is 2026-11-20.
"""

import io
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

# The publisher's header as read on 14 Dec 2026.
HEADER = [
    "ATCOCode",
    "NaptanCode",
    "PlateCode",
    "CleardownCode",
    "CommonName",
    "CommonNameLang",
    "ShortCommonName",
    "ShortCommonNameLang",
    "Landmark",
    "LandmarkLang",
    "Street",
    "StreetLang",
    "Crossing",
    "CrossingLang",
    "Indicator",
    "IndicatorLang",
    "Bearing",
    "NptgLocalityCode",
    "LocalityName",
    "ParentLocalityName",
    "GrandParentLocalityName",
    "Town",
    "TownLang",
    "Suburb",
    "SuburbLang",
    "LocalityCentre",
    "GridType",
    "Easting",
    "Northing",
    "Longitude",
    "Latitude",
    "StopType",
    "BusStopType",
    "TimingStatus",
    "DefaultWaitTime",
    "Notes",
    "NotesLang",
    "AdministrativeAreaCode",
    "CreationDateTime",
    "ModificationDateTime",
    "RevisionNumber",
    "Modification",
    "Status",
]


def line(**given: str) -> str:
    """One CSV line: every column empty except those given (the names are the header's)."""
    unknown = set(given) - set(HEADER)
    assert not unknown
    cells = [given.get(name, "") for name in HEADER]
    return ",".join(f'"{c}"' if "," in c else c for c in cells)


def stop(code: str, kind: str, name: str = "Some Stop", **more: str) -> str:
    fields = {
        "ATCOCode": code,
        "CommonName": name,
        "NptgLocalityCode": "N0000001",
        "Easting": "359953",
        "Northing": "172314",
        "StopType": kind,
        "Status": "active",
        "ModificationDateTime": "2026-08-11T15:51:27",
    }
    fields.update(more)
    return line(**fields)


ROWS = [
    stop("0100BUS1", "BCT", "Temple Quarter Campus"),
    stop(
        "9100RAIL1", "RLY", "Temple Meads Rail Station", ModificationDateTime="2026-10-01T00:00:00"
    ),
    stop("1500MET1", "MET", "Chigwell Underground Station", Easting="544000", Northing="193000"),
    stop("9300FERRY1", "FER", "Aberdeen Ferry Terminal", Easting="395000", Northing="805000"),
    stop("5110WALES1", "BCT", "Rhyl Road", Easting="302000", Northing="381000"),
    stop("6200SCOT1", "BCT", "Princes Street", Easting="325000", Northing="673000"),
    stop("0100BAY3", "BCS", "Bus Station", NptgLocalityCode="N0000009"),
    stop("0100BAY1", "BCS", "Bus Station", NptgLocalityCode="N0000009", Easting="360000"),
    stop("0100BAY2", "BCS", "Bus Station", NptgLocalityCode="N0000009"),
    stop("0100BSE1", "BCE", "Bus Station", NptgLocalityCode="N0000009"),
    stop("0100OLD1", "BCT", "Closed Stop", Status="inactive"),
    stop("0100TAXI1", "TXR", "Taxi Rank"),
    stop("0100ENTR1", "RSE", "Temple Meads Rail Station"),
    stop("9100PLAT1", "RPL", "Platform 1"),
    stop("0100AIR1", "AIR", "Bristol Airport"),
    stop("0100NOPT1", "BCT", "No Point Stop", Easting="", Northing=""),
    stop(
        "0100NEW1",
        "BCT",
        "Newest Edit",
        Status="inactive",
        ModificationDateTime="2026-11-20T09:30:00.123",
    ),
]


def write_csv(path: Path, rows: list[str] | None = None, header: list[str] | None = None) -> Path:
    head = ",".join(header or HEADER)
    body = "\n".join(ROWS if rows is None else rows)
    path.write_bytes(b"\xef\xbb\xbf" + (head + "\n" + body + "\n").encode("utf-8"))
    return path


def tidy_rows(raw: Path) -> list[tuple[str | None, ...]]:
    return list(source.ADAPTER.tidy(raw).rows)


def by_code(rows: list[tuple[str | None, ...]]) -> dict[str | None, tuple[str | None, ...]]:
    return {r[0]: r for r in rows}


def test_tidy_good_sample_keeps_the_expected_stops_with_their_fields(tmp_path: Path) -> None:
    result = source.ADAPTER.tidy(write_csv(tmp_path / "raw"))
    assert tuple(result.columns) == (
        "atco_code",
        "common_name",
        "stop_type",
        "easting",
        "northing",
        "nation",
        "modified",
    )
    rows = by_code(list(result.rows))
    assert sorted(rows, key=str) == [
        "0100BAY1",
        "0100BUS1",
        "0100NOPT1",
        "1500MET1",
        "5110WALES1",
        "6200SCOT1",
        "9100RAIL1",
        "9300FERRY1",
    ]
    assert rows["0100BUS1"] == (
        "0100BUS1", "Temple Quarter Campus", "BCT", "359953", "172314", "England", "2026-08-11",
    )  # fmt: skip
    assert rows["9100RAIL1"][2:] == ("RLY", "359953", "172314", None, "2026-10-01")


def test_tidy_every_kept_type_is_present_and_others_are_dropped(tmp_path: Path) -> None:
    rows = tidy_rows(write_csv(tmp_path / "raw"))
    assert {r[2] for r in rows} == {"BCT", "RLY", "MET", "FER", "BCS"}
    assert set(source.KEPT_STOP_TYPES) == {"BCT", "RLY", "MET", "FER", "BCS", "BCQ", "BCE", "BST"}


def test_tidy_inactive_stop_is_dropped(tmp_path: Path) -> None:
    codes = {r[0] for r in tidy_rows(write_csv(tmp_path / "raw"))}
    assert "0100OLD1" not in codes
    assert "0100NEW1" not in codes


@pytest.mark.parametrize("code", ["0100TAXI1", "0100ENTR1", "9100PLAT1", "0100AIR1"])
def test_tidy_excluded_types_are_dropped(code: str, tmp_path: Path) -> None:
    codes = {r[0] for r in tidy_rows(write_csv(tmp_path / "raw"))}
    assert code not in codes


def test_tidy_station_with_several_bays_and_an_entrance_is_one_stop(tmp_path: Path) -> None:
    rows = tidy_rows(write_csv(tmp_path / "raw"))
    station = [r for r in rows if r[1] == "Bus Station"]
    assert len(station) == 1
    # The smallest code stands for the station, with its own point (nothing is averaged).
    assert station[0][0] == "0100BAY1"
    assert station[0][3] == "360000"


def test_tidy_same_name_in_another_locality_is_another_station(tmp_path: Path) -> None:
    rows = [
        stop("0100A1", "BCS", "Bus Station", NptgLocalityCode="N1"),
        stop("0100B1", "BCS", "Bus Station", NptgLocalityCode="N2"),
    ]
    assert len(tidy_rows(write_csv(tmp_path / "raw", rows))) == 2


def test_tidy_missing_point_is_none_never_zero(tmp_path: Path) -> None:
    row = by_code(tidy_rows(write_csv(tmp_path / "raw")))["0100NOPT1"]
    assert row[3] is None
    assert row[4] is None


def test_tidy_only_one_co_ordinate_missing_is_none_for_that_one(tmp_path: Path) -> None:
    rows = tidy_rows(write_csv(tmp_path / "raw", [stop("0100X1", "BCT", Northing="")]))
    assert rows[0][3:5] == ("359953", None)


@pytest.mark.parametrize("bad", ["35.5", "abc", "-1", "1e5"])
def test_tidy_co_ordinate_that_is_not_a_whole_number_fails(bad: str, tmp_path: Path) -> None:
    raw = write_csv(tmp_path / "raw", [stop("0100X1", "BCT", Easting=bad)])
    with pytest.raises(TidyError) as raised:
        tidy_rows(raw)
    assert "easting" in str(raised.value)
    assert bad not in str(raised.value)


def test_tidy_nation_comes_from_the_atco_area_code(tmp_path: Path) -> None:
    rows = by_code(tidy_rows(write_csv(tmp_path / "raw")))
    assert rows["0100BUS1"][5] == "England"
    assert rows["1500MET1"][5] == "England"
    assert rows["5110WALES1"][5] == "Wales"
    assert rows["6200SCOT1"][5] == "Scotland"
    # National blocks (910 to 945) say nothing about the nation: unknown, not England.
    assert rows["9100RAIL1"][5] is None
    assert rows["9300FERRY1"][5] is None


def test_tidy_northern_ireland_code_is_kept_with_its_nation(tmp_path: Path) -> None:
    rows = tidy_rows(write_csv(tmp_path / "raw", [stop("7000NI1", "BCT")]))
    assert rows[0][5] == "Northern Ireland"


def test_tidy_unknown_code_block_has_no_nation(tmp_path: Path) -> None:
    rows = tidy_rows(write_csv(tmp_path / "raw", [stop("8000X1", "BCT")]))
    assert rows[0][5] is None


def test_tidy_atco_code_without_a_three_digit_area_fails(tmp_path: Path) -> None:
    with pytest.raises(TidyError) as raised:
        tidy_rows(write_csv(tmp_path / "raw", [stop("AB", "BCT")]))
    assert "atco_code" in str(raised.value)


def test_tidy_empty_atco_code_fails(tmp_path: Path) -> None:
    with pytest.raises(TidyError):
        tidy_rows(write_csv(tmp_path / "raw", [stop("", "BCT")]))


def test_tidy_publisher_date_is_the_newest_modification_date(tmp_path: Path) -> None:
    result = source.ADAPTER.tidy(write_csv(tmp_path / "raw"))
    assert result.publisher_date == date(2026, 11, 20)


def test_tidy_modification_with_fraction_and_missing_modification(tmp_path: Path) -> None:
    rows = tidy_rows(
        write_csv(
            tmp_path / "raw",
            [
                stop("0100A1", "BCT", ModificationDateTime="2026-11-20T09:30:00.123"),
                stop("0100A2", "BCT", ModificationDateTime=""),
            ],
        )
    )
    assert [r[6] for r in rows] == ["2026-11-20", None]


def test_tidy_unreadable_modification_fails(tmp_path: Path) -> None:
    raw = write_csv(tmp_path / "raw", [stop("0100A1", "BCT", ModificationDateTime="yesterday")])
    with pytest.raises(TidyError) as raised:
        source.ADAPTER.tidy(raw)
    assert "yesterday" not in str(raised.value)


def test_tidy_no_modification_at_all_gives_no_publisher_date(tmp_path: Path) -> None:
    raw = write_csv(tmp_path / "raw", [stop("0100A1", "BCT", ModificationDateTime="")])
    assert source.ADAPTER.tidy(raw).publisher_date is None


@pytest.mark.parametrize(
    "missing",
    [
        "ATCOCode",
        "CommonName",
        "StopType",
        "Status",
        "Easting",
        "Northing",
        "ModificationDateTime",
        "NptgLocalityCode",
    ],
)
def test_tidy_renamed_header_fails_closed(missing: str, tmp_path: Path) -> None:
    header = [("Renamed" if name == missing else name) for name in HEADER]
    raw = write_csv(tmp_path / "raw", header=header)
    with pytest.raises(TidyError) as raised:
        source.ADAPTER.tidy(raw)
    assert missing in str(raised.value)


def test_tidy_header_that_repeats_a_needed_column_fails(tmp_path: Path) -> None:
    raw = write_csv(tmp_path / "raw", header=[*HEADER, "StopType"])
    with pytest.raises(TidyError):
        source.ADAPTER.tidy(raw)


def test_tidy_empty_file_fails(tmp_path: Path) -> None:
    raw = tmp_path / "raw"
    raw.write_bytes(b"")
    with pytest.raises(TidyError):
        source.ADAPTER.tidy(raw)


def test_tidy_line_with_too_few_cells_fails(tmp_path: Path) -> None:
    raw = write_csv(tmp_path / "raw", ["0100A1,x"])
    with pytest.raises(TidyError):
        tidy_rows(raw)


def test_tidy_file_with_no_kept_stop_fails(tmp_path: Path) -> None:
    # A file in which nothing is kept is a broken file, not "no stops anywhere".
    raw = write_csv(tmp_path / "raw", [stop("0100X1", "TXR")])
    with pytest.raises(TidyError):
        tidy_rows(raw)


def test_tidy_not_utf8_fails(tmp_path: Path) -> None:
    raw = tmp_path / "raw"
    raw.write_bytes(b"ATCOCode\n\xff\xfe\n")
    with pytest.raises(TidyError):
        tidy_rows(raw)


def test_tidy_without_a_byte_order_mark_still_reads(tmp_path: Path) -> None:
    raw = tmp_path / "raw"
    raw.write_text(",".join(HEADER) + "\n" + stop("0100A1", "BCT") + "\n", encoding="utf-8")
    assert len(tidy_rows(raw)) == 1


def test_tidy_cells_are_trimmed_and_blank_name_is_none(tmp_path: Path) -> None:
    rows = tidy_rows(write_csv(tmp_path / "raw", [stop("0100A1", "BCT", " ")]))
    assert rows[0][1] is None


def test_tidy_person_or_contact_columns_do_not_reach_the_table(tmp_path: Path) -> None:
    assert set(source.COLUMNS) == {
        "atco_code", "common_name", "stop_type", "easting", "northing", "nation", "modified",
    }  # fmt: skip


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
    monkeypatch.setattr(urllib.request, "urlopen", lambda *a, **k: Response(b"csv bytes"))
    dest = tmp_path / "raw"
    source.ADAPTER.fetch(dest)
    assert dest.read_bytes() == b"csv bytes"


def test_fetch_asks_the_publishers_documented_national_csv_address(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    asked: list[str] = []

    def fake(request: urllib.request.Request, *a: object, **k: object) -> Response:
        asked.append(request.full_url)
        return Response(b"x")

    monkeypatch.setattr(urllib.request, "urlopen", fake)
    source.ADAPTER.fetch(tmp_path / "raw")
    assert asked == ["https://naptan.api.dft.gov.uk/v1/access-nodes?dataFormat=csv"]


def test_fetch_larger_than_allowed_fails(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(source, "_MAX_DOWNLOAD_BYTES", 4)
    monkeypatch.setattr(urllib.request, "urlopen", lambda *a, **k: Response(b"csv bytes"))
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
            FieldSpec("easting", "integer", minimum=0, maximum=700000),
            FieldSpec("northing", "integer", minimum=0, maximum=1300000),
            FieldSpec("nation", "string", enum=nations),
            FieldSpec("modified", "string"),
        ),
        source=source.SOURCE_ID,
    )


def test_run_source_sample_goes_live_and_stores_typed_columns(conn: Conn, tmp_path: Path) -> None:
    class SampleAdapter:
        def fetch(self, dest: Path) -> None:
            write_csv(dest)

        tidy = source.ADAPTER.tidy

    outcome = run_source(
        conn, LocalRawStore(tmp_path / "raw"), sample_record(), SampleAdapter(), NOW
    )
    assert outcome == "live"
    rows = conn.execute(
        "SELECT atco_code, easting, northing, nation, modified FROM area.naptan_stops_current "
        "ORDER BY atco_code"
    ).fetchall()
    assert len(rows) == 8
    by = {r[0]: r for r in rows}
    assert by["0100BUS1"][1:3] == (359953, 172314)
    assert by["0100NOPT1"][1:3] == (None, None)
    assert by["0100BUS1"][4] == "2026-08-11"
