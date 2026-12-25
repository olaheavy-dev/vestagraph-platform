"""The per-postcode area result and the typed-postcode lookup."""

import json
from typing import Any

import pytest
from area_support import fixtures_directory
from vestagraph_area.area_check import (
    _council_rent,
    check_postcode,
    council_code_of,
    postcode_result,
)
from vestagraph_area.council_records import read_council_area
from vestagraph_area.records import (
    AreaRecord,
    PostcodeArea,
    read_postcode_area,
    read_registry,
    read_sample_priorities,
)


@pytest.mark.parametrize("postcode", ["NB1 4XY", "NB7 1RR"])
def test_postcode_result_each_sample_equals_generated_entry(postcode: str) -> None:
    fixtures = fixtures_directory()
    registry = read_registry(fixtures / "data" / "pilot-topics.json")
    area = read_postcode_area(fixtures / "data" / "postcode-area.json")
    priorities = read_sample_priorities(fixtures / "data" / "sample-priorities.json", registry)
    generated = json.loads((fixtures / "generated" / "area-result.json").read_text("utf-8"))
    expected = next(p for p in generated["postcodes"] if p["postcode"] == postcode)
    councils = read_council_area(fixtures / "data" / "council-area.json")
    assert postcode_result(registry, area, priorities, postcode, councils) == expected


def _area() -> PostcodeArea:
    return read_postcode_area(fixtures_directory() / "data" / "postcode-area.json")


def test_check_postcode_case_and_spaces_found() -> None:
    lookup = check_postcode(_area(), "nb1  4xy")
    assert lookup.state == "found"
    assert lookup.postcode == "NB1 4XY"


def test_check_postcode_unknown_is_not_found() -> None:
    lookup = check_postcode(_area(), "NB9 9ZZ")
    assert (lookup.state, lookup.postcode, lookup.nation) == ("notFound", None, None)


def test_check_postcode_any_text_is_not_found() -> None:
    assert check_postcode(_area(), "hello").state == "notFound"


def test_check_postcode_wales_is_not_covered() -> None:
    lookup = check_postcode(_area(), "nb4 2wl")
    assert lookup.state == "notCovered"
    assert lookup.nation == "wales"


def _answer(postcode: str) -> dict[str, Any]:
    fixtures = fixtures_directory()
    registry = read_registry(fixtures / "data" / "pilot-topics.json")
    area = read_postcode_area(fixtures / "data" / "postcode-area.json")
    priorities = read_sample_priorities(fixtures / "data" / "sample-priorities.json", registry)
    councils = read_council_area(fixtures / "data" / "council-area.json")
    return postcode_result(registry, area, priorities, postcode, councils)


def test_postcode_result_no_record_gap_has_search_distance() -> None:
    """Each no-record-in-source record of a limit-searched topic carries the distance searched.

    Working: stops, schools and everyday places were searched to the 5 km place search limit,
    5,000 m. 5,000 / 1,609.344 = 3.1068 miles = 31.068 tenths, which rounds to 31 tenths, so
    "3.1 miles". Sold prices and planning were searched to a 500 m radius: 500 rounds to 500
    (nearest 10), under 1,610, so "500 m". Bus departures, school inspection and school demand
    are not searches (the stop or school was found), and keyed areas are not searches either.
    The gap records in the sample data: NB1 4XY has amenity-6 (5,000 m); NB7 1RR has amenity-2
    (5,000 m) and sold-price-1 (500 m); its other gaps are bus departures, broadband, air
    quality, affordability and council rent, which carry none.
    """
    assert _answer("NB1 4XY")["searchDistances"] == [
        {"recordId": "NB1-4XY-AREA-AMENITY-6", "metres": 5000, "display": "3.1 miles"}
    ]
    assert _answer("NB7 1RR")["searchDistances"] == [
        {"recordId": "NB7-1RR-AREA-AMENITY-2", "metres": 5000, "display": "3.1 miles"},
        {"recordId": "NB7-1RR-AREA-SOLD-PRICE-1", "metres": 500, "display": "500 m"},
    ]


def test_postcode_result_council_rent_matches_council_result() -> None:
    """NB1 4XY's council-rent record names council E06999001; its caption is that council's
    "rent" caption in council-result.json, unchanged (the same function made both)."""
    fixtures = fixtures_directory()
    generated = json.loads((fixtures / "generated" / "council-result.json").read_text("utf-8"))
    council = next(c for c in generated["councils"] if c["code"] == "E06999001")
    expected = next(c for c in council["captions"] if c["topic"] == "rent")
    assert _answer("NB1 4XY")["councilRent"] == {
        "councilCode": "E06999001",
        "kind": expected["kind"],
        "values": expected["values"],
    }


def test_postcode_result_council_rent_gap_has_no_council_and_no_figure() -> None:
    """NB7 1RR's council-rent record is a gap with no council code, so the answer is a gap
    with the record's own status as the reason (rule 7: never a figure)."""
    assert _answer("NB7 1RR")["councilRent"] == {
        "councilCode": None,
        "kind": "missing",
        "values": {"topic": "rent", "pattern": "missing", "reason": "no-record-in-source"},
    }


@pytest.mark.parametrize("postcode", ["NB1 4XY", "NB7 1RR"])
def test_postcode_result_sample_crosses_border_false(postcode: str) -> None:
    """The sample postcodes have no point near Wales or Scotland, so the border never matters."""
    assert _answer(postcode)["crossesBorder"] is False


def test_council_rent_recorded_with_unknown_code_is_a_gap_not_known() -> None:
    """A council-rent record with status "recorded" that names a code the council data lacks
    cannot give a caption; the gap's reason is "not-known", never the status "recorded"."""
    record = AreaRecord(
        "R", "NB1 4XY", "council-rent", None, "recorded", "L", {"councilCode": "E99999999"}
    )
    councils = read_council_area(fixtures_directory() / "data" / "council-area.json")
    rent = _council_rent([record], councils, council_code_of([record]))
    assert rent["councilCode"] is None
    assert rent["values"]["reason"] == "not-known"


def test_council_rent_stale_with_unknown_code_is_a_gap_not_known() -> None:
    """A late council-rent record keeps its value (status "stale"); with a code the council data
    lacks it gives no caption, and its reason is "not-known", never the status "stale"."""
    record = AreaRecord(
        "R", "NB1 4XY", "council-rent", None, "stale", "L", {"councilCode": "E99999999"}
    )
    councils = read_council_area(fixtures_directory() / "data" / "council-area.json")
    rent = _council_rent([record], councils, council_code_of([record]))
    assert rent["values"]["reason"] == "not-known"


def test_postcode_result_held_places_in_answer_shape() -> None:
    """The answer carries DA-48's held-places count, farthest distance and bars.

    Working (area-held-places.json): NB7 1RR holds three places, the transport stop at 2,400 m,
    the school at 4,600 m (the farthest, 100) and the place of worship at 3,100 m
    (3100 x 100 / 4600 = 67.39, so 67); 2400 x 100 / 4600 = 52.17, so 52. A whole number of
    metres is an integer in the answer, never a float.
    """
    assert _answer("NB7 1RR")["heldPlaces"] == {
        "count": 3,
        "farthestMetres": 4600,
        "bars": [
            {"recordId": "NB7-1RR-AREA-AMENITY-1", "percent": 67},
            {"recordId": "NB7-1RR-AREA-SCHOOL-1", "percent": 100},
            {"recordId": "NB7-1RR-AREA-TRANSPORT-STOP-1", "percent": 52},
        ],
    }
    assert _answer("NB1 4XY")["heldPlaces"]["count"] == 14


def test_postcode_result_no_green_space_in_answer() -> None:
    """Green space is out of the product (DA-58): the answer has no green-space bar and no
    green-space topic, so a missing figure can never be shown as 0 or a clean result (rule 7)."""
    for postcode in ("NB1 4XY", "NB7 1RR"):
        answer = _answer(postcode)
        assert "greenSpaceBar" not in answer
        assert "green-space" not in [topic["key"] for topic in answer["topics"]]
