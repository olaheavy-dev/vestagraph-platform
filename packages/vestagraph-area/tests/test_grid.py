"""Grid distance and search limits (design "Calculations" items 1, 2a and 2b; AGENTS rule 2).

Every expected value here is worked by hand in the test's docstring, never taken from the code.
The distance between two British National Grid points is Pythagoras on the easting and northing
differences, d = sqrt(dx^2 + dy^2), rounded to the nearest metre with halves away from zero
(decision 0034). With whole-metre points the square is a whole number, so the square root is
either whole or irrational and is never exactly n + 0.5; the rounding is checked in whole numbers
by comparing d^2 with (n + 0.5)^2 = n^2 + n + 0.25.
"""

from fractions import Fraction

import pytest
from vestagraph_area.grid import GridPoint, straight_line_metres, within

ORIGIN = GridPoint(easting=0, northing=0)
ONE_MILE_METRES = Fraction("1609.344")


def test_straight_line_metres_along_easting_exact() -> None:
    """(0,0) to (120,0): dx = 120, dy = 0, d^2 = 14,400 = 120^2, so d = 120 m exactly."""
    assert straight_line_metres(ORIGIN, GridPoint(120, 0)) == 120


def test_straight_line_metres_three_four_five() -> None:
    """(0,0) to (3,4): d^2 = 9 + 16 = 25 = 5^2, so d = 5 m exactly."""
    assert straight_line_metres(ORIGIN, GridPoint(3, 4)) == 5


def test_straight_line_metres_root_two_rounds_down() -> None:
    """(0,0) to (1,1): d^2 = 1 + 1 = 2, d = 1.414...; 1.5^2 = 2.25 > 2, so it rounds to 1."""
    assert straight_line_metres(ORIGIN, GridPoint(1, 1)) == 1


def test_straight_line_metres_root_five_rounds_down() -> None:
    """(0,0) to (1,2): d^2 = 1 + 4 = 5, d = 2.236...; 2.5^2 = 6.25 > 5, so it rounds to 2."""
    assert straight_line_metres(ORIGIN, GridPoint(1, 2)) == 2


def test_straight_line_metres_irrational_nearest_metre() -> None:
    """(0,0) to (2,2): d^2 = 4 + 4 = 8, d = 2.828...; isqrt(8) = 2 and 2^2 + 2 + 0.25 = 6.25 <= 8,
    so it rounds up to 3.

    (0,0) to (1,3): d^2 = 1 + 9 = 10, d = 3.162...; isqrt(10) = 3 and 3^2 + 3 + 0.25 = 12.25 > 10,
    so it rounds down to 3.
    """
    assert straight_line_metres(ORIGIN, GridPoint(2, 2)) == 3
    assert straight_line_metres(ORIGIN, GridPoint(1, 3)) == 3


def test_straight_line_metres_just_under_half_rounds_down() -> None:
    """Decision 0034's "just below half": (0,0) to (4,2): d^2 = 16 + 4 = 20, d = 4.472...;
    4.5^2 = 20.25 > 20, so d is just under 4.5 and rounds down to 4."""
    assert straight_line_metres(ORIGIN, GridPoint(4, 2)) == 4


def test_straight_line_metres_just_over_half_rounds_up() -> None:
    """Decision 0034's "just above half": (0,0) to (2,3): d^2 = 4 + 9 = 13, d = 3.605...;
    3.5^2 = 12.25 < 13, so d is just over 3.5 and rounds up to 4."""
    assert straight_line_metres(ORIGIN, GridPoint(2, 3)) == 4


def test_straight_line_metres_direction_does_not_matter() -> None:
    """(3,4) to (0,0): dx = -3, dy = -4, d^2 = 9 + 16 = 25, so d = 5, as in the other direction.
    A distance is never negative, so decision 0034's negative cases do not arise."""
    assert straight_line_metres(GridPoint(3, 4), ORIGIN) == 5


def test_straight_line_metres_real_grid_references_difference_only() -> None:
    """Real eastings and northings are six figures; only the difference counts:
    (530,000, 180,000) to (530,300, 180,400): dx = 300, dy = 400,
    d^2 = 90,000 + 160,000 = 250,000 = 500^2, so d = 500 m."""
    a = GridPoint(530_000, 180_000)
    b = GridPoint(530_300, 180_400)
    assert straight_line_metres(a, b) == 500


def test_straight_line_metres_same_point_zero() -> None:
    """(530,000, 180,000) to itself: d^2 = 0, so d = 0 m."""
    a = GridPoint(530_000, 180_000)
    assert straight_line_metres(a, a) == 0


def test_within_rounds_to_limit_but_outside_false() -> None:
    """(0,0) to (1138,1138) against 1 mile (1,609.344 m, exact by definition):
    d^2 = 1138^2 x 2 = 1,295,044 x 2 = 2,590,088; limit^2 = 1,609.344^2 = 2,589,988.110336.
    2,590,088 > 2,589,988.110336, so the point is outside, although d = 1,609.375... rounds to
    1,609 m (1,609.5^2 = 2,590,490.25 > 2,590,088), which a rounded comparison would count."""
    point = GridPoint(1138, 1138)
    assert straight_line_metres(ORIGIN, point) == 1609
    assert within(ORIGIN, point, ONE_MILE_METRES) is False


def test_within_just_inside_true() -> None:
    """(0,0) to (1137,1138) against 1 mile: d^2 = 1,292,769 + 1,295,044 = 2,587,813;
    2,587,813 < 2,589,988.110336, so the point is inside."""
    assert within(ORIGIN, GridPoint(1137, 1138), ONE_MILE_METRES) is True


def test_within_exactly_on_limit_true() -> None:
    """(0,0) to (300,400) with limit 500: d^2 = 90,000 + 160,000 = 250,000 = 500^2, so the point
    is exactly on the limit and counts as inside ("within" includes the limit)."""
    assert within(ORIGIN, GridPoint(300, 400), Fraction(500)) is True


def test_within_one_metre_past_limit_false() -> None:
    """(0,0) to (300,401) with limit 500: d^2 = 90,000 + 160,801 = 250,801 > 250,000, outside."""
    assert within(ORIGIN, GridPoint(300, 401), Fraction(500)) is False


def test_within_negative_limit_raises_value_error() -> None:
    """A search limit below zero has no meaning; it is refused, not treated as "nothing found"."""
    with pytest.raises(ValueError, match="negative"):
        within(ORIGIN, ORIGIN, Fraction(-1))


def test_grid_point_non_whole_metres_raises_type_error() -> None:
    """Grid points are whole metres; a non-whole value is refused rather than rounded."""
    with pytest.raises(TypeError, match="whole metres"):
        GridPoint(Fraction(1, 2), 0)  # type: ignore[arg-type]


def test_grid_point_error_message_names_the_type_not_the_value() -> None:
    """A coordinate is a location; the message says what kind of value was wrong, never the
    number (no digit may appear in it)."""
    with pytest.raises(TypeError) as raised:
        GridPoint(Fraction(123456, 7), 654321)  # type: ignore[arg-type]
    assert not any(character.isdigit() for character in str(raised.value))
    assert "Fraction" in str(raised.value)
