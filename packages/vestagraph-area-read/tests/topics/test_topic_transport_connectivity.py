"""Transport connectivity (DfT metric), joined on ONSPD's LSOA21 (B2-8 read the key column
`LSOA21CD`). Covered: England. Rows are synthetic; columns are the adapter's own names."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from area_read_topics_support import Conn, check_topic, load_source, place, source_block
from vestagraph_area_read.topics import WALES, Edition
from vestagraph_area_read.topics import transport_connectivity as topic
from vestagraph_pipeline.sources import dft_connectivity

SOURCE = "dft-connectivity"
COLUMNS = ("lsoa21_code", "overall_public_transport", "time_period", "version_date")
TYPES = {"overall_public_transport": "numeric"}
PERIOD = "Q4 (October to December 2024)"
ROWS: list[tuple[Any, ...]] = [
    ("E01999021", "61.07", PERIOD, "2025-08-21"),
    ("E01999022", None, PERIOD, "2025-08-21"),
]


def _load(conn: Conn, tmp_path: Path) -> Edition:
    return load_source(conn, tmp_path, SOURCE, COLUMNS, ROWS, TYPES)


def test_transport_connectivity_columns_are_the_adapters() -> None:
    names = {ours for _, ours in dft_connectivity.COLUMNS} | {"time_period", "version_date"}
    assert set(COLUMNS) <= names
    assert dft_connectivity.COLUMN_TYPES["overall_public_transport"] == "numeric"
    assert topic.MEASURE in dft_connectivity.SCORE_HEADERS
    assert topic.JOIN == "LSOA21"


def test_transport_connectivity_rows_found_recorded(conn: Conn, tmp_path: Path) -> None:
    """The score is the published text "61.07", stored as numeric and written back unchanged."""
    edition = _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(lsoa21="E01999021"))
    (record,) = records
    assert record["status"] == "recorded"
    assert record["value"] == {"measure": topic.MEASURE, "edition": PERIOD, "score": "61.07"}
    assert record["label"] == "Public transport connectivity score, E01999021"
    assert record["level"] == {"kind": "neighbourhood", "areaName": "E01999021"}
    assert record["sourceRecordId"] == "E01999021"
    on = (edition.publisher_date or edition.fetched_on).isoformat()
    assert record["source"] == source_block(SOURCE, on)
    assert counter.counts == []


def test_transport_connectivity_covered_no_rows_no_record_in_source(
    conn: Conn, tmp_path: Path
) -> None:
    _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(lsoa21="E01999022"))
    (record,) = records
    assert record["status"] == "no-record-in-source"
    assert "value" not in record
    assert counter.counts == []


def test_transport_connectivity_unknown_code_source_failed_counted(
    conn: Conn, tmp_path: Path
) -> None:
    _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(lsoa21="E01999999"))
    (record,) = records
    assert record["status"] == "source-failed"
    assert record["label"] == "Transport connectivity lookup failed; not known right now"
    assert counter.counts == [(SOURCE, "unknown-code")]


def test_transport_connectivity_outside_coverage_not_covered(conn: Conn, tmp_path: Path) -> None:
    _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(country=WALES, lsoa21="W01999021"))
    (record,) = records
    assert record["status"] == "not-covered"
    assert counter.counts == []


def test_transport_connectivity_record_validates_against_schema(conn: Conn, tmp_path: Path) -> None:
    _load(conn, tmp_path)
    for lsoa in ("E01999021", "E01999022", "E01999999"):
        records, _ = check_topic(conn, topic, place(lsoa21=lsoa))
        assert len(records) == 1
