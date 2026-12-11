"""House price to earnings (ONS sheet 5c), joined on ONSPD's OSLAUA. The ratio is the council's
for the newest year in the edition; an unpublished ratio that year is no-record-in-source, never an
older year. Rows are synthetic; columns are the adapter's own names."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from area_read_topics_support import Conn, check_topic, load_source, place, source_block
from vestagraph_area_read.topics import WALES, Edition
from vestagraph_area_read.topics import affordability as topic
from vestagraph_pipeline.sources import ons_affordability

SOURCE = "ons-affordability"
COLUMNS = ons_affordability.COLUMNS
TYPES = dict(ons_affordability.COLUMN_TYPES)
ROWS: list[tuple[Any, ...]] = [
    ("E12999001", "North", "E06999001", "Northbridge", "2024", "8.10"),
    ("E12999001", "North", "E06999001", "Northbridge", "2025", "8.44"),
    ("E12999001", "North", "E06999002", "Fellshire", "2024", "6.90"),
    ("E12999001", "North", "E06999002", "Fellshire", "2025", None),
]


def _load(conn: Conn, tmp_path: Path) -> Edition:
    return load_source(conn, tmp_path, SOURCE, COLUMNS, ROWS, TYPES)


def test_affordability_rows_found_recorded(conn: Conn, tmp_path: Path) -> None:
    """The newest year in the edition is 2025; Northbridge's 2025 ratio is "8.44" as published."""
    edition = _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(council="E06999001"))
    (record,) = records
    assert record["status"] == "recorded"
    assert record["value"] == {
        "areaName": "Northbridge",
        "year": 2025,
        "measure": topic.MEASURE,
        "ratio": "8.44",
    }
    assert record["label"] == "House price to earnings ratio, Northbridge"
    assert record["sourceRecordId"] == "E06999001"
    on = (edition.publisher_date or edition.fetched_on).isoformat()
    assert record["source"] == source_block(SOURCE, on)
    assert counter.counts == []


def test_affordability_covered_no_rows_no_record_in_source(conn: Conn, tmp_path: Path) -> None:
    """Fellshire's 2025 ratio is `[x]`: the 2024 figure is not shown as if current."""
    _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(council="E06999002"))
    (record,) = records
    assert record["status"] == "no-record-in-source"
    assert record["label"] == "No affordability ratio for this area in this source"
    assert "value" not in record
    assert counter.counts == []


def test_affordability_unknown_code_source_failed_counted(conn: Conn, tmp_path: Path) -> None:
    _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(council="E06999999"))
    assert [r["status"] for r in records] == ["source-failed"]
    assert counter.counts == [(SOURCE, "unknown-code")]


def test_affordability_outside_coverage_not_covered(conn: Conn, tmp_path: Path) -> None:
    _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(country=WALES, council="W06999001"))
    assert [r["status"] for r in records] == ["not-covered"]
    assert counter.counts == []


def test_affordability_record_validates_against_schema(conn: Conn, tmp_path: Path) -> None:
    _load(conn, tmp_path)
    for council in ("E06999001", "E06999002", "E06999999"):
        records, _ = check_topic(conn, topic, place(council=council))
        assert len(records) == 1
