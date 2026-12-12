"""Flood risk by postcode (EA postcodes in areas at risk), joined on PCDS. The file lists only
postcodes in areas at risk (B2-7a), so a postcode not listed is no-record-in-source, and there is no
unknown-code case. Rows are synthetic; the columns are the adapter's own (all of them, because the
register's Table Schema checks every count)."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from area_read_topics_support import Conn, check_topic, load_source, place, source_block
from vestagraph_area_read.topics import WALES, Edition
from vestagraph_area_read.topics import flood_risk_postcode as topic
from vestagraph_pipeline.sources import ea_flood_risk_postcode

SOURCE = "ea-flood-risk-postcode"
COLUMNS = tuple(ours for _, ours in ea_flood_risk_postcode.COLUMNS)
TYPES = dict(ea_flood_risk_postcode.COLUMN_TYPES)


def _row(postcode: str, counts: dict[str, str]) -> tuple[Any, ...]:
    return (postcode, *(counts.get(column, "0") for column in COLUMNS[1:]))


ROWS: list[tuple[Any, ...]] = [
    _row(
        "NB1 4XY",
        {"res_cnt_medium": "6", "res_cnt_low": "11", "nrp_cnt_low": "2", "res_cnt_verylow": "4"},
    ),
    _row("PR2 5P*", {}),
]


def _load(conn: Conn, tmp_path: Path) -> Edition:
    return load_source(conn, tmp_path, SOURCE, COLUMNS, ROWS, TYPES)


def test_flood_risk_postcode_rows_found_recorded(conn: Conn, tmp_path: Path) -> None:
    """Every published count is shown as published, zeros included (a published 0 is data);
    the totals (`tot_*`, `*_cntpc`) are left out. 4 bands x 3 property types = 12 counts."""
    edition = _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(postcode="NB1 4XY"))
    (record,) = records
    assert record["status"] == "recorded"
    counts = record["value"]["counts"]
    assert record["value"]["source"] == "Rivers and sea"
    assert len(counts) == 12
    shown = {(c["category"], c["propertyType"]): c["properties"] for c in counts}
    assert shown[("Medium", "residential")] == 6
    assert shown[("Low", "residential")] == 11
    assert shown[("Low", "non-residential")] == 2
    assert shown[("Very low", "residential")] == 4
    assert shown[("High", "residential")] == 0
    assert record["label"] == "Properties by flood risk category, this postcode"
    assert record["level"] == {"kind": "postcode"}
    assert "sourceRecordId" not in record  # the key is the postcode, never a public id (#349)
    on = (edition.publisher_date or edition.fetched_on).isoformat()
    assert record["source"] == source_block(SOURCE, on)
    assert counter.counts == []


def test_flood_risk_postcode_covered_no_rows_no_record_in_source(
    conn: Conn, tmp_path: Path
) -> None:
    _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(postcode="NB2 9ZZ"))
    (record,) = records
    assert record["status"] == "no-record-in-source"
    assert record["label"] == "This postcode is not listed in this source"
    assert "value" not in record
    assert counter.counts == []


def test_flood_risk_postcode_unknown_code_source_failed_counted(conn: Conn, tmp_path: Path) -> None:
    """The join is the postcode itself, which ONSPD always gives, and a postcode absent from the
    file is a gap in the source (B2-7a). So flood has no unknown code: an absent postcode is
    no-record-in-source, and nothing is counted."""
    _load(conn, tmp_path)
    assert topic.JOIN == "PCDS"
    records, counter = check_topic(conn, topic, place(postcode="NB3 9ZZ"))
    assert [r["status"] for r in records] == ["no-record-in-source"]
    assert counter.counts == []


def test_flood_risk_postcode_outside_coverage_not_covered(conn: Conn, tmp_path: Path) -> None:
    _load(conn, tmp_path)
    records, counter = check_topic(conn, topic, place(country=WALES, postcode="NB1 4XY"))
    (record,) = records
    assert record["status"] == "not-covered"
    assert "value" not in record
    assert counter.counts == []


def test_flood_risk_postcode_record_validates_against_schema(conn: Conn, tmp_path: Path) -> None:
    _load(conn, tmp_path)
    for postcode in ("NB1 4XY", "NB2 9ZZ"):
        records, _ = check_topic(conn, topic, place(postcode=postcode))
        assert len(records) == 1
