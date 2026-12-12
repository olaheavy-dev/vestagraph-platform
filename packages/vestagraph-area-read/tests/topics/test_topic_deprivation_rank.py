"""Deprivation by neighbourhood (IoD 2025, File 7), joined on ONSPD's LSOA21 (B2-8 read the file's
header "LSOA code (2021)"). Covered: England. A 2021 LSOA code the edition does not hold is an
unknown code (source-failed, counted); a held code with no IMD rank or decile is
no-record-in-source. Rows are synthetic; columns are the adapter's own names."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from area_read_topics_support import Conn, check_topic, load_source, place, source_block
from vestagraph_area_read.topics import WALES, Edition
from vestagraph_area_read.topics import deprivation_rank as topic
from vestagraph_pipeline.sources import iod_2025

SOURCE = "indices-of-deprivation-2025"
COLUMNS = ("lsoa_code", "lsoa_name", "council_code", "council_name", "imd_rank", "imd_decile")
TYPES = {"imd_rank": "integer", "imd_decile": "integer"}
ROWS: list[tuple[Any, ...]] = [
    ("E01999021", "Northbridge Central 003", "E06999001", "Northbridge", "2", "3"),
    ("E01999022", "Northbridge Central 004", "E06999001", "Northbridge", "1", "1"),
    ("E01999023", "Northbridge Central 005", "E06999001", "Northbridge", None, None),
]


def _load(conn: Conn, tmp_path: Path) -> Edition:
    return load_source(conn, tmp_path, SOURCE, COLUMNS, ROWS, TYPES)


def test_deprivation_rank_columns_are_the_adapters() -> None:
    names = {ours for _, ours in iod_2025.COLUMNS}
    assert set(COLUMNS) <= names
    assert {k: iod_2025.COLUMN_TYPES[k] for k in TYPES} == TYPES
    assert topic.JOIN == "LSOA21"


def test_deprivation_rank_rows_found_recorded(conn: Conn, tmp_path: Path) -> None:
    """ofAreas is the number of ranked rows: 2 of the 3 rows carry a rank (1 and 2), and the
    highest rank is 2, so 2 (the real File 7 ranks all 33,755 2021 LSOAs). The file carries no
    date, so the source date is the day the pipeline fetched the edition."""
    edition = _load(conn, tmp_path)
    assert edition.publisher_date is None
    records, counter = check_topic(conn, topic, place(lsoa21="E01999021"))
    assert records == [
        {
            "id": "NB1-4XY-AREA-DEPRIVATION-RANK-1",
            "postcode": "NB1 4XY",
            "topic": "deprivation-rank",
            "status": "recorded",
            "label": "Overall deprivation position, Northbridge Central 003",
            "level": {"kind": "neighbourhood", "areaName": "Northbridge Central 003"},
            "coverage": "England",
            "doesNotEstablish": records[0]["doesNotEstablish"],
            "value": {"decile": 3, "rank": 2, "ofAreas": 2, "edition": "2025", "domain": "overall"},
            "sourceId": SOURCE,
            "sourceRecordId": "E01999021",
            "source": source_block(SOURCE, edition.fetched_on.isoformat()),
        }
    ]
    assert records[0]["doesNotEstablish"].startswith("A published position")
    assert counter.counts == []


def test_deprivation_rank_covered_no_rows_no_record_in_source(conn: Conn, tmp_path: Path) -> None:
    _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(lsoa21="E01999023"))
    (record,) = records
    assert record["status"] == "no-record-in-source"
    assert "value" not in record
    assert record["label"] == "No deprivation position for this area in this source"
    assert record["level"] == {"kind": "neighbourhood", "areaName": "Northbridge Central 005"}
    assert counter.counts == []


def test_deprivation_rank_unknown_code_source_failed_counted(conn: Conn, tmp_path: Path) -> None:
    _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(lsoa21="E01999999"))
    (record,) = records
    assert record["status"] == "source-failed"
    assert "value" not in record
    assert record["label"] == "Deprivation lookup failed; not known right now"
    # No name is known for a code the edition does not hold, so the level names the code.
    assert record["level"] == {"kind": "neighbourhood", "areaName": "E01999999"}
    assert counter.counts == [(SOURCE, "unknown-code")]


def test_deprivation_rank_outside_coverage_not_covered(conn: Conn, tmp_path: Path) -> None:
    _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(country=WALES, lsoa21="W01999021"))
    (record,) = records
    assert record["status"] == "not-covered"
    assert record["label"] == "Deprivation position not covered for this area"
    assert counter.counts == []


def test_deprivation_rank_record_validates_against_schema(conn: Conn, tmp_path: Path) -> None:
    """`check_topic` validates every record it builds against the API's record schema."""
    _load(conn, tmp_path)
    for lsoa in ("E01999021", "E01999023", "E01999999"):
        records, _ = check_topic(conn, topic, place(lsoa21=lsoa))
        assert len(records) == 1


def test_deprivation_rank_repeated_rank_source_failed(conn: Conn, tmp_path: Path) -> None:
    """Ranks 1, 1 and 3: three ranked rows and a highest rank of 3 would pass a plain count, but
    rank 2 is missing and rank 1 is held twice, so the edition is not ranked 1 to N. Counting
    distinct ranks (2, not 3) catches it: not known, never a position (R6 review, R8)."""
    rows = [
        ("E01999021", "Northbridge Central 003", "E06999001", "Northbridge", "1", "1"),
        ("E01999022", "Northbridge Central 004", "E06999001", "Northbridge", "1", "1"),
        ("E01999023", "Northbridge Central 005", "E06999001", "Northbridge", "3", "2"),
    ]
    load_source(conn, tmp_path, SOURCE, COLUMNS, rows, TYPES)
    records, _ = check_topic(conn, topic, place(lsoa21="E01999021"))
    (record,) = records
    assert record["status"] == "source-failed"
    assert "value" not in record


def test_deprivation_rank_duplicate_rank_no_missing_rank_source_failed(
    conn: Conn, tmp_path: Path
) -> None:
    """Ranks 1, 2, 3 and 3 over four neighbourhoods: the distinct ranks (3) equal the highest rank
    (3), but four rows are ranked, so a rank is held twice and the edition is not ranked 1 to N.
    Accepted only when the count, the distinct count and the highest rank are all equal
    (Codex P1 on #578)."""
    rows = [
        ("E01999021", "Northbridge Central 003", "E06999001", "Northbridge", "1", "1"),
        ("E01999022", "Northbridge Central 004", "E06999001", "Northbridge", "2", "1"),
        ("E01999023", "Northbridge Central 005", "E06999001", "Northbridge", "3", "2"),
        ("E01999024", "Northbridge Central 006", "E06999001", "Northbridge", "3", "2"),
    ]
    load_source(conn, tmp_path, SOURCE, COLUMNS, rows, TYPES)
    records, _ = check_topic(conn, topic, place(lsoa21="E01999021"))
    (record,) = records
    assert record["status"] == "source-failed"
    assert "value" not in record
