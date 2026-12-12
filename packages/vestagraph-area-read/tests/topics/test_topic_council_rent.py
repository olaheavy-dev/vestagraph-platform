"""Average private rent for the council (ONS PIPR Table 1), joined on ONSPD's OSLAUA against
`Area code`. The record links to the council; it is recorded when the newest month's rent is
published. Rows are synthetic; columns are the adapter's own names."""

from __future__ import annotations

from datetime import date
from pathlib import Path
from typing import Any

from area_read_topics_support import Conn, check_topic, load_source, place, source_block
from vestagraph_area_read.topics import WALES, Edition
from vestagraph_area_read.topics import council_rent as topic
from vestagraph_pipeline.sources import ons_private_rents

SOURCE = "ons-private-rents"
COLUMNS = ("time_period", "area_code", "area_name", "region_or_country_name", "rental_price")
TYPES = {"rental_price": "numeric"}
PUBLISHED = date(2026, 11, 18)
ROWS: list[tuple[Any, ...]] = [
    ("2026-09", "E06999001", "Northbridge", "North", "950"),
    ("2026-10", "E06999001", "Northbridge", "North", "960"),
    ("2026-09", "E06999002", "Fellshire", "North", "700"),
    ("2026-10", "E06999002", "Fellshire", "North", None),
]


def _load(conn: Conn, tmp_path: Path) -> Edition:
    return load_source(conn, tmp_path, SOURCE, COLUMNS, ROWS, TYPES, PUBLISHED)


def test_council_rent_columns_are_the_adapters() -> None:
    names = {ours for _, ours in ons_private_rents.COLUMNS}
    assert set(COLUMNS) <= names
    assert ons_private_rents.COLUMN_TYPES["rental_price"] == "numeric"


def test_council_rent_rows_found_recorded(conn: Conn, tmp_path: Path) -> None:
    _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(council="E06999001"))
    (record,) = records
    assert record["status"] == "recorded"
    assert record["value"] == {"councilCode": "E06999001"}
    assert record["label"] == "Average private rent, Northbridge"
    assert record["level"] == {"kind": "local-authority", "areaName": "Northbridge"}
    assert record["source"] == source_block(SOURCE, "2026-11-18")
    assert counter.counts == []


def test_council_rent_covered_no_rows_no_record_in_source(conn: Conn, tmp_path: Path) -> None:
    """Fellshire's newest month (2026-10) has no published rent: no record, never September's."""
    _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(council="E06999002"))
    (record,) = records
    assert record["status"] == "no-record-in-source"
    assert record["label"] == "No average private rent for this area in this source"
    assert counter.counts == []


def test_council_rent_unknown_code_source_failed_counted(conn: Conn, tmp_path: Path) -> None:
    _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(council="E06999999"))
    assert [r["status"] for r in records] == ["source-failed"]
    assert counter.counts == [(SOURCE, "unknown-code")]


def test_council_rent_outside_coverage_not_covered(conn: Conn, tmp_path: Path) -> None:
    _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(country=WALES, council="W06999001"))
    assert [r["status"] for r in records] == ["not-covered"]
    assert counter.counts == []


def test_council_rent_record_validates_against_schema(conn: Conn, tmp_path: Path) -> None:
    _load(conn, tmp_path)
    for council in ("E06999001", "E06999002", "E06999999"):
        records, _ = check_topic(conn, topic, place(council=council))
        assert len(records) == 1
