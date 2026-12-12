"""Crime counts by category and the unlocated-crime note (design "Calculations" item 2; DA-42).

The fixed order is the order of the published categories in ``crimeValue.counts.category`` of
``area.schema.json`` (police.uk's crime categories, https://data.police.uk/api/
crime-categories, without its "all-crime" total). The counts and shares below are worked by hand.
"""

import json
from fractions import Fraction

import pytest
from area_support import fixtures_directory
from vestagraph_area.crime import (
    CRIME_CATEGORIES,
    CRIME_SEARCH_LIMIT_METRES,
    CategoryCount,
    CrimePoint,
    crime_counts,
    shows_unlocated_note,
    unlocated_share,
)
from vestagraph_area.grid import GridPoint
from vestagraph_area.records import InvalidAreaDataError

HERE = GridPoint(530_000, 180_000)


def _crime(category: str) -> CrimePoint:
    return CrimePoint(category=category, point=HERE)


def test_crime_counts_category_with_none_left_out() -> None:
    """Three crimes: burglary, burglary, drugs. Counting by hand: burglary 2, drugs 1. No other
    category had a crime, so none of the other 12 appears, not even with a count of 0 (rule 7 and
    the schema's "minimum": 1)."""
    crimes = [_crime("burglary"), _crime("drugs"), _crime("burglary")]

    assert crime_counts(crimes) == [
        CategoryCount(category="burglary", count=2),
        CategoryCount(category="drugs", count=1),
    ]


def test_crime_counts_order_fixed() -> None:
    """Given in the order violent-crime, other-crime, anti-social-behaviour, burglary (one each),
    the result follows the schema's order: anti-social-behaviour (1st), burglary (3rd),
    violent-crime (13th), other-crime (14th), whatever order the crimes arrive in."""
    crimes = [
        _crime("violent-crime"),
        _crime("other-crime"),
        _crime("anti-social-behaviour"),
        _crime("burglary"),
    ]

    assert [c.category for c in crime_counts(crimes)] == [
        "anti-social-behaviour",
        "burglary",
        "violent-crime",
        "other-crime",
    ]
    assert [c.count for c in crime_counts(crimes)] == [1, 1, 1, 1]


def test_crime_counts_empty_input_empty_list() -> None:
    """No crimes: the result is an empty list, never 14 zero counts. The caller then writes a
    ``no-record-in-source`` record, never a zero count (rule 7)."""
    assert crime_counts([]) == []


def test_crime_counts_unknown_category_raises_invalid_area_data_error() -> None:
    """A category outside the published list is refused as an area data error (as buses.py
    refuses bad data), never guessed into "other-crime"."""
    with pytest.raises(InvalidAreaDataError, match="not a published crime category"):
        crime_counts([_crime("all-crime")])


def test_crime_categories_match_schema_order() -> None:
    """The 14 categories, in the schema's order (area.schema.json, crimeValue)."""
    assert CRIME_CATEGORIES == (
        "anti-social-behaviour",
        "bicycle-theft",
        "burglary",
        "criminal-damage-arson",
        "drugs",
        "other-theft",
        "possession-of-weapons",
        "public-order",
        "robbery",
        "shoplifting",
        "theft-from-the-person",
        "vehicle-crime",
        "violent-crime",
        "other-crime",
    )


def test_unlocated_share_none_supplied_is_none() -> None:
    """0 located and 0 unlocated: the force supplied no crimes, so there is no share to work out.
    The answer is None (not known), never 0 (rule 7; DA-42)."""
    assert unlocated_share(0, 0) is None


def test_unlocated_share_none_unlocated_is_zero() -> None:
    """50 located and 0 unlocated: crimes were supplied and none lacked a location,
    so the share is 0 / 50 = 0, a real zero, and the note does not show."""
    share = unlocated_share(50, 0)
    assert share == Fraction(0)
    assert shows_unlocated_note(share) is False


def test_shows_unlocated_note_exactly_one_percent_true() -> None:
    """99 located and 1 unlocated: share = 1 / (99 + 1) = 1/100 = 1%, exactly the threshold
    (DA-42: "at 1% or more"), so the note shows."""
    share = unlocated_share(99, 1)
    assert share == Fraction(1, 100)
    assert shows_unlocated_note(share) is True


def test_shows_unlocated_note_just_under_false() -> None:
    """100 located and 1 unlocated: share = 1 / 101; 1/101 < 1/100 because 100 < 101
    (0.990...%), so the note does not show."""
    share = unlocated_share(100, 1)
    assert share == Fraction(1, 101)
    assert shows_unlocated_note(share) is False


def test_shows_unlocated_note_avon_scale_true() -> None:
    """At Avon and Somerset's scale (police.uk's changelog: about 2,000 a month without a
    location), for example 8,000 located and 2,000 unlocated: share = 2,000 / 10,000 = 1/5 = 20%,
    at least 1%, so the note shows."""
    share = unlocated_share(8000, 2000)
    assert share == Fraction(1, 5)
    assert shows_unlocated_note(share) is True


def test_shows_unlocated_note_not_known_false() -> None:
    """No share (None) gives no note: the topic's own "not known" state covers that case."""
    assert shows_unlocated_note(None) is False


def test_unlocated_share_negative_count_raises_value_error() -> None:
    """A count below zero is a data error, refused rather than turned into a share."""
    with pytest.raises(ValueError, match="negative"):
        unlocated_share(-1, 1)


def test_crime_search_limit_is_one_international_mile() -> None:
    """The crime search is 1 mile (design "Crime: forces missing a month"). The international
    mile is 1,609.344 m exactly, so the limit is the exact fraction 1609344/1000, never a float."""
    assert Fraction(1609344, 1000) == CRIME_SEARCH_LIMIT_METRES


def test_crime_search_limit_equals_the_wording_files_level_radius() -> None:
    """The crime record's level says radius 1609.344 m (area-record-wording.json); the limit the
    read path decides with must be the same number, or the label would say another radius."""
    wording = json.loads(
        (fixtures_directory() / "reference" / "area-record-wording.json").read_text("utf-8")
    )["topics"]
    assert Fraction(str(wording["crime"]["level"]["radiusMetres"])) == CRIME_SEARCH_LIMIT_METRES
