"""Search distances for place gaps (#490, TOPIC-09; design "Calculations" item 3; DA-20).

A ``no-record-in-source`` record of a place topic gets the topic's search limit and its display
text from ``display_distance`` (FE-27 as amended: metres under 1,610 m, miles to one decimal from
there, 1 mile = 1,609.344 m exactly, halves away from zero). Expected values are worked by hand.
"""

import json
from fractions import Fraction

from area_support import fixtures_directory, make_record
from vestagraph_area.area_check import SearchDistance, search_distances
from vestagraph_area.priorities import PLACE_SEARCH_LIMITS

FIVE_KM = {"amenity": Fraction(5000)}


def test_search_distances_gap_uses_topic_limit_display_miles() -> None:
    """A supermarket gap (topic amenity, limit 5,000 m). Display: 5,000 / 10 = 500, so the
    nearest 10 m is 5,000, which is 1,610 or more, so miles: 5,000 / 1,609.344 = 3.1068...;
    x 10 = 31.068..., nearest whole = 31, so "3.1 miles"."""
    records = [make_record("amenity-gap", "no-record-in-source", topic="amenity")]

    assert search_distances(records, FIVE_KM) == [
        SearchDistance(record_id="amenity-gap", metres=Fraction(5000), display="3.1 miles")
    ]


def test_search_distances_short_limit_display_metres() -> None:
    """A topic with a 1,000 m limit: 1,000 / 10 = 100, nearest 10 m = 1,000, under 1,610,
    so it shows in metres with a thousands comma: "1,000 m"."""
    records = [make_record("stop-gap", "no-record-in-source", topic="transport-stop")]

    assert search_distances(records, {"transport-stop": Fraction(1000)}) == [
        SearchDistance(record_id="stop-gap", metres=Fraction(1000), display="1,000 m")
    ]


def test_search_distances_other_statuses_no_distance() -> None:
    """Only ``no-record-in-source`` reads "none found within <distance>". A recorded record has
    its own distance; ``source-failed`` and ``not-covered`` are "not known" or "not yet covered"
    and their labels carry no distance (DA-20), so none of the three gets one."""
    records = [
        make_record("a-recorded", "recorded", topic="amenity"),
        make_record("b-failed", "source-failed", topic="amenity"),
        make_record("c-not-covered", "not-covered", topic="amenity"),
    ]

    assert search_distances(records, FIVE_KM) == []


def test_search_distances_topic_without_limit_left_out() -> None:
    """A keyed topic (flood risk by postcode) has no search limit, so its gap gets no distance."""
    records = [make_record("flood-gap", "no-record-in-source", topic="flood-risk-postcode")]

    assert search_distances(records, FIVE_KM) == []


def test_search_distances_order_by_record_id() -> None:
    """Two gaps given as "z-gap" then "a-gap" come back sorted by record id: "a-gap", "z-gap"."""
    records = [
        make_record("z-gap", "no-record-in-source", topic="amenity"),
        make_record("a-gap", "no-record-in-source", topic="amenity"),
    ]

    assert [d.record_id for d in search_distances(records, FIVE_KM)] == ["a-gap", "z-gap"]


def test_search_distances_no_records_empty_list() -> None:
    """No records: nothing to give a distance to."""
    assert search_distances([], FIVE_KM) == []


def test_place_search_limits_each_topic_its_own_limit() -> None:
    """Stops, schools and everyday places search 5,000 m (FE-12's place search limit,
    ``SEARCH_LIMIT_METRES``); sold prices and planning search a 500 m radius (design, "New
    calculations", 2b: "the 500 m sold-price and planning radii, the 5 km place search")."""
    expected = {
        "transport-stop": Fraction(5000),
        "school": Fraction(5000),
        "amenity": Fraction(5000),
        "sold-price": Fraction(500),
        "planning": Fraction(500),
    }
    assert expected == PLACE_SEARCH_LIMITS


def test_place_search_limits_radius_topics_equal_the_wording_files_level_radius() -> None:
    """The 500 m radius is typed in the wording file (each record's level) and as the limit the
    gap's search distance quotes; they must be the same number, or a gap would say "within 500 m"
    for a record whose level says another radius."""
    wording = json.loads(
        (fixtures_directory() / "reference" / "area-record-wording.json").read_text("utf-8")
    )["topics"]
    for topic in ("sold-price", "planning"):
        assert Fraction(wording[topic]["level"]["radiusMetres"]) == PLACE_SEARCH_LIMITS[topic]
