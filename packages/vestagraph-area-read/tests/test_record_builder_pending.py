"""Record topics with no module yet (batch 3, R7): each reads `source-failed`, never missing and
never a clean gap, so every counted topic of the registry has a record (rule 7). No database."""

from __future__ import annotations

import json

from area_read_topics_support import (
    FETCHED_ON,
    REFERENCE,
    REGISTER,
    WORDING,
    assert_valid_record,
    place,
)
from vestagraph_area.records import read_registry
from vestagraph_area_read.builder import (
    PENDING_SOURCES,
    RECORD_TOPIC_ORDER,
    TOPIC_MODULES,
    build_records,
    pending_topic_rows,
)

REGISTRY = read_registry(REFERENCE / ".." / "data" / "pilot-topics.json")


def test_record_topic_order_is_the_record_schemas() -> None:
    schema = json.loads((REFERENCE / ".." / "schema" / "postcode-area.schema.json").read_text())
    assert (
        list(RECORD_TOPIC_ORDER)
        == schema["$defs"]["postcodeAreaItem"]["properties"]["topic"]["enum"]
    )


def test_pending_sources_and_modules_cover_every_record_topic_once() -> None:
    modules = {m.RECORD_TOPIC for m in TOPIC_MODULES}
    assert modules.isdisjoint(PENDING_SOURCES)
    assert modules | set(PENDING_SOURCES) == set(RECORD_TOPIC_ORDER)
    for source_id in PENDING_SOURCES.values():
        assert source_id in REGISTER


def test_pending_topic_rows_every_counted_topic_gets_a_source_failed_record() -> None:
    rows = pending_topic_rows(REGISTRY)
    records = build_records(place(), rows, REGISTER, {}, WORDING, checked_on=FETCHED_ON)
    for record in records:
        assert_valid_record(record)
        assert record["status"] == "source-failed"
        assert "value" not in record
        assert record["source"]["date"] == FETCHED_ON.isoformat()
    # Every record topic the registry's counted topics read that has no module has a record.
    wanted = {rt for t in REGISTRY.topics if t.counted for rt in t.record_topics} - {
        m.RECORD_TOPIC for m in TOPIC_MODULES
    }
    assert {r["topic"] for r in records} == wanted


def test_pending_topic_rows_amenity_one_record_per_subtype_numbered_from_one() -> None:
    """Everyday places and places of worship both read amenity records, told apart by subtype."""
    rows = [r for r in pending_topic_rows(REGISTRY) if r.topic == "amenity"]
    records = build_records(place(), rows, REGISTER, {}, WORDING, checked_on=FETCHED_ON)
    counted = [t for t in REGISTRY.topics if t.counted and "amenity" in t.record_topics]
    subtypes = [s for t in counted for s in t.record_subtypes]
    assert [r["subtype"] for r in records] == subtypes
    assert [r["id"].rsplit("-", 1)[1] for r in records] == [
        str(n) for n in range(1, len(subtypes) + 1)
    ]


def test_pending_topic_rows_neighbourhood_level_carries_the_lsoa_code() -> None:
    rows = [r for r in pending_topic_rows(REGISTRY) if r.topic == "green-space"]
    (record,) = build_records(place(), rows, REGISTER, {}, WORDING, checked_on=FETCHED_ON)
    assert record["level"] == {"kind": "neighbourhood", "areaName": "E01999021"}


def test_pending_topic_rows_neighbourhood_level_prefers_the_published_name() -> None:
    rows = [r for r in pending_topic_rows(REGISTRY) if r.topic == "air-quality"]
    (record,) = build_records(
        place(),
        rows,
        REGISTER,
        {},
        WORDING,
        checked_on=FETCHED_ON,
        neighbourhood_name="Northbridge Central 003",
    )
    assert record["level"] == {"kind": "neighbourhood", "areaName": "Northbridge Central 003"}
