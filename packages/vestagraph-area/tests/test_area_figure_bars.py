"""The area figures the batch 4 designs draw (DA-48), proved by worked cases.

The cases are in area-held-places.json, worked by hand from the
fixture and the approved Check an area render, so a wrong calculation cannot confirm itself.
"""

from fractions import Fraction
from typing import Any

import pytest
from area_support import fixtures_directory, read_json
from vestagraph_area import figure_bars
from vestagraph_area.figure_bars import bar_percent, held_places
from vestagraph_area.records import AreaRecord, read_postcode_area

TEST_CASES = fixtures_directory() / "test-cases"
HELD_CASES = read_json(TEST_CASES / "area-held-places.json")["cases"]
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


def test_bar_percent_negative_distance_raises() -> None:
    # Decision 0034's negative cases do not arise: a distance is never negative, so it is refused.
    with pytest.raises(ValueError, match="negative"):
        bar_percent(Fraction(-45), Fraction(1000))


def test_bar_percent_beyond_the_farthest_raises() -> None:
    # The farthest is the largest held distance, so a longer one is a programming error.
    with pytest.raises(ValueError, match="farthest"):
        bar_percent(Fraction(1001), Fraction(1000))


def test_figure_bars_has_no_green_space_bar() -> None:
    # Green space is out of the product (DA-58), and the green-space bar (DA-48) with it.
    assert not hasattr(figure_bars, "green_space_bar")
    assert not hasattr(figure_bars, "GreenSpaceBar")
