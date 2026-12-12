"""The wording for real area records (batch 3, task R2).

``reference/area-record-wording.json`` holds, per record topic, the fixed words a real record
carries (coverage, what it does not establish, the level, the method lines and the gap labels).
Until the founder's copy review changes them, they equal the sample wording in
``data/postcode-area.json`` without the "(synthetic)" marker. The expected topics come from the
record schema's own list, not from the wording file, so a missing entry cannot confirm itself.
"""

import copy
import json

from fixtures_support import (
    Json,
    fixtures_directory,
    load,
    mentions,
    read_file,
    schema_directory,
)
from vestagraph_fixture_validator.validator import FixtureProblem, validate_instance

GAP_STATUSES = {"no-record-in-source", "not-covered", "source-failed"}


def _wording() -> Json:
    return read_file(fixtures_directory() / "reference" / "area-record-wording.json")


def _problems(document: Json) -> list[FixtureProblem]:
    return validate_instance(document, "area-record-wording.schema.json", schema_directory())


def _record_topics() -> list[str]:
    schema = read_file(schema_directory() / "postcode-area.schema.json")
    topics: list[str] = schema["$defs"]["postcodeAreaItem"]["properties"]["topic"]["enum"]
    return topics


def test_area_record_wording_every_topic_has_entry() -> None:
    wording = _wording()
    assert sorted(wording["topics"]) == sorted(_record_topics())
    assert _problems(wording) == []


def test_area_record_wording_no_synthetic_text() -> None:
    text = json.dumps(_wording(), ensure_ascii=False, default=str).lower()
    assert "synthetic" not in text


def test_area_record_wording_unknown_topic_rejected() -> None:
    document = copy.deepcopy(_wording())
    document["topics"]["made-up-topic"] = copy.deepcopy(document["topics"]["school"])
    assert mentions(_problems(document), "made-up-topic")


def test_area_record_wording_missing_topic_rejected() -> None:
    document = copy.deepcopy(_wording())
    del document["topics"]["radon"]
    assert mentions(_problems(document), "radon")


def test_area_record_wording_equals_sample_wording_without_synthetic() -> None:
    wording = _wording()["topics"]
    for item in load("postcode-area")["area"]:
        entry = wording[item["topic"]]
        if item["status"] in ("recorded", "stale"):
            assert entry["coverage"] == item["coverage"]
            by_subtype = entry.get("doesNotEstablishBySubtype", {})
            expected = by_subtype.get(item.get("subtype"), entry["doesNotEstablish"])
            if item["topic"] != "crime":
                assert expected == item["doesNotEstablish"]
            level = {k: v for k, v in item["level"].items() if k != "areaName"}
            assert entry["level"] == level
        value = item.get("value")
        if isinstance(value, dict) and "distanceMethod" in value:
            assert entry["distanceMethod"] == value["distanceMethod"].removesuffix(", synthetic")
        if isinstance(value, dict) and "walkingMethod" in value:
            assert entry["walkingMethod"] == value["walkingMethod"].removesuffix(", synthetic")


def test_area_record_wording_gap_labels_only_gap_statuses() -> None:
    for entry in _wording()["topics"].values():
        assert set(entry.get("gapLabels", {})) <= GAP_STATUSES


def test_area_record_wording_crime_says_locations_approximate() -> None:
    crime = _wording()["topics"]["crime"]
    assert "approximate" in crime["doesNotEstablish"]
    assert "without a location" in crime["unlocatedNote"]
    assert "may be lower" in crime["unlocatedNote"]
    assert "unlocatedNote" not in _wording()["topics"]["school"]
