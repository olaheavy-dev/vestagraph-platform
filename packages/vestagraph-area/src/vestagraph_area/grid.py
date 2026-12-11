"""Straight-line distances and search limits on the British National Grid (AGENTS rule 2).

ONSPD, NaPTAN and GIAS publish grid references (easting and northing in whole metres), so a
distance is Pythagoras on the differences. There is no ``float`` anywhere: the square root is
``math.isqrt`` with an exact rounding check, and a search limit is decided by comparing the
squared distance with the squared limit as exact numbers, never from rounded metres.
"""

from dataclasses import dataclass
from fractions import Fraction
from math import isqrt


@dataclass(frozen=True, slots=True)
class GridPoint:
    """A British National Grid point: easting and northing in whole metres."""

    easting: int
    northing: int

    def __post_init__(self) -> None:
        for value in (self.easting, self.northing):
            if type(value) is not int:  # also refuses bool, a subclass of int
                # The type only: a coordinate is a location and never goes into a message.
                message = f"a grid point is in whole metres, not a {type(value).__name__}"
                raise TypeError(message)


def _squared_metres(a: GridPoint, b: GridPoint) -> int:
    east = b.easting - a.easting
    north = b.northing - a.northing
    return east * east + north * north


def straight_line_metres(a: GridPoint, b: GridPoint) -> int:
    """The distance from ``a`` to ``b`` to the nearest metre, halves away from zero.

    With ``n = isqrt(d²)``, the distance rounds up to ``n + 1`` when ``d² >= (n + ½)²``, that is
    when ``4d² >= (2n + 1)²``, all in whole numbers.
    """
    squared = _squared_metres(a, b)
    whole = isqrt(squared)
    if 4 * squared >= (2 * whole + 1) ** 2:
        return whole + 1
    return whole


def within(a: GridPoint, b: GridPoint, limit_metres: Fraction) -> bool:
    """Whether ``b`` is at or inside ``limit_metres`` of ``a``: d² <= limit², exactly."""
    if limit_metres < 0:
        message = f"a search limit cannot be negative: {limit_metres}"
        raise ValueError(message)
    return _squared_metres(a, b) <= limit_metres * limit_metres
