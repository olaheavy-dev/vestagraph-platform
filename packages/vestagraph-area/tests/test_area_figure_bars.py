"""The area figures the batch 4 designs draw (DA-48), proved by worked cases.

The cases are in area-held-places.json and area-green-space-bar.json, worked by hand from the
fixture and the approved Check an area render, so a wrong calculation cannot confirm itself.
"""

from fractions import Fraction
from typing import Any

import pytest
from area_support import fixtures_directory, read_json
from vestagraph_area.figure_bars import bar_percent, green_space_bar, held_places
from vestagraph_area.records import AreaRecord, InvalidAreaDataError, read_postcode_area

TEST_CASES = fixtures_directory() / "test-cases"
HELD_CASES = read_json(TEST_CASES / "area-held-places.json")["cases"]
GREEN_CASES = read_json(TEST_CASES / "area-green-space-bar.json")["cases"]
AREA = read_postcode_area(fixtures_directory() / "data" / "postcode-area.json")


def _place(raw: dict[str, Any]) -> AreaRecord:
    value = None
    if raw["status"] in ("recorded", "stale"):
        value = {}
        if "distanceMetres" in raw:
            value["distanceMetres"] = Fraction(raw["distanceMetres"])
    return AreaRecord(
        id=raw["id"],
        postcode="ZZ1 1AA",
        topic=raw["topic"],
        subtype=raw["subtype"],
        status=raw["status"],
        label=f"Label {raw['id']}",
        value=value,
    )


def _green(raw: dict[str, Any]) -> AreaRecord:
    value: dict[str, Any] = {
        "standardName": "Standard",
        "publishedFigure": "As published",
        "edition": "2024",
    }
    if "homesWithinPercent" in raw:
        value["homesWithinPercent"] = raw["homesWithinPercent"]
    return AreaRecord(
        id=raw["id"],
        postcode="ZZ1 1AA",
        topic="green-space",
        subtype=None,
        status=raw["status"],
        label=f"Label {raw['id']}",
        value=value,
    )


def _from_data(postcode: str) -> list[AreaRecord]:
    return [r for r in AREA.records if r.postcode == postcode]


@pytest.mark.parametrize("case", HELD_CASES, ids=[c["id"] for c in HELD_CASES])
def test_held_places_worked_cases_match_expected(case: dict[str, Any]) -> None:
    inputs = case["inputs"]
    records = (
        _from_data(inputs["dataPostcode"])
        if "dataPostcode" in inputs
        else [_place(raw) for raw in inputs["records"]]
    )

    found = held_places(records)

    expected = case["expected"]
    assert found.count == expected["count"]
    farthest = expected["farthestMetres"]
    assert found.farthest_metres == (None if farthest is None else Fraction(farthest))
    assert [(b.record_id, b.percent) for b in found.bars] == [
        (b["recordId"], b["percent"]) for b in expected["bars"]
    ]


@pytest.mark.parametrize("case", GREEN_CASES, ids=[c["id"] for c in GREEN_CASES])
def test_green_space_bar_worked_cases_match_expected(case: dict[str, Any]) -> None:
    inputs = case["inputs"]
    records = (
        _from_data(inputs["dataPostcode"])
        if "dataPostcode" in inputs
        else [_green(raw) for raw in inputs["records"]]
    )

    bar = green_space_bar(records)

    expected = case["expected"]["bar"]
    if expected is None:
        assert bar is None
    else:
        assert bar is not None
        assert (bar.record_id, bar.percent) == (expected["recordId"], expected["percent"])


def test_bar_percent_negative_distance_raises() -> None:
    # Decision 0034's negative cases do not arise: a distance is never negative, so it is refused.
    with pytest.raises(ValueError, match="negative"):
        bar_percent(Fraction(-45), Fraction(1000))


def test_bar_percent_beyond_the_farthest_raises() -> None:
    # The farthest is the largest held distance, so a longer one is a programming error.
    with pytest.raises(ValueError, match="farthest"):
        bar_percent(Fraction(1001), Fraction(1000))


@pytest.mark.parametrize("text", ["100.01", "-1", "94%", "", "1e2"])
def test_green_space_bar_bad_percent_raises(text: str) -> None:
    record = _green({"id": "g", "status": "recorded", "homesWithinPercent": text})
    with pytest.raises(InvalidAreaDataError):
        green_space_bar([record])


def test_green_space_bar_two_held_figures_raises() -> None:
    # One postcode has one green-space figure; two would leave the bar ambiguous.
    records = [
        _green({"id": "g1", "status": "recorded", "homesWithinPercent": "50"}),
        _green({"id": "g2", "status": "recorded", "homesWithinPercent": "60"}),
    ]
    with pytest.raises(InvalidAreaDataError):
        green_space_bar(records)


def test_green_space_bar_sample_figure_matches_published_wording() -> None:
    # The number is recorded once as a structured input; it must be the same figure the
    # record's published wording quotes, so the two can never drift apart.
    for record in AREA.records:
        if record.topic != "green-space" or record.value is None:
            continue
        percent = record.value.get("homesWithinPercent")
        if percent is not None:
            assert record.value["publishedFigure"].startswith(f"{percent}% ")
