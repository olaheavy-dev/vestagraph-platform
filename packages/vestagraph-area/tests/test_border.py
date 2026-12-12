"""The border check (design "Border crossing"; AREA-32, AREA-35).

The search reaches into another nation when any live Welsh or Scottish postcode point is within
the place search limit of the postcode's point, decided with ``within()`` (d^2 <= limit^2,
exactly). Expected values are worked by hand.
"""

from fractions import Fraction

from vestagraph_area.border import crosses_border
from vestagraph_area.grid import GridPoint

ORIGIN = GridPoint(0, 0)
LIMIT = Fraction(5000)


def test_crosses_border_welsh_point_inside_limit_true() -> None:
    """A Welsh postcode point at (3000,4000) from (0,0), limit 5,000 m:
    d^2 = 9,000,000 + 16,000,000 = 25,000,000 = 5,000^2, so it is on the limit, inside."""
    assert crosses_border(ORIGIN, [GridPoint(3000, 4000)], LIMIT) is True


def test_crosses_border_welsh_point_just_outside_false() -> None:
    """A Welsh postcode point at (3000,4001): d^2 = 9,000,000 + 16,008,001 = 25,008,001,
    more than 25,000,000, so it is outside the limit and the search does not cross."""
    assert crosses_border(ORIGIN, [GridPoint(3000, 4001)], LIMIT) is False


def test_crosses_border_no_points_false() -> None:
    """No Welsh or Scottish postcode point in the box: nothing to cross."""
    assert crosses_border(ORIGIN, [], LIMIT) is False


def test_crosses_border_one_of_several_inside_true() -> None:
    """Points (3000,4001) (d^2 = 25,008,001, outside) and (0,4999) (d^2 = 24,990,001, inside):
    one point inside is enough."""
    points = [GridPoint(3000, 4001), GridPoint(0, 4999)]
    assert crosses_border(ORIGIN, points, LIMIT) is True
