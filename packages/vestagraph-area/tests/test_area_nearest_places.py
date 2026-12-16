"""The nearest places of one category (batch 6, 6C; FE-19 and the real-data design's "nearest 10
per category"; AGENTS rule 2).

Every expected value is worked by hand in the test's docstring from Pythagoras on the grid
differences, d = sqrt(dx^2 + dy^2), rounded to the nearest metre, halves away from zero (the grid
rule, decision 0034). Whether a place is inside the search limit is decided exactly (d^2 against
limit^2, FE-40: the limit itself counts), never from the rounded metres. The places are ordered by
their stored (rounded) metres, nearest first, and equal metres by identifier in plain text order,
so the same data always gives the same list (FE-95 orders equal stored distances by id too).
"""

from fractions import Fraction

import pytest
from vestagraph_area.edges import Outline
from vestagraph_area.grid import GridPoint
from vestagraph_area.nearest import PLACES_PER_CATEGORY, NearPlace, nearest_places

CENTRE = GridPoint(400_000, 300_000)
FIVE_KM = Fraction(5000)


def _at(east: int, north: int) -> GridPoint:
    return GridPoint(CENTRE.easting + east, CENTRE.northing + north)


def test_places_per_category_is_ten_fe19() -> None:
    """FE-19 (founder, 13 Nov 2026, "Up to 10 (Recommended)") and the real-data design ("nearest 10
    per category for the places a card shows")."""
    assert PLACES_PER_CATEGORY == 10


def test_nearest_places_within_limit_nearest_first() -> None:
    """A: 120 east, d = 120 m. B: 300 east, 400 north, d^2 = 90,000 + 160,000 = 250,000, d = 500 m.
    C: 50 north, d = 50 m. Nearest first: C 50, A 120, B 500."""
    found = nearest_places(
        CENTRE, [("A", _at(120, 0)), ("B", _at(300, 400)), ("C", _at(0, 50))], FIVE_KM
    )
    assert found == (NearPlace("C", 50), NearPlace("A", 120), NearPlace("B", 500))


def test_nearest_places_equal_distance_ordered_by_identifier() -> None:
    """B2 at 120 east and A1 at 120 north are both 120 m. Equal metres: A1 before B2 (plain text
    order), whichever order they were given in."""
    given = [("B2", _at(120, 0)), ("A1", _at(0, 120))]
    expected = (NearPlace("A1", 120), NearPlace("B2", 120))
    assert nearest_places(CENTRE, given, FIVE_KM) == expected
    assert nearest_places(CENTRE, list(reversed(given)), FIVE_KM) == expected


def test_nearest_places_equal_rounded_metres_ordered_by_identifier() -> None:
    """Z at 120 east: d = 120 m exactly. A at 119 east, 17 north: d^2 = 14,161 + 289 = 14,450;
    120^2 = 14,400 <= 14,450 < 120.5^2 = 14,520.25, so d = 120.2 m, stored as 120 m. Both store
    120 m, so they tie and A comes first, although its exact distance is a little longer: the
    order follows the stored metres the answer shows."""
    found = nearest_places(CENTRE, [("Z", _at(120, 0)), ("A", _at(119, 17))], FIVE_KM)
    assert found == (NearPlace("A", 120), NearPlace("Z", 120))


def test_nearest_places_exactly_at_limit_included() -> None:
    """3,000 east and 4,000 north: d^2 = 9,000,000 + 16,000,000 = 25,000,000 = 5,000^2, so the
    place is exactly 5,000 m away, at the limit, and the limit itself counts (FE-40)."""
    assert nearest_places(CENTRE, [("EDGE", _at(3000, 4000))], FIVE_KM) == (
        NearPlace("EDGE", 5000),
    )


def test_nearest_places_just_beyond_limit_left_out() -> None:
    """3,000 east and 4,001 north: d^2 = 9,000,000 + 16,008,001 = 25,008,001 > 25,000,000, so the
    place is beyond 5,000 m (d = 5,000.8 m) and is left out. 4,999 east: d = 4,999 m, kept."""
    found = nearest_places(CENTRE, [("OUT", _at(3000, 4001)), ("IN", _at(4999, 0))], FIVE_KM)
    assert found == (NearPlace("IN", 4999),)


def test_nearest_places_rounds_to_limit_but_beyond_left_out() -> None:
    """5,000 east and 1 north: d^2 = 25,000,000 + 1 = 25,000,001 > 5,000^2, so it is beyond the
    limit although d = 5,000.0001 m would be stored as 5,000 m. Inside is decided exactly."""
    assert nearest_places(CENTRE, [("JUST-OUT", _at(5000, 1))], FIVE_KM) == ()


def test_nearest_places_none_within_limit_empty() -> None:
    """6,000 east: d = 6,000 m > 5,000 m. Nothing within the limit gives no places (the caller
    says none recorded in this source, never zero)."""
    assert nearest_places(CENTRE, [("FAR", _at(6000, 0))], FIVE_KM) == ()
    assert nearest_places(CENTRE, [], FIVE_KM) == ()


def test_nearest_places_at_centre_zero_metres() -> None:
    """A place on the postcode's own point is 0 m away: a real distance, kept as 0 (D1)."""
    assert nearest_places(CENTRE, [("HERE", CENTRE)], FIVE_KM) == (NearPlace("HERE", 0),)


def test_nearest_places_keeps_ten_nearest() -> None:
    """Twelve places 100 m apart along the easting: P01 at 100 m up to P12 at 1,200 m. The ten
    nearest are P01 (100 m) to P10 (1,000 m); P11 and P12 are left out."""
    given = [(f"P{n:02d}", _at(100 * n, 0)) for n in range(12, 0, -1)]
    found = nearest_places(CENTRE, given, FIVE_KM)
    assert found == tuple(NearPlace(f"P{n:02d}", 100 * n) for n in range(1, 11))


def test_nearest_places_tie_at_cut_keeps_lower_identifier() -> None:
    """Nine places at 100 m to 900 m (P1 to P9 along the easting), then "K" and "J" both at
    1,000 m (one east, one north). Ten are kept: the nine, then J (J before K). K is left out."""
    given = [(f"P{n}", _at(100 * n, 0)) for n in range(1, 10)]
    given += [("K", _at(1000, 0)), ("J", _at(0, 1000))]
    found = nearest_places(CENTRE, given, FIVE_KM)
    assert len(found) == 10
    assert found[-1] == NearPlace("J", 1000)
    assert "K" not in {place.identifier for place in found}


def test_nearest_places_count_given_smaller() -> None:
    """With a count of 2: the two nearest of A (50 m), B (120 m) and C (500 m)."""
    given = [("A", _at(50, 0)), ("B", _at(120, 0)), ("C", _at(500, 0))]
    assert nearest_places(CENTRE, given, FIVE_KM, count=2) == (
        NearPlace("A", 50),
        NearPlace("B", 120),
    )


def test_nearest_places_repeated_identifier_refused() -> None:
    """One identifier is one place: two points under the same code are a broken input."""
    with pytest.raises(ValueError, match="more than once"):
        nearest_places(CENTRE, [("A", _at(1, 0)), ("A", _at(2, 0))], FIVE_KM)


def test_nearest_places_negative_count_refused() -> None:
    with pytest.raises(ValueError, match="count"):
        nearest_places(CENTRE, [], FIVE_KM, count=-1)


# Founder, 15 Dec 2026 (prompt window, "10 each, plus nearest station (Recommended)", amending
# FE-19): the nearest station is always kept when it is within the limit, even beyond the ten.

TEN_BUS_STOPS = [(f"B{n:02d}", _at(50 * n, 0)) for n in range(1, 11)]  # 50 m to 500 m


def test_nearest_places_station_beyond_ten_added_last() -> None:
    """Ten bus stops B01 to B10 at 50 m to 500 m, and rail station R at 600 north (600 m). The ten
    nearest are the bus stops; R is the nearest station, within 5,000 m, so it is added: 11
    places, R last at 600 m."""
    found = nearest_places(
        CENTRE, [*TEN_BUS_STOPS, ("R", _at(0, 600))], FIVE_KM, also_nearest_of=frozenset({"R"})
    )
    assert len(found) == 11
    assert found[:10] == tuple(NearPlace(f"B{n:02d}", 50 * n) for n in range(1, 11))
    assert found[10] == NearPlace("R", 600)


def test_nearest_places_station_already_in_ten_not_repeated() -> None:
    """Rail station R at 120 east (120 m) is among the ten nearest of R and B01 to B10 (the ten
    are B01, B02 (50, 100 m), R (120 m), B03 to B09 (150 to 450 m)); B10 (500 m) is left out and
    nothing is added: 10 places, R once."""
    found = nearest_places(
        CENTRE, [*TEN_BUS_STOPS, ("R", _at(120, 0))], FIVE_KM, also_nearest_of=frozenset({"R"})
    )
    assert len(found) == 10
    assert [p.identifier for p in found].count("R") == 1
    assert found[2] == NearPlace("R", 120)
    assert "B10" not in {p.identifier for p in found}


def test_nearest_places_no_station_within_limit_ten() -> None:
    """Rail station R at 6,000 east is beyond 5,000 m: not added, 10 places."""
    found = nearest_places(
        CENTRE, [*TEN_BUS_STOPS, ("R", _at(6000, 0))], FIVE_KM, also_nearest_of=frozenset({"R"})
    )
    assert found == tuple(NearPlace(f"B{n:02d}", 50 * n) for n in range(1, 11))


def test_nearest_places_only_nearest_station_added() -> None:
    """Two stations beyond the ten: S2 at 900 m and S1 at 700 m (both due north). Only the nearer,
    S1 at 700 m, is added: 11 places."""
    found = nearest_places(
        CENTRE,
        [*TEN_BUS_STOPS, ("S2", _at(0, 900)), ("S1", _at(0, 700))],
        FIVE_KM,
        also_nearest_of=frozenset({"S1", "S2"}),
    )
    assert len(found) == 11
    assert found[10] == NearPlace("S1", 700)


def test_nearest_places_station_at_cut_tie_added_after_tenth() -> None:
    """Station "Z" at 500 north (500 m) ties B10 (500 m); equal metres go by identifier, so B10
    is tenth and Z is left out of the ten, then added as the nearest station: 11, Z last."""
    found = nearest_places(
        CENTRE, [*TEN_BUS_STOPS, ("Z", _at(0, 500))], FIVE_KM, also_nearest_of=frozenset({"Z"})
    )
    assert found[9:] == (NearPlace("B10", 500), NearPlace("Z", 500))


def test_nearest_places_station_exactly_at_limit_added() -> None:
    """Station R at 3,000 east, 4,000 north: d^2 = 9,000,000 + 16,000,000 = 25,000,000 = 5,000^2,
    so d = 5,000 m, at the limit, and the limit counts (FE-40): added as the eleventh."""
    found = nearest_places(
        CENTRE, [*TEN_BUS_STOPS, ("R", _at(3000, 4000))], FIVE_KM, also_nearest_of=frozenset({"R"})
    )
    assert found[10:] == (NearPlace("R", 5000),)


def test_nearest_places_station_rounding_to_limit_but_outside_not_added() -> None:
    """Station R at 100 east, 4,999 north: d^2 = 10,000 + 24,990,001 = 25,000,001 > 25,000,000, so
    R is outside the limit although d (5,000.0001 m) rounds to 5,000: not added, 10 places."""
    found = nearest_places(
        CENTRE, [*TEN_BUS_STOPS, ("R", _at(100, 4999))], FIVE_KM, also_nearest_of=frozenset({"R"})
    )
    assert found == tuple(NearPlace(f"B{n:02d}", 50 * n) for n in range(1, 11))


def test_nearest_places_tied_stations_lower_identifier_added() -> None:
    """Stations S2 at 700 north and S1 at 700 east, both 700 m, beyond the ten: equal metres go by
    identifier, so S1 is the nearest station and only S1 is added."""
    found = nearest_places(
        CENTRE,
        [*TEN_BUS_STOPS, ("S2", _at(0, 700)), ("S1", _at(700, 0))],
        FIVE_KM,
        also_nearest_of=frozenset({"S1", "S2"}),
    )
    assert found[10:] == (NearPlace("S1", 700),)


# Outlines (batch 7, 7C; DA-51 "Nearest edge"): a park is measured to the nearest point of its
# outline (vestagraph_area.edges, worked by hand in tests/test_edges.py), 0 inside or on the edge.
# The limit check and the rounding are the same exact rules as for a point.


def _park(west: int, south: int, east: int, north: int) -> Outline:
    """A rectangular park, its corners given east and north of CENTRE."""
    ring = (
        _at(west, south),
        _at(east, south),
        _at(east, north),
        _at(west, north),
        _at(west, south),
    )
    return Outline(parts=((ring, ()),))


def test_nearest_places_outline_measured_to_nearest_edge() -> None:
    """Park P spans 100 to 300 east and -100 to 100 north: the nearest point of its outline is on
    its west edge, (100, 0), so d = 100 m (its middle, 200 m east, plays no part). Shop S at 150
    east: d = 150 m. Nearest first: P 100, S 150."""
    found = nearest_places(CENTRE, [("S", _at(150, 0)), ("P", _park(100, -100, 300, 100))], FIVE_KM)
    assert found == (NearPlace("P", 100), NearPlace("S", 150))


def test_nearest_places_outline_far_middle_near_edge_kept() -> None:
    """Park W spans 4,990 to 20,000 east and -5,000 to 5,000 north. Its middle is 12,495 m east,
    far beyond 5,000 m, but its west edge passes (4,990, 0): d = 4,990 m <= 5,000 m, so it is
    kept at 4,990 m."""
    found = nearest_places(CENTRE, [("W", _park(4990, -5000, 20000, 5000))], FIVE_KM)
    assert found == (NearPlace("W", 4990),)


def test_nearest_places_outline_centre_inside_zero() -> None:
    """The postcode's point (0, 0) is inside park Q (-50 to 50 both ways): d = 0 m, kept."""
    assert nearest_places(CENTRE, [("Q", _park(-50, -50, 50, 50))], FIVE_KM) == (NearPlace("Q", 0),)


def test_nearest_places_outline_limit_exact() -> None:
    """Park A spans 3,000 to 4,000 east and 4,000 to 5,000 north: its nearest point is the corner
    (3,000, 4,000), d^2 = 9,000,000 + 16,000,000 = 25,000,000 = 5,000^2, at the limit: kept at
    5,000 m (FE-40). Park B, the same moved 1 m north: corner (3,000, 4,001), d^2 = 9,000,000 +
    16,008,001 = 25,008,001 > 25,000,000: left out, although it rounds to 5,001 m."""
    found = nearest_places(
        CENTRE,
        [("A", _park(3000, 4000, 4000, 5000)), ("B", _park(3000, 4001, 4000, 5001))],
        FIVE_KM,
    )
    assert found == (NearPlace("A", 5000),)


def test_nearest_places_outline_rounds_to_nearest_metre() -> None:
    """Park H spans 1 to 10 east and 2 to 10 north: its nearest point is the corner (1, 2),
    d^2 = 1 + 4 = 5, d = 2.236 m, rounded to the nearest metre: 2 m (below 2.5 m, as
    4 * 5 = 20 < (2 * 2 + 1)^2 = 25). Point K at (2, 1): d^2 = 4 + 1 = 5, also 2 m. They tie,
    so H comes before K by identifier."""
    found = nearest_places(CENTRE, [("K", _at(2, 1)), ("H", _park(1, 2, 10, 10))], FIVE_KM)
    assert found == (NearPlace("H", 2), NearPlace("K", 2))


def test_nearest_places_outline_negative_limit_refused() -> None:
    with pytest.raises(ValueError, match="negative"):
        nearest_places(CENTRE, [("Q", _park(-50, -50, 50, 50))], Fraction(-1))
