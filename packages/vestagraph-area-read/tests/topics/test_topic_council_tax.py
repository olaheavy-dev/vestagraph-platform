"""Council tax by band (MHCLG Table 9), joined on ONSPD's OSLAUA against `ONS Code`. The code year
is not confirmed, so a code the edition does not hold is source-failed and counted. Rows are
synthetic; columns are the adapter's own names."""

from __future__ import annotations

from datetime import date
from pathlib import Path
from typing import Any

from area_read_topics_support import Conn, check_topic, load_source, place, source_block
from vestagraph_area_read.topics import WALES, Edition
from vestagraph_area_read.topics import council_tax as topic
from vestagraph_pipeline.sources import mhclg_council_tax

SOURCE = "mhclg-council-tax"
COLUMNS = mhclg_council_tax.TABLE_COLUMNS
TYPES = dict(mhclg_council_tax.COLUMN_TYPES)
PUBLISHED = date(2026, 3, 25)
ROWS: list[tuple[Any, ...]] = [
    # ecode, ons_code, authority, band_a .. band_h, notes
    ("E9991", "E06999001", "Northbridge", "1440.00", "1680.00", "1920.00", "2160.00",
     "2640.00", "3120.00", "3600.00", "4320.00", None, "2026-27"),
    ("E9992", "E06999002", "Fellshire", None, None, None, None, None, None, None, None, "[x]",
     "2026-27"),
]  # fmt: skip


def _load(conn: Conn, tmp_path: Path) -> Edition:
    return load_source(conn, tmp_path, SOURCE, COLUMNS, ROWS, TYPES, PUBLISHED)


def test_council_tax_rows_found_recorded(conn: Conn, tmp_path: Path) -> None:
    """Each band's charge is the published text, unchanged ("1440.00" stays "1440.00"). The tax
    year is the one the edition stores; the source date is the publication date."""
    _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(council="E06999001"))
    (record,) = records
    assert record["status"] == "recorded"
    assert record["value"] == {
        "authorityName": "Northbridge",
        "taxYear": "2026-27",
        "bands": [
            {"band": "A", "annualCharge": "1440.00"},
            {"band": "B", "annualCharge": "1680.00"},
            {"band": "C", "annualCharge": "1920.00"},
            {"band": "D", "annualCharge": "2160.00"},
            {"band": "E", "annualCharge": "2640.00"},
            {"band": "F", "annualCharge": "3120.00"},
            {"band": "G", "annualCharge": "3600.00"},
            {"band": "H", "annualCharge": "4320.00"},
        ],
    }
    assert record["label"] == "Council tax charges by band, Northbridge"
    assert record["level"] == {"kind": "local-authority", "areaName": "Northbridge"}
    assert record["sourceRecordId"] == "E06999001"
    assert record["source"] == source_block(SOURCE, "2026-03-25")
    assert counter.counts == []


def test_topic_council_tax_record_has_tax_year(conn: Conn, tmp_path: Path) -> None:
    """The record's `taxYear` is the year the edition stores (read from the publisher's file by
    the adapter), as published ("2026-27"), never worked out from the dates."""
    _load(conn, tmp_path)
    (record,), _ = check_topic(conn, topic, place(council="E06999001"))
    assert record["value"]["taxYear"] == "2026-27"
    conn.execute("UPDATE area.mhclg_council_tax_e1 SET tax_year = '2027-28'")
    (changed,), _ = check_topic(conn, topic, place(council="E06999001"))
    assert changed["value"]["taxYear"] == "2027-28"


def test_topic_council_tax_row_without_year_fails(conn: Conn, tmp_path: Path) -> None:
    """The register makes the year required, so a stored row with none is corrupt data: the topic
    fails (like a missing authority), and never leaves the year out (rule 7)."""
    _load(conn, tmp_path)
    conn.execute("ALTER TABLE area.mhclg_council_tax_e1 ALTER COLUMN tax_year DROP NOT NULL")
    conn.execute("UPDATE area.mhclg_council_tax_e1 SET tax_year = NULL")
    records, _ = check_topic(conn, topic, place(council="E06999001"))
    assert [r["status"] for r in records] == ["source-failed"]
    assert "value" not in records[0]


def test_council_tax_covered_no_rows_no_record_in_source(conn: Conn, tmp_path: Path) -> None:
    """Fellshire's every band is `[x]` (stored as no value): covered, code known, nothing found."""
    _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(council="E06999002"))
    (record,) = records
    assert record["status"] == "no-record-in-source"
    assert "value" not in record
    assert record["level"] == {"kind": "local-authority", "areaName": "Fellshire"}
    assert counter.counts == []


def test_council_tax_unknown_code_source_failed_counted(conn: Conn, tmp_path: Path) -> None:
    _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(council="E06999999"))
    (record,) = records
    assert record["status"] == "source-failed"
    assert record["label"] == "Council tax lookup failed; not known right now"
    assert counter.counts == [(SOURCE, "unknown-code")]


def test_council_tax_code_from_other_year_source_failed(conn: Conn, tmp_path: Path) -> None:
    """A council reorganised since the file's code year: ONSPD gives the new council's code
    (made up here, E06999101), the edition holds only the old councils' codes. Not known, never
    "no record" (design, "Joining each topic to the postcode")."""
    _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(council="E06999101"))
    assert [r["status"] for r in records] == ["source-failed"]
    assert "value" not in records[0]
    assert counter.counts == [(SOURCE, "unknown-code")]


def test_council_tax_outside_coverage_not_covered(conn: Conn, tmp_path: Path) -> None:
    _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(country=WALES, council="W06999001"))
    (record,) = records
    assert record["status"] == "not-covered"
    assert record["level"] == {"kind": "local-authority", "areaName": "W06999001"}
    assert counter.counts == []


def test_council_tax_record_validates_against_schema(conn: Conn, tmp_path: Path) -> None:
    _load(conn, tmp_path)
    for council in ("E06999001", "E06999002", "E06999999"):
        records, _ = check_topic(conn, topic, place(council=council))
        assert len(records) == 1
