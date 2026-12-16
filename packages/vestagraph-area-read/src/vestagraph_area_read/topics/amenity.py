"""The nearest OpenStreetMap places: shops, health places, parks and more (`amenity`, batch 7, 7C;
issue #133).

Reads `area.openstreetmap_england_current` (the 7L loader: one row per place, with the display
name the extraction job chose, the place's grid point, its bounding box, and for a park its
outline as a `MULTIPOLYGON` in whole British National Grid metres). How the places are chosen and
measured follows `places`, with two differences:

- **Parks are measured to their nearest edge** (DA-51, founder, 15 Dec 2026: "Nearest edge
  (Recommended)"): 0 when the postcode's point is inside the park or on its edge. Such a
  distance carries the wording's `edgeDistanceMethod`. A park the job has as a single point (a
  `leisure=park` node, no outline: `outline_bng_wkt` NULL) is measured to that point in a
  straight line, like any other place, with the usual `distanceMethod`. SQL selects
  every park whose bounding box meets the search square, so a large park whose middle is far
  away but whose edge is near is still a candidate. `vestagraph_area.nearest.nearest_places`
  measures it with `vestagraph_area.edges` (exact figures from integer metres, rule 2).
- **One category per subtype.** The records are told apart by subtype (`pilot-topics.json`):
  the topic is read once, then `by_subtype` splits it into one row set per subtype in `SUBTYPES`,
  and each keeps its own nearest `PLACES_PER_CATEGORY` inside `PLACE_SEARCH_LIMITS["amenity"]`
  (5,000 m). A subtype with no place inside the limit is `no-record-in-source`, never "none
  nearby" (rule 7). A real postcode gets no `childcare` row at all (DA-51, founder: "Leave it
  out"): OpenStreetMap childcare is not extracted.

SQL only selects: it returns the OpenStreetMap reference, subtype, display name, outline text and
grid point, never a distance. A park's outline text is read by `outline_of`, a small strict reader
of the loader's own form (`MULTIPOLYGON` of whole, non-negative metres, as PostGIS's `ST_AsText`
writes it); anything else is broken data and that subtype reads `source-failed` (rule 7).

Names: the job already chose `name`, else `brand`, else `operator`, else `official_name`, else
the plain label "<Subtype> (no name recorded)" (DA-51), so a place is never refused for lacking an
OpenStreetMap `name`. The loader refuses an empty display name; an empty one here is broken data.

A place's own nation is ignored (the loader stores `unknown` on every row): places are found by
distance; England-first (rule 6) applies to the postcode. Places of worship carry their name and
position only: no `religion` or `denomination` is read or returned.
"""

from __future__ import annotations

import re
from collections.abc import Sequence
from typing import Any

from vestagraph_area.edges import Outline
from vestagraph_area.grid import GridPoint
from vestagraph_area.nearest import nearest_places
from vestagraph_area.priorities import PLACE_SEARCH_LIMITS
from vestagraph_area.records import InvalidAreaDataError

from vestagraph_area_read.topics import (
    Connection,
    Coverage,
    Edition,
    Entry,
    Place,
    TopicContext,
    TopicRows,
    places,
    read_with,
)

RECORD_TOPIC = "amenity"
SOURCE_ID = "openstreetmap-england"
JOIN = "OSEAST1M and OSNRTH1M (the postcode's point)"

LIMIT_METRES = PLACE_SEARCH_LIMITS[RECORD_TOPIC]

PARK = "park"
# The amenity subtypes a real postcode shows, in `pilot-topics.json`'s order (the counted topics'
# `recordSubtypes`), without `childcare` (DA-51). A test checks it against the registry.
SUBTYPES: tuple[str, ...] = (
    "supermarket",
    "shop",
    PARK,
    "pharmacy",
    "gp-surgery",
    "hospital",
    "clinic",
    "dentist",
    "police-station",
    "place-of-worship",
)

# Two selections in one statement: places that are points (the box on `easting` and `northing`,
# as stops and schools) and parks whose bounding box meets the square (the loader's
# `min_easting` .. `max_northing` columns). The subtype tests keep the two apart, so a park is
# never selected twice.
_PLACES = (
    "SELECT osm_ref, subtype, name, outline_bng_wkt, easting, northing "
    "FROM area.openstreetmap_england_current "
    "WHERE subtype <> 'park' "
    "AND easting BETWEEN %(west)s AND %(east)s AND northing BETWEEN %(south)s AND %(north)s "
    "UNION ALL "
    "SELECT osm_ref, subtype, name, outline_bng_wkt, easting, northing "
    "FROM area.openstreetmap_england_current "
    "WHERE subtype = 'park' "
    "AND min_easting <= %(east)s AND max_easting >= %(west)s "
    "AND min_northing <= %(north)s AND max_northing >= %(south)s"
)

# The loader's outline text: MULTIPOLYGON(((e n,e n,...),(hole)),((...))) in whole metres.
_PAIR = r"[0-9]+\s+[0-9]+"
_RING = rf"\(\s*{_PAIR}(?:\s*,\s*{_PAIR})*\s*\)"
_POLYGON = rf"\(\s*{_RING}(?:\s*,\s*{_RING})*\s*\)"
_MULTIPOLYGON = re.compile(rf"MULTIPOLYGON\s*\(\s*{_POLYGON}(?:\s*,\s*{_POLYGON})*\s*\)")
_POLYGON_PART = re.compile(_POLYGON)
_RING_PART = re.compile(_RING)
_PAIR_PART = re.compile(r"([0-9]+)\s+([0-9]+)")


def outline_of(text: object) -> Outline:
    """A park's outline from the loader's `MULTIPOLYGON` text. Each polygon's first ring is its
    outer edge and any others are holes. Any other text (another geometry, a decimal, a
    negative number, an empty geometry) is refused, never guessed."""
    if not isinstance(text, str) or _MULTIPOLYGON.fullmatch(text.strip()) is None:
        raise InvalidAreaDataError("a park's outline is not a MULTIPOLYGON of whole metres")
    parts = []
    for polygon in _POLYGON_PART.finditer(text):
        rings = [
            tuple(GridPoint(int(east), int(north)) for east, north in _PAIR_PART.findall(ring))
            for ring in _RING_PART.findall(polygon.group())
        ]
        parts.append((rings[0], tuple(rings[1:])))
    return Outline(parts=tuple(parts))


def by_subtype(read: TopicRows) -> list[TopicRows]:
    """One row set per subtype in `SUBTYPES`, each with the same status; a covered read's rows
    go to their own subtype. A row of a subtype not listed is broken data: every subtype then
    reads `source-failed` (rule 7), as the whole read would."""
    status, rows = read.status, read.rows
    if status == "covered" and any(row[1] not in SUBTYPES for row in rows):
        status, rows = "source-failed", ()
    return [
        TopicRows(
            read.topic,
            read.source_id,
            status,
            tuple(row for row in rows if row[1] == subtype),
            subtype=subtype,
        )
        for subtype in SUBTYPES
    ]


def coverage(conn: Connection, place: Place, context: TopicContext) -> Coverage:
    return places.coverage(place)


def fetch(conn: Connection, place: Place, context: TopicContext) -> list[Any]:
    return list(conn.execute(_PLACES, places.box(place, LIMIT_METRES)).fetchall())


def read(conn: Connection, place: Place, context: TopicContext) -> tuple[Coverage, list[Any]]:
    return read_with(coverage, fetch, conn, place, context)


def area_name(place: Place, rows: Sequence[Any]) -> str | None:
    return None  # measured from the postcode's point: the level names no area


def _shape(subtype: object, outline: object, east: object, north: object) -> GridPoint | Outline:
    """A park's outline when it has one; otherwise the place's point. An outline text that is
    not the loader's form fails (a NULL outline on a park is a park mapped as a point)."""
    if subtype == PARK and outline is not None:
        return outline_of(outline)
    if type(east) is not int or type(north) is not int:
        raise InvalidAreaDataError("a place's grid point is not whole metres")
    return GridPoint(east, north)


def entries(rows: Sequence[Any], place: Place, edition: Edition) -> list[Entry]:
    """The nearest places of the rows given (one subtype's, after `by_subtype`), nearest first;
    equal metres by OpenStreetMap reference in plain text order (`nearest_places`)."""
    by_ref: dict[str, Sequence[Any]] = {}
    edged: set[str] = set()
    candidates: list[tuple[str, GridPoint | Outline]] = []
    for row in rows:
        ref, subtype, _, outline, east, north = row
        if not isinstance(ref, str) or not ref:
            raise InvalidAreaDataError("a place has no reference")
        if ref in by_ref:
            raise InvalidAreaDataError("a place reference is repeated")
        by_ref[ref] = row
        shape = _shape(subtype, outline, east, north)
        if isinstance(shape, Outline):
            edged.add(ref)
        candidates.append((ref, shape))
    found = []
    for near in nearest_places(place.point, candidates, LIMIT_METRES):
        name = places.name_of(by_ref[near.identifier][2])
        found.append(
            Entry(
                value={"name": name, "distanceMetres": near.metres},
                source_record_id=near.identifier,
                label=name,
                method_words="edgeDistanceMethod" if near.identifier in edged else "distanceMethod",
            )
        )
    return found
