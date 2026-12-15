"""The nearest public transport stops: NaPTAN (`transport-stop`, batch 6, 6C).

Reads `area.naptan_stops_current` (the 6A loader: active bus, coach, rail, tram, metro and ferry
stops, a station once). How the stops are chosen and measured is in `places`.

The stop's kind comes from NaPTAN's `StopType` and, for an on-street stop (`BCT`), its
`BusStopType` (NaPTAN schema 2.5.1, `StopTypeEnumeration` and `BusStopTypeEnumeration`, as the
loader's docstring cites them):

- `BCT` marked (`MKD`) or custom (`CUS`): `bus-stop`;
- `BCT` hail and ride (`HAR`): `hail-and-ride`, a stretch of road, shown as "Hail-and-ride
  section", never "Bus stop" (founder, 15 Dec 2026, "Show, labelled clearly (Recommended)");
- `BCT` flexible zone (`FLX`): `flexible-zone`, "Flexible bus zone" (the same answer);
- `BCT` with no `BusStopType`: `street-stop`, the schema's own words "on street bus, coach, tram
  stop", never narrowed to a bus stop (rule 1);
- `RLY` (rail access area): `rail-station`; `MET` (tram, metro and underground access area):
  `tram-metro-stop`; `FER` (ferry or dock berth area): `ferry-terminal`; `BCS`, `BCQ`, `BCE`
  and `BST` (the loader keeps one row per bus or coach station): `bus-station`.

Any other type or bus stop type is not guessed: the topic reads `source-failed` (rule 7). The
words for each kind are in the wording file (`kindLabels`).

Besides the 10 nearest stops, the nearest station (`RLY` railway, `MET` tram, metro and
underground) inside the limit is always kept (founder, 15 Dec 2026, prompt window: "10 each,
plus nearest station (Recommended)", amending FE-19), so the category can hold 11.
"""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any

from vestagraph_area.priorities import PLACE_SEARCH_LIMITS
from vestagraph_area.records import InvalidAreaDataError

from vestagraph_area_read.topics import (
    Connection,
    Coverage,
    Edition,
    Entry,
    Place,
    TopicContext,
    places,
    read_with,
)

RECORD_TOPIC = "transport-stop"
SOURCE_ID = "naptan-stops"
JOIN = "OSEAST1M and OSNRTH1M (the postcode's point)"

LIMIT_METRES = PLACE_SEARCH_LIMITS[RECORD_TOPIC]

_STOPS = (
    "SELECT atco_code, common_name, stop_type, bus_stop_type, easting, northing "
    "FROM area.naptan_stops_current "
    "WHERE easting BETWEEN %(west)s AND %(east)s AND northing BETWEEN %(south)s AND %(north)s"
)

_STATION_KINDS = {
    "RLY": "rail-station",
    "MET": "tram-metro-stop",
    "FER": "ferry-terminal",
    "BCS": "bus-station",
    "BCQ": "bus-station",
    "BCE": "bus-station",
    "BST": "bus-station",
}
# The stop types that count as a station for the "plus nearest station" rule.
STATION_STOP_TYPES = ("RLY", "MET")
_ON_STREET_KINDS = {
    "MKD": "bus-stop",
    "CUS": "bus-stop",
    "HAR": "hail-and-ride",
    "FLX": "flexible-zone",
    None: "street-stop",
}


def stop_kind(stop_type: object, bus_stop_type: object) -> str:
    """The value's `stopType` for NaPTAN's codes; a code not listed above is refused."""
    if stop_type == "BCT":
        if bus_stop_type is None or isinstance(bus_stop_type, str):
            kind = _ON_STREET_KINDS.get(bus_stop_type)
            if kind is not None:
                return kind
        raise InvalidAreaDataError("an on-street stop has an unknown bus stop type")
    if isinstance(stop_type, str) and stop_type in _STATION_KINDS:
        return _STATION_KINDS[stop_type]
    raise InvalidAreaDataError("a stop has an unknown stop type")


def coverage(conn: Connection, place: Place, context: TopicContext) -> Coverage:
    return places.coverage(place)


def fetch(conn: Connection, place: Place, context: TopicContext) -> list[Any]:
    return list(conn.execute(_STOPS, places.box(place, LIMIT_METRES)).fetchall())


def read(conn: Connection, place: Place, context: TopicContext) -> tuple[Coverage, list[Any]]:
    return read_with(coverage, fetch, conn, place, context)


def area_name(place: Place, rows: Sequence[Any]) -> str | None:
    return None  # measured from the postcode's point: the level names no area


def entries(rows: Sequence[Any], place: Place, edition: Edition) -> list[Entry]:
    stations = frozenset(row[0] for row in rows if row[2] in STATION_STOP_TYPES)
    found = []
    for near, (code, name, stop_type, bus_stop_type, _, _) in places.nearest(
        place, rows, LIMIT_METRES, stations
    ):
        stop_name = places.name_of(name)
        kind = stop_kind(stop_type, bus_stop_type)
        found.append(
            Entry(
                value={"stopName": stop_name, "stopType": kind, "distanceMetres": near.metres},
                source_record_id=code,
                label=stop_name,
                kind_words=(("kindLabels", kind),),
            )
        )
    return found
