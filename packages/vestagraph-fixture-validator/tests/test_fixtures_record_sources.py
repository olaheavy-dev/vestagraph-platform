"""The table from record topic to source key (``reference/record-sources.json``, BE-50, REPORT-31).

The API reads it to build the record-exists index; the web app reads a copy. One table, so the
two cannot disagree. Report a problem counts also allow an area count with no council
(REPORT-20, REPORT-31: NB7 1RR holds no council code, and its gap must still be reportable).
"""

import copy
import json

from fixtures_support import Json, fixtures_directory, load, read_file, schema_directory
from vestagraph_fixture_validator.validator import FixtureProblem, validate_instance


def _table() -> Json:
    return read_file(fixtures_directory() / "reference" / "record-sources.json")


def _counts_problems(document: Json) -> list[FixtureProblem]:
    return validate_instance(document, "problem-report-counts.schema.json", schema_directory())


def _schema(name: str) -> Json:
    return json.loads((schema_directory() / name).read_text(encoding="utf-8"))


def test_record_sources_cover_every_record_topic() -> None:
    area_item = _schema("postcode-area.schema.json")["$defs"]["postcodeAreaItem"]
    record_topics = set(area_item["properties"]["topic"]["enum"])
    assert set(_table()["sources"]) == record_topics


def test_record_sources_every_value_is_a_counts_source_key() -> None:
    allowed = set(_schema("problem-report-counts.schema.json")["$defs"]["source"]["enum"])
    assert set(_table()["sources"].values()) <= allowed


def test_record_sources_a_topic_missing_from_the_table_is_rejected() -> None:
    table = copy.deepcopy(_table())
    del table["sources"]["school"]
    assert validate_instance(table, "record-sources.schema.json", schema_directory())


def test_record_sources_an_unknown_source_key_is_rejected() -> None:
    table = copy.deepcopy(_table())
    table["sources"]["school"] = "made-up-source"
    assert validate_instance(table, "record-sources.schema.json", schema_directory())


def test_record_sources_real_file_is_accepted() -> None:
    assert validate_instance(_table(), "record-sources.schema.json", schema_directory()) == []


def test_problem_report_counts_area_count_without_council_is_valid() -> None:
    document = copy.deepcopy(load("problem-report-counts"))
    area = next(c for c in document["counts"] if c.get("topic") == "sold-nearby")
    del area["localAuthority"]
    assert _counts_problems(document) == []


def test_problem_report_counts_fact_count_without_council_is_rejected() -> None:
    document = copy.deepcopy(load("problem-report-counts"))
    fact = next(c for c in document["counts"] if "factRecordId" in c)
    del fact["localAuthority"]
    assert _counts_problems(document)
