"""The source stamps of a sample answer: which date a source's edition takes."""

from typing import Any

from vestagraph_area.sample_answer import sample_sources

_SOURCES = {"school": "ofsted", "school-inspection": "ofsted", "radon": "bgs"}


def _record(topic: str, status: str, date: str) -> dict[str, Any]:
    return {"topic": topic, "status": status, "source": {"date": date}}


def test_sample_sources_edition_date_ignores_a_failed_records_date() -> None:
    """One source, two records: a recorded one dated 2025-01 and a failed one dated 2026-10.
    The source did serve the recorded record, so it is cached with the date of that record;
    the failed record's later date must not become the edition date."""
    records = [
        _record("school", "recorded", "2025-01"),
        _record("school-inspection", "source-failed", "2026-10"),
    ]
    assert sample_sources(records, _SOURCES) == [
        {
            "sourceId": "ofsted",
            "provenance": "cached",
            "editionDate": "2025-01",
            "confirmedOn": None,
            "freshness": None,
        }
    ]


def test_sample_sources_all_failed_is_unavailable_with_no_date() -> None:
    records = [_record("radon", "source-failed", "2026-10")]
    assert sample_sources(records, _SOURCES) == [
        {
            "sourceId": "bgs",
            "provenance": "unavailable",
            "editionDate": None,
            "confirmedOn": None,
            "freshness": None,
        }
    ]
