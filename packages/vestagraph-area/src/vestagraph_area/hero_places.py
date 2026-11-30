"""The places on the landing hero card (FE-95 as corrected 30 Nov 2026, FE-97).

Rule: for each Nearby kind (transport, shops, health, parks, schools) take its nearest record. The
card shows the four kinds whose nearest record is closest. "+N more nearby" counts the other
Nearby records, not shown, that lie within 800 m straight-line of the postcode centre (the limit
included, FE-40). Only a recorded or stale record that has a distance counts; a gap record or a
record without a distance is never chosen or counted, and nothing is shown as zero (rule 7).

Ties: within a kind, the lower record id (plain text order) is nearest; across kinds, equal
distances keep the kind order above. The kinds come from the registry's own record topics and
subtypes (``pilot-topics.json``: ``transport-stop``, ``school`` and the ``amenity`` subtypes).
Police stations, places of worship and childcare are not Nearby kinds.
"""

from collections.abc import Sequence
from dataclasses import dataclass
from fractions import Fraction
from typing import Final, Literal

from vestagraph_area.records import AreaRecord

NearbyKind = Literal["transport", "shops", "health", "parks", "schools"]

HERO_RING_METRES: Final = 800
HERO_ROWS: Final = 4

_KIND_ORDER: Final[tuple[NearbyKind, ...]] = ("transport", "shops", "health", "parks", "schools")
_AMENITY_KINDS: Final[dict[str, NearbyKind]] = {
    "supermarket": "shops",
    "shop": "shops",
    "park": "parks",
    "pharmacy": "health",
    "gp-surgery": "health",
    "hospital": "health",
    "clinic": "health",
    "dentist": "health",
}
_HAS_VALUE = ("recorded", "stale")


@dataclass(frozen=True, slots=True)
class NearbyPlace:
    """One row of the card: a record, its kind and its stored distance."""

    record_id: str
    kind: NearbyKind
    metres: Fraction


@dataclass(frozen=True, slots=True)
class NearbyPlaces:
    """The rows (nearest first, fewer than four when fewer kinds are known) and the "+N"."""

    places: tuple[NearbyPlace, ...]
    more_nearby: int


def nearby_kind(record: AreaRecord) -> NearbyKind | None:
    """The Nearby kind of a record, or ``None`` when it is not one."""
    if record.topic == "transport-stop":
        return "transport"
    if record.topic == "school":
        return "schools"
    if record.topic == "amenity" and record.subtype is not None:
        return _AMENITY_KINDS.get(record.subtype)
    return None


def _eligible(records: Sequence[AreaRecord]) -> list[NearbyPlace]:
    found: list[NearbyPlace] = []
    for record in records:
        kind = nearby_kind(record)
        if kind is None or record.status not in _HAS_VALUE or record.value is None:
            continue
        metres = record.value.get("distanceMetres")
        if metres is None:
            continue
        found.append(NearbyPlace(record.id, kind, Fraction(metres)))
    return found


def nearby_places(records: Sequence[AreaRecord]) -> NearbyPlaces:
    """The card's rows and its "+N more nearby" for one postcode's records."""
    eligible = _eligible(records)
    nearest: dict[NearbyKind, NearbyPlace] = {}
    for place in sorted(eligible, key=lambda p: (p.metres, p.record_id)):
        nearest.setdefault(place.kind, place)
    shown = sorted(nearest.values(), key=lambda p: (p.metres, _KIND_ORDER.index(p.kind)))
    shown = shown[:HERO_ROWS]
    shown_ids = {p.record_id for p in shown}
    more = sum(1 for p in eligible if p.record_id not in shown_ids and p.metres <= HERO_RING_METRES)
    return NearbyPlaces(places=tuple(shown), more_nearby=more)
