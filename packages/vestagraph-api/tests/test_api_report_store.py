"""The report store (BE-50): the record-exists index, daily counts, the overall cap and the used
proofs. Pure and in memory: no I/O beyond reading the sources table.

Expected keys are written from the sample records (``postcode-area.json``) and the sources table
(``data/record-sources.json``), not from the code under test.
"""

from __future__ import annotations

import json
from datetime import date, timedelta
from pathlib import Path
from typing import Any

import pytest
from jsonschema import Draft202012Validator
from referencing import Registry as SchemaRegistry
from referencing import Resource
from referencing.jsonschema import DRAFT202012
from vestagraph_api.report_store import (
    OverallCap,
    ReportCounts,
    ReportKey,
    UsedProofs,
    _council_code,
    build_index,
    read_record_sources,
)
from vestagraph_area.records import AreaRecord, read_postcode_area, read_registry

FIXTURES = Path(__file__).resolve().parents[2] / "fixtures"
SCHEMA_BASE = "https://vestagraph.invalid/schema/"
TODAY = date(2026, 12, 5)
NB1_COUNCIL = "E06999001"


def _index() -> frozenset[ReportKey]:
    registry = read_registry(FIXTURES / "data" / "pilot-topics.json")
    area = read_postcode_area(FIXTURES / "data" / "postcode-area.json")
    sources = read_record_sources(FIXTURES / "data" / "record-sources.json")
    return build_index(registry, area, sources)


def _counts_validator() -> Draft202012Validator:
    registry: SchemaRegistry[Any] = SchemaRegistry()
    for path in (FIXTURES / "schema").glob("*.schema.json"):
        document = json.loads(path.read_text(encoding="utf-8"))
        registry = registry.with_resource(
            document["$id"], Resource.from_contents(document, DRAFT202012)
        )
    return Draft202012Validator(
        {"$ref": f"{SCHEMA_BASE}problem-report-counts.schema.json"}, registry=registry
    )


class _Day:
    """A clock the test moves by hand."""

    def __init__(self, today: date) -> None:
        self.today = today

    def __call__(self) -> date:
        return self.today


class _Seconds:
    def __init__(self) -> None:
        self.now = 1_000_000.0

    def __call__(self) -> float:
        return self.now


# ---- the index (REPORT-10, REPORT-11, REPORT-31) ----


def test_build_index_sample_postcode_holds_its_source_topic_and_council() -> None:
    index = _index()
    assert ReportKey("naptan", "getting-around", None, NB1_COUNCIL) in index
    assert ReportKey("openstreetmap", "places-of-worship", None, NB1_COUNCIL) in index
    assert ReportKey("openstreetmap", "everyday-places", None, NB1_COUNCIL) in index


def test_build_index_gap_record_without_a_council_holds_a_null_council() -> None:
    # NB7 1RR's sold price is a gap record (NB7-1RR-AREA-SOLD-PRICE-1) and its council-rent
    # record holds no council code, so the council is never guessed.
    index = _index()
    assert ReportKey("hm-land-registry", "sold-nearby", None, None) in index
    assert ReportKey("hm-land-registry", "sold-nearby", None, NB1_COUNCIL) in index


def test_build_index_a_council_is_never_mixed_across_postcodes() -> None:
    index = _index()
    assert ReportKey("naptan", "getting-around", None, None) in index  # NB7 1RR's stop
    assert ReportKey("hm-land-registry", "sold-nearby", None, "E06999999") not in index


def test_build_index_family_view_and_welsh_postcode_hold_nothing() -> None:
    # The Welsh test postcode ZZ1 0AA has no records, and the Family view is not a counted topic.
    index = _index()
    assert all(key.topic != "family-view" for key in index)
    registry = read_registry(FIXTURES / "data" / "pilot-topics.json")
    counted = {t.key for t in registry.topics if t.counted}
    assert {key.topic for key in index} <= counted


def test_build_index_no_key_has_a_record_id() -> None:
    # No record in our data carries a source's own identifier yet (#349).
    assert all(key.record_id is None for key in _index())


# ---- the council rule (same as the web app's councilOf; REPORT-11, REPORT-20) ----


def _rec(
    topic: str, value: dict[str, Any] | None = None, council_name: str | None = None
) -> AreaRecord:
    return AreaRecord("R", "ZZ1 1AA", topic, None, "recorded", "L", value, council_name)


def test_council_code_without_a_named_local_authority_record_is_none() -> None:
    rent = _rec("council-rent", {"councilCode": "E06000001"})
    assert _council_code([rent]) is None


def test_council_code_with_an_empty_code_is_none() -> None:
    rent = _rec("council-rent", {"councilCode": ""}, council_name="Fellshire Council")
    assert _council_code([rent]) is None


def test_council_code_with_a_name_and_a_code_is_the_code() -> None:
    rent = _rec("council-rent", {"councilCode": "E06000001"}, council_name="Northbridge")
    assert _council_code([_rec("council-tax", None, "Northbridge"), rent]) == "E06000001"


def test_council_code_names_a_council_on_another_record_and_reads_the_rent_code() -> None:
    rent = _rec("council-rent", {"councilCode": "E06000001"})
    assert _council_code([_rec("council-tax", None, "Northbridge"), rent]) == "E06000001"


def test_council_code_sample_postcodes_match_the_web_app() -> None:
    # The same two postcodes the web app's view test checks: NB1 4XY has a code, NB7 1RR has none.
    area = read_postcode_area(FIXTURES / "data" / "postcode-area.json")
    found = {p: _council_code([r for r in area.records if r.postcode == p]) for p in area.postcodes}
    assert found["NB1 4XY"] == NB1_COUNCIL
    assert found["NB7 1RR"] is None


# ---- the counts (REPORT-25 to REPORT-28) ----


def test_add_same_key_twice_on_one_day_gives_one_count_of_two() -> None:
    counts = ReportCounts(_Day(TODAY))
    key = ReportKey("naptan", "getting-around", None, NB1_COUNCIL)
    counts.add(key, "out-of-date")
    counts.add(key, "out-of-date")
    assert counts.export() == [
        {
            "date": "2026-12-05",
            "source": "naptan",
            "reason": "out-of-date",
            "count": 2,
            "topic": "getting-around",
            "localAuthority": NB1_COUNCIL,
        }
    ]


def test_add_next_day_starts_a_second_count() -> None:
    day = _Day(TODAY)
    counts = ReportCounts(day)
    key = ReportKey("naptan", "getting-around", None, NB1_COUNCIL)
    counts.add(key, "wrong")
    day.today = TODAY + timedelta(days=1)
    counts.add(key, "wrong")
    assert [(c["date"], c["count"]) for c in counts.export()] == [
        ("2026-12-05", 1),
        ("2026-12-06", 1),
    ]


def test_add_reasons_are_counted_apart() -> None:
    counts = ReportCounts(_Day(TODAY))
    key = ReportKey("naptan", "getting-around", None, NB1_COUNCIL)
    counts.add(key, "wrong")
    counts.add(key, "missing-something")
    assert sorted(str(c["reason"]) for c in counts.export()) == ["missing-something", "wrong"]


def test_add_count_older_than_90_days_is_dropped_and_90_days_is_kept() -> None:
    day = _Day(TODAY)
    counts = ReportCounts(day)
    old = ReportKey("naptan", "getting-around", None, NB1_COUNCIL)
    other = ReportKey("ofcom", "broadband", None, NB1_COUNCIL)
    counts.add(old, "wrong")
    day.today = TODAY + timedelta(days=90)
    counts.add(other, "wrong")
    assert {c["source"] for c in counts.export()} == {"naptan", "ofcom"}  # 90 days old: kept
    day.today = TODAY + timedelta(days=91)
    counts.add(other, "wrong")
    assert {c["source"] for c in counts.export()} == {"ofcom"}  # 91 days old: gone


def test_add_key_with_a_record_id_is_refused() -> None:
    counts = ReportCounts(_Day(TODAY))
    with pytest.raises(ValueError, match="record"):
        counts.add(ReportKey("naptan", "getting-around", "490000077E", NB1_COUNCIL), "wrong")
    assert counts.export() == []


def test_export_validates_against_the_counts_schema_and_holds_no_personal_field() -> None:
    counts = ReportCounts(_Day(TODAY))
    counts.add(ReportKey("naptan", "getting-around", None, NB1_COUNCIL), "out-of-date")
    counts.add(ReportKey("hm-land-registry", "sold-nearby", None, None), "missing-something")
    document = {"retentionDays": 90, "counts": counts.export()}
    _counts_validator().validate(document)
    forbidden = {"postcode", "time", "comment", "clientKey", "ipAddress", "reportId", "userId"}
    for entry in counts.export():
        assert not forbidden & entry.keys()


def test_export_without_a_council_leaves_local_authority_out() -> None:
    counts = ReportCounts(_Day(TODAY))
    counts.add(ReportKey("hm-land-registry", "sold-nearby", None, None), "wrong")
    assert "localAuthority" not in counts.export()[0]


def test_take_finished_days_returns_an_earlier_day_once() -> None:
    day = _Day(TODAY)
    counts = ReportCounts(day)
    key = ReportKey("naptan", "getting-around", None, NB1_COUNCIL)
    counts.add(key, "wrong")
    assert counts.take_finished_days() == []  # today is not finished
    day.today = TODAY + timedelta(days=1)
    counts.add(key, "wrong")
    finished = counts.take_finished_days()
    assert [(c["date"], c["count"]) for c in finished] == [("2026-12-05", 1)]
    assert counts.take_finished_days() == []  # once only


def test_take_finished_days_with_today_returns_the_open_day_too() -> None:
    # At shutdown the open day is finished as well (the API stops, the counts would be lost).
    counts = ReportCounts(_Day(TODAY))
    counts.add(ReportKey("naptan", "getting-around", None, NB1_COUNCIL), "wrong")
    assert len(counts.take_finished_days(include_today=True)) == 1
    assert counts.take_finished_days(include_today=True) == []


# ---- the overall cap ----


def test_allow_after_the_limit_is_refused_and_allowed_again_after_the_window() -> None:
    seconds = _Seconds()
    cap = OverallCap(limit=3, window_seconds=3600, clock=seconds)
    assert [cap.allow() for _ in range(4)] == [True, True, True, False]
    seconds.now += 3599
    assert cap.allow() is False
    seconds.now += 1  # the first attempts are exactly one window old
    assert cap.allow() is True


def test_has_room_does_not_record_an_attempt() -> None:
    cap = OverallCap(limit=1, window_seconds=60, clock=_Seconds())
    assert [cap.has_room() for _ in range(3)] == [True, True, True]
    cap.record()
    assert cap.has_room() is False


# ---- the used proofs ----


def test_use_same_signature_twice_is_refused_the_second_time() -> None:
    seconds = _Seconds()
    proofs = UsedProofs(clock=seconds)
    assert proofs.use("sig", seconds.now + 600) is True
    assert proofs.use("sig", seconds.now + 600) is False
    assert proofs.use("other", seconds.now + 600) is True


def test_use_after_expiry_the_store_is_empty() -> None:
    seconds = _Seconds()
    proofs = UsedProofs(clock=seconds)
    proofs.use("sig", seconds.now + 600)
    assert len(proofs) == 1
    seconds.now += 601
    proofs.use("later", seconds.now + 600)
    assert len(proofs) == 1  # only the new one: "sig" was dropped
