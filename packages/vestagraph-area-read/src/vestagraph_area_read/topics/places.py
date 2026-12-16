"""What the place topics share (batch 6, 6C): stops (`transport_stop`) and schools (`school`);
the OpenStreetMap places (`amenity`, batch 7, 7C) follow the same rules, with parks measured to
their nearest edge (see that module).

Join: the postcode's point (ONSPD `OSEAST1M`, `OSNRTH1M`). SQL selects the candidates whose grid
point lies in a square of whole metres around it, as wide as the topic's search limit
(`vestagraph_area.priorities.PLACE_SEARCH_LIMITS`, 5,000 m for each, FE-12), so the edition's
`easting` index is used (each loader declares it; the design's "a box on easting and northing").
SQL only selects: it returns the published code, words and grid point, never a distance.
`vestagraph_area.nearest.nearest_places` then decides which are inside the limit (exactly, the
limit counts), works out each distance, orders them and keeps the nearest
`PLACES_PER_CATEGORY` (FE-19), plus, for stops, the nearest railway, tram or metro station inside
the limit when it is not among them (founder, 15 Dec 2026, amending FE-19). The query has no
LIMIT: it returns every place in the box, so that station is always among the candidates. Every
shown figure comes from the tested package (rule 2).

A place is found by its distance from the postcode, whatever its own nation (controller ruling,
batch 6): a Welsh school or a station whose NaPTAN block names no nation is a real nearby place.
England-first (rule 6) applies to the postcode, which the lookup has already decided.

Coverage: the found postcode is in England, inside each source's coverage, so the topic is
covered; covered with no place inside the limit is `no-record-in-source` ("No ... recorded in
this source"; the page adds the search distance, TOPIC-09), never "none nearby".
"""

from __future__ import annotations

import math
from collections.abc import Sequence
from fractions import Fraction
from typing import Any

from vestagraph_area.grid import GridPoint
from vestagraph_area.nearest import NearPlace, nearest_places
from vestagraph_area.records import InvalidAreaDataError

from vestagraph_area_read.topics import ENGLAND, Coverage, Place

# The record topics with a module that lists places (amenity: OpenStreetMap places, batch 7, 7C).
PLACE_TOPICS: tuple[str, ...] = ("transport-stop", "school", "amenity")


def box(place: Place, limit_metres: Fraction) -> dict[str, int]:
    """The square around the postcode's point that holds every place within the limit, in whole
    metres rounded outwards (the grid columns are integers, so the index is used)."""
    reach = math.ceil(limit_metres)
    return {
        "west": place.point.easting - reach,
        "east": place.point.easting + reach,
        "south": place.point.northing - reach,
        "north": place.point.northing + reach,
    }


def coverage(place: Place) -> Coverage:
    return "covered" if place.country == ENGLAND else "not-covered"


def nearest(
    place: Place,
    rows: Sequence[Sequence[Any]],
    limit_metres: Fraction,
    also_nearest_of: frozenset[str] = frozenset(),
) -> list[tuple[NearPlace, Sequence[Any]]]:
    """The nearest rows, each with its distance; every row starts with the publisher's code and
    ends with its easting and northing (whole metres). `also_nearest_of`: codes whose nearest is
    kept even beyond the count (`nearest_places`)."""
    by_code: dict[str, Sequence[Any]] = {}
    candidates: list[tuple[str, GridPoint]] = []
    for row in rows:
        code, east, north = row[0], row[-2], row[-1]
        if not isinstance(code, str) or not code:
            raise InvalidAreaDataError("a place has no code")
        if type(east) is not int or type(north) is not int:
            raise InvalidAreaDataError("a place's grid point is not whole metres")
        by_code[code] = row
        candidates.append((code, GridPoint(east, north)))
    try:
        found = nearest_places(
            place.point, candidates, limit_metres, also_nearest_of=also_nearest_of
        )
    except ValueError:
        # Only a repeated code reaches here (the loaders' unique index prevents it).
        raise InvalidAreaDataError("a place code is repeated") from None
    return [(near, by_code[near.identifier]) for near in found]


def name_of(value: object) -> str:
    """A place's published name; a place without one cannot be shown (rule 7)."""
    if not isinstance(value, str) or not value.strip():
        raise InvalidAreaDataError("a place has no name")
    return value.strip()
