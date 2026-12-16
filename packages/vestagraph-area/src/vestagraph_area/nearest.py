"""The nearest places of one category to a postcode's point (batch 6, 6C; AGENTS rule 2).

Rule (worked cases: ``tests/test_area_nearest_places.py``):

- A place is a grid point or, for a park, an outline (batch 7, 7C; DA-51 "Nearest edge").
- A place is inside the search when its distance is at or under the limit, decided exactly
  (FE-40: the limit itself counts), never from rounded metres: ``grid.within`` for a point,
  ``edges.squared_within`` on ``edges.edge_squared_metres`` for an outline.
- Its distance is ``grid.straight_line_metres`` for a point and, for an outline, the same
  squared figure rounded by ``edges.round_squared_metres`` (to the nearest edge, 0 inside or on
  it): whole metres, halves away from zero.
- The places are ordered by that stored distance, nearest first; equal metres by identifier in
  plain text order (the publisher's own code: an ATCO code, a school URN or an OpenStreetMap
  reference such as ``way/123``), so the same data always gives the same list. FE-95 orders
  equal stored distances by id in the same way.
- At most ``PLACES_PER_CATEGORY`` are kept: FE-19 ("at most 10 places ... up to 5 km") and the
  real-data design ("nearest 10 per category for the places a card shows";
  ``docs/superpowers/specs/2026-12-08-area-check-real-data-design.md``). FE-19 is provisional
  (revisit with real data).
- Plus the nearest station (founder, 15 Dec 2026, prompt window: "10 each, plus nearest station
  (Recommended)", amending FE-19): when ``also_nearest_of`` names candidates (the caller's
  railway, tram and metro stations), the nearest of them inside the limit is kept even when it
  is not among the ``count`` nearest, so the list can hold ``count + 1``. It is never repeated,
  and the list stays in the order above (it comes last: it is no nearer than the others).

There is no ``float`` anywhere; the caller's database query only selects candidates in a box.
"""

from collections.abc import Sequence
from dataclasses import dataclass
from fractions import Fraction
from typing import Final

from vestagraph_area.edges import (
    Outline,
    edge_squared_metres,
    round_squared_metres,
    squared_within,
)
from vestagraph_area.grid import GridPoint, straight_line_metres, within

PLACES_PER_CATEGORY: Final = 10


@dataclass(frozen=True, slots=True)
class NearPlace:
    """One kept place: the publisher's identifier and its stored distance in whole metres."""

    identifier: str
    metres: int


def nearest_places(
    centre: GridPoint,
    candidates: Sequence[tuple[str, GridPoint | Outline]],
    limit_metres: Fraction,
    count: int = PLACES_PER_CATEGORY,
    also_nearest_of: frozenset[str] = frozenset(),
) -> tuple[NearPlace, ...]:
    """The nearest ``count`` candidates within ``limit_metres`` of ``centre``, nearest first,
    plus the nearest of ``also_nearest_of`` within the limit when it is not already kept."""
    if limit_metres < 0:
        message = f"a search limit cannot be negative: {limit_metres}"
        raise ValueError(message)
    if count < 0:
        message = f"a count of places cannot be negative: {count}"
        raise ValueError(message)
    seen: set[str] = set()
    inside: list[NearPlace] = []
    for identifier, shape in candidates:
        if identifier in seen:
            # The identifier is a publisher's code, not a location, so it may be named.
            message = f"place {identifier} is given more than once"
            raise ValueError(message)
        seen.add(identifier)
        if isinstance(shape, Outline):
            squared = edge_squared_metres(centre, shape)  # worked out once per park
            if squared_within(squared, limit_metres):
                inside.append(NearPlace(identifier, round_squared_metres(squared)))
        elif within(centre, shape, limit_metres):
            inside.append(NearPlace(identifier, straight_line_metres(centre, shape)))
    inside.sort(key=lambda place: (place.metres, place.identifier))
    kept = inside[:count]
    station = next((p for p in inside if p.identifier in also_nearest_of), None)
    if station is not None and station not in kept:
        kept.append(station)
    return tuple(kept)
