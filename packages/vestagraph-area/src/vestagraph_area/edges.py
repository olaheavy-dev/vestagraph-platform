"""Distance from a postcode's point to the nearest edge of a park (batch 7, 7G; DA-51; rule 2).

A park is an outline: one or more parts, each an outer ring and any holes (a lake in a park),
in whole British National Grid metres. The rule (worked cases: ``tests/test_edges.py``):

- A point inside a part, or exactly on any of its rings, is at distance 0. A point in a hole is
  outside the part, so it is measured to the nearest edge, which may be the hole's edge.
- Otherwise the distance is to the nearest segment of any ring of any part.

Shapely works in floating point, so it only *chooses*: ``covers`` decides inside, and its
distances find the candidate segments. The figure itself is exact. The squared distance from an
integer point to a segment with integer ends is a rational number: with ``t = (P-A).(B-A) /
|B-A|^2``, it is the end point's integer squared distance when ``t`` is outside [0, 1], else
``cross^2 / |B-A|^2``. It is worked out with ``Fraction`` for every segment whose Shapely
distance is within ``CANDIDATE_TOLERANCE_METRES`` of the smallest Shapely distance, and the
smallest exact value wins. The tolerance is 0.001 m: floating point error on grid coordinates
(up to about 700,000 m) is around 1e-10 m, so it is far above any error and far below the
smallest gap that matters, and a wrong pick between near-ties is repaired by the exact minimum.
Rounding to whole metres and the limit check follow ``grid`` exactly (half rounds up, decided
from the exact fraction; the limit itself counts, FE-40).

An outline is expected to be valid (rings that do not cross); the extract step checks that.
"""

from collections.abc import Sequence
from dataclasses import dataclass
from fractions import Fraction
from itertools import pairwise
from math import isqrt
from typing import Final

import shapely
from shapely import Point, Polygon

from vestagraph_area.grid import GridPoint
from vestagraph_area.records import InvalidAreaDataError

CANDIDATE_TOLERANCE_METRES: Final = 0.001

Ring = tuple[GridPoint, ...]
Part = tuple[Ring, tuple[Ring, ...]]


@dataclass(frozen=True, slots=True)
class Outline:
    """A park's outline: parts, each an exterior ring and its holes (closed, 4 or more points)."""

    parts: tuple[Part, ...]

    def __post_init__(self) -> None:
        if not self.parts:
            message = "an outline needs at least one part"
            raise InvalidAreaDataError(message)
        for exterior, holes in self.parts:
            for ring in (exterior, *holes):
                if len(ring) < 4:
                    message = f"a ring needs at least 4 points, not {len(ring)}"
                    raise InvalidAreaDataError(message)
                if ring[0] != ring[-1]:
                    message = "a ring must end where it starts"
                    raise InvalidAreaDataError(message)


def _coords(ring: Ring) -> list[tuple[int, int]]:
    return [(p.easting, p.northing) for p in ring]


def _segments(outline: Outline) -> list[tuple[GridPoint, GridPoint]]:
    found: list[tuple[GridPoint, GridPoint]] = []
    for exterior, holes in outline.parts:
        for ring in (exterior, *holes):
            found.extend(pairwise(ring))
    return found


def _segment_squared(point: GridPoint, a: GridPoint, b: GridPoint) -> Fraction:
    """Exact squared distance from ``point`` to the segment ``a``-``b``."""
    abx, aby = b.easting - a.easting, b.northing - a.northing
    apx, apy = point.easting - a.easting, point.northing - a.northing
    length_squared = abx * abx + aby * aby
    dot = apx * abx + apy * aby
    if length_squared == 0 or dot <= 0:  # a single point, or the foot is before ``a``
        return Fraction(apx * apx + apy * apy)
    if dot >= length_squared:  # the foot is past ``b``
        bpx, bpy = point.easting - b.easting, point.northing - b.northing
        return Fraction(bpx * bpx + bpy * bpy)
    cross = apx * aby - apy * abx
    return Fraction(cross * cross, length_squared)


def round_squared_metres(squared: Fraction) -> int:
    """Whole metres, halves up, as ``grid.straight_line_metres``: with ``n`` the whole part of
    the root, round up when ``4 d^2 >= (2n + 1)^2``, compared as exact numbers."""
    whole = isqrt(squared.numerator // squared.denominator)
    if 4 * squared >= (2 * whole + 1) ** 2:
        return whole + 1
    return whole


def edge_squared_metres(point: GridPoint, outline: Outline) -> Fraction:
    """The exact squared distance in metres from ``point`` to the outline: 0 when it is inside
    a part or on an edge."""
    target = Point(point.easting, point.northing)
    for exterior, holes in outline.parts:
        if Polygon(_coords(exterior), [_coords(h) for h in holes]).covers(target):
            return Fraction(0)
    segments = _segments(outline)
    # One array call for the whole outline (about 15 times faster than one call per segment).
    # A segment of no length becomes a two-point line of one place, whose distance is the point's.
    lines = shapely.linestrings(
        [[(a.easting, a.northing), (b.easting, b.northing)] for a, b in segments]
    )
    distances = [float(d) for d in shapely.distance(lines, target)]
    nearest = min(distances)
    chosen = [
        pair
        for pair, d in zip(segments, distances, strict=True)
        if d <= nearest + CANDIDATE_TOLERANCE_METRES
    ]
    return min(_segment_squared(point, a, b) for a, b in chosen)


def edge_metres(point: GridPoint, outline: Outline) -> int:
    """The distance to the nearest edge to the nearest metre, halves up (as ``grid``)."""
    return round_squared_metres(edge_squared_metres(point, outline))


def within_edge(point: GridPoint, outline: Outline, limit_metres: Fraction) -> bool:
    """Whether the outline is at or inside ``limit_metres`` of ``point``: d^2 <= limit^2."""
    return squared_within(edge_squared_metres(point, outline), limit_metres)


def squared_within(squared: Fraction, limit_metres: Fraction) -> bool:
    """Whether an exact squared distance is at or inside ``limit_metres``: d^2 <= limit^2 (the
    limit itself counts, FE-40). For a caller that already holds the squared figure."""
    if limit_metres < 0:
        message = f"a search limit cannot be negative: {limit_metres}"
        raise ValueError(message)
    return squared <= limit_metres * limit_metres


__all__: Sequence[str] = [
    "CANDIDATE_TOLERANCE_METRES",
    "Outline",
    "edge_metres",
    "edge_squared_metres",
    "round_squared_metres",
    "squared_within",
    "within_edge",
]
