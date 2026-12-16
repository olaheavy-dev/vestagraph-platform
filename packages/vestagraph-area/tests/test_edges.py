"""Hand-worked cases for the distance to a park's nearest edge (7G, DA-51; AGENTS rule 2).

Each expectation is worked by hand in its comment (Pythagoras, or the point-to-line formula
d = |cross| / |AB|), never taken from the code under test.
"""

from fractions import Fraction

import pytest
from vestagraph_area.edges import (
    Outline,
    edge_metres,
    edge_squared_metres,
    round_squared_metres,
    squared_within,
    within_edge,
)
from vestagraph_area.grid import GridPoint
from vestagraph_area.records import InvalidAreaDataError


def g(e: int, n: int) -> GridPoint:
    return GridPoint(e, n)


def square(x0: int, y0: int, x1: int, y1: int) -> tuple[GridPoint, ...]:
    return (g(x0, y0), g(x1, y0), g(x1, y1), g(x0, y1), g(x0, y0))


SQUARE = Outline(parts=((square(0, 0, 100, 100), ()),))


def test_edge_metres_point_inside_park_zero() -> None:
    # (50, 50) is inside the square 0..100, so the distance is 0.
    assert edge_metres(g(50, 50), SQUARE) == 0
    assert edge_squared_metres(g(50, 50), SQUARE) == 0


def test_edge_metres_point_on_edge_zero() -> None:
    # (100, 40) is on the right edge x = 100 (cross = 0), so 0. (8, 6) lies on the slanted edge
    # (0,0)-(40,30): 8 * 30 - 6 * 40 = 0 and 0 <= 8 <= 40, so 0 as well.
    assert edge_metres(g(100, 40), SQUARE) == 0
    triangle = Outline(parts=(((g(0, 0), g(40, 30), g(0, 30), g(0, 0)), ()),))
    assert edge_squared_metres(g(8, 6), triangle) == 0


def test_edge_metres_square_park_perpendicular() -> None:
    # (150, 50) to the edge x = 100: 150 - 100 = 50 m; squared 2,500.
    assert edge_squared_metres(g(150, 50), SQUARE) == 2500
    assert edge_metres(g(150, 50), SQUARE) == 50


def test_edge_metres_corner_is_nearest() -> None:
    # (130, 140) is beyond the corner (100, 100): 30 east, 40 north; 30^2 + 40^2 = 2,500; root 50.
    assert edge_squared_metres(g(130, 140), SQUARE) == 2500
    assert edge_metres(g(130, 140), SQUARE) == 50


def test_edge_metres_just_below_half_rounds_down() -> None:
    # Triangle (0,0), (20,21), (0,21). Edge A=(0,0), B=(20,21): |AB|^2 = 400 + 441 = 841 = 29^2.
    # P = (3, 1), outside (below the slanted edge): cross = 3 * 21 - 1 * 20 = 43, so
    # d = 43 / 29 = 1.4827... and d^2 = 1,849 / 841. Foot parameter t = (3*20 + 1*21) / 841
    # = 81 / 841, inside [0, 1]. The left edge is 3 m away, further. 1.4827 < 1.5, so 1 m.
    triangle = Outline(parts=(((g(0, 0), g(20, 21), g(0, 21), g(0, 0)), ()),))
    assert edge_squared_metres(g(3, 1), triangle) == Fraction(1849, 841)
    assert edge_metres(g(3, 1), triangle) == 1


def test_edge_metres_just_above_half_rounds_up() -> None:
    # Same triangle. P = (4, 2): cross = 4 * 21 - 2 * 20 = 44, so d = 44 / 29 = 1.5172... and
    # d^2 = 1,936 / 841; t = (4*20 + 2*21) / 841 = 122 / 841, inside [0, 1]. The left edge is
    # 4 m away. 1.5172 > 1.5, so 2 m.
    triangle = Outline(parts=(((g(0, 0), g(20, 21), g(0, 21), g(0, 0)), ()),))
    assert edge_squared_metres(g(4, 2), triangle) == Fraction(1936, 841)
    assert edge_metres(g(4, 2), triangle) == 2


def test_edge_metres_point_in_hole_measures_to_hole_edge() -> None:
    # Square 0..100 with a lake 40..60. (50, 50) is in the lake, so outside the park: the lake's
    # edge is 60 - 50 = 10 m away; the outer edge is 50 m away. Squared 100.
    lake = Outline(parts=((square(0, 0, 100, 100), (square(40, 40, 60, 60),)),))
    assert edge_squared_metres(g(50, 50), lake) == 100
    assert edge_metres(g(50, 50), lake) == 10


def test_edge_metres_two_parts_nearest_part_used() -> None:
    # Parts: square 0..100 and square 200..300. (180, 50): 80 m to x = 100, 20 m to x = 200.
    two = Outline(parts=((square(0, 0, 100, 100), ()), (square(200, 0, 300, 100), ())))
    assert edge_squared_metres(g(180, 50), two) == 400
    assert edge_metres(g(180, 50), two) == 20


def test_edge_metres_long_thin_park() -> None:
    # Rectangle 0..10000 east, 0..2 north. (5000, 1002) is 1002 - 2 = 1,000 m above the long
    # edge; its foot (5000, 2) is inside the edge. Squared 1,000,000.
    thin = Outline(parts=((square(0, 0, 10000, 2), ()),))
    assert edge_squared_metres(g(5000, 1002), thin) == 1_000_000
    assert edge_metres(g(5000, 1002), thin) == 1000


def test_within_edge_limit_exactly_counts() -> None:
    # (5100, 50) is 5100 - 100 = 5,000 m from x = 100: d^2 = 25,000,000 = 5,000^2, so it counts
    # (FE-40). One metre further, 5,001^2 > 5,000^2, does not. Inside is within any limit.
    limit = Fraction(5000)
    assert within_edge(g(5100, 50), SQUARE, limit)
    assert not within_edge(g(5101, 50), SQUARE, limit)
    assert within_edge(g(50, 50), SQUARE, Fraction(0))


def test_within_edge_negative_limit_raises() -> None:
    with pytest.raises(ValueError, match="negative"):
        within_edge(g(0, 0), SQUARE, Fraction(-1))


def test_outline_ring_not_closed_raises() -> None:
    with pytest.raises(InvalidAreaDataError, match="end where it starts"):
        Outline(parts=(((g(0, 0), g(10, 0), g(10, 10), g(0, 10)), ()),))


def test_outline_ring_too_short_raises() -> None:
    with pytest.raises(InvalidAreaDataError, match="at least 4"):
        Outline(parts=(((g(0, 0), g(10, 0), g(0, 0)), ()),))


def test_outline_without_parts_raises() -> None:
    with pytest.raises(InvalidAreaDataError, match="at least one part"):
        Outline(parts=())


def test_edge_metres_repeated_vertex_measured() -> None:
    # Ring (0,0),(10,0),(10,0),(10,10),(0,10),(0,0) repeats (10,0): one segment has no length.
    # (15, 0) is level with the bottom edge and 15 - 10 = 5 m east of its end (10, 0): 25.
    ring = (g(0, 0), g(10, 0), g(10, 0), g(10, 10), g(0, 10), g(0, 0))
    outline = Outline(parts=((ring, ()),))
    assert edge_squared_metres(g(15, 0), outline) == 25
    assert edge_metres(g(15, 0), outline) == 5


def test_edge_metres_equal_distance_two_edges() -> None:
    # Square 0..100, point (150, 150): the nearest place is the corner (100, 100), reached from
    # two edges alike: 50^2 + 50^2 = 5,000; root 70.71..., so 71 m (70.5^2 = 4,970.25 <= 5,000).
    assert edge_squared_metres(g(150, 150), SQUARE) == 5000
    assert edge_metres(g(150, 150), SQUARE) == 71


def test_edge_metres_near_tie_exact_step_picks_smaller() -> None:
    # P = (0, 0). Part A, square -1,000,100..-1,000,000 east, -10..10 north: its edge x = -1,000,000
    # is 1,000,000 m away (foot (-1,000,000, 0) is on the edge): squared 10^12. Part B, square
    # 1,000,000..1,000,100 east, 1..100 north: the foot on x = 1,000,000 would be at north 0,
    # off the edge, so the corner (1,000,000, 1) is nearest: 1,000,000^2 + 1^2 = 10^12 + 1.
    # The two distances differ by about 5e-7 m, inside the 0.001 m tolerance, so both are
    # candidates. This proves the exact minimum over all candidates is taken, not the first
    # one found: the answer is 10^12 in both orders of the parts.
    part_a = (square(-1_000_100, -10, -1_000_000, 10), ())
    part_b = (square(1_000_000, 1, 1_000_100, 100), ())
    assert edge_squared_metres(g(0, 0), Outline(parts=(part_a, part_b))) == 10**12
    assert edge_squared_metres(g(0, 0), Outline(parts=(part_b, part_a))) == 10**12
    assert edge_metres(g(0, 0), Outline(parts=(part_b, part_a))) == 1_000_000


def test_edge_metres_point_on_hole_edge_zero() -> None:
    # (60, 50) is on the lake's right edge x = 60 (lake 40..60, 40..60): on a ring, so 0.
    lake = Outline(parts=((square(0, 0, 100, 100), (square(40, 40, 60, 60),)),))
    assert edge_squared_metres(g(60, 50), lake) == 0


def test_edge_metres_island_in_lake_nearest_part_used() -> None:
    # Park 0..100 with a lake 40..60, and an island part 45..55 inside the lake.
    # (50, 50) is on the island, so 0. (57, 50) is in the water: the island edge x = 55 is
    # 57 - 55 = 2 m away, the lake's edge x = 60 is 3 m away, so 2 (squared 4).
    island = Outline(
        parts=(
            (square(0, 0, 100, 100), (square(40, 40, 60, 60),)),
            (square(45, 45, 55, 55), ()),
        )
    )
    assert edge_squared_metres(g(50, 50), island) == 0
    assert edge_squared_metres(g(57, 50), island) == 4
    assert edge_metres(g(57, 50), island) == 2


def test_outline_hole_not_closed_raises() -> None:
    open_hole = (g(40, 40), g(60, 40), g(60, 60), g(40, 60))
    with pytest.raises(InvalidAreaDataError, match="end where it starts"):
        Outline(parts=((square(0, 0, 100, 100), (open_hole,)),))


def test_outline_hole_too_short_raises() -> None:
    with pytest.raises(InvalidAreaDataError, match="at least 4"):
        Outline(parts=((square(0, 0, 100, 100), ((g(40, 40), g(60, 40), g(40, 40)),)),))


def test_round_squared_metres_halves_up() -> None:
    # 6.25 = 2.5^2 rounds up to 3 (4 * 6.25 = 25 >= (2 * 2 + 1)^2 = 25); 6 (2.449) gives 2;
    # 2,500 (50 exactly) gives 50; 0 gives 0.
    assert round_squared_metres(Fraction(25, 4)) == 3
    assert round_squared_metres(Fraction(6)) == 2
    assert round_squared_metres(Fraction(2500)) == 50
    assert round_squared_metres(Fraction(0)) == 0


def test_squared_within_limit_counts() -> None:
    # 25,000,000 = 5,000^2 is inside a 5,000 m limit (FE-40); 25,000,001 is not.
    assert squared_within(Fraction(25_000_000), Fraction(5000))
    assert not squared_within(Fraction(25_000_001), Fraction(5000))
    with pytest.raises(ValueError, match="negative"):
        squared_within(Fraction(0), Fraction(-1))
