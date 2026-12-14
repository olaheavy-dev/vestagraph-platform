"""The area figures the batch 4 designs draw as bars and counts (register line DA-48).

Rules (worked cases: ``test-cases/area-held-places.json`` and ``area-green-space-bar.json``):

- **Places held**: the recorded or stale records of topic ``transport-stop``, ``amenity`` or
  ``school`` (the records the Places ledger lists). A gap record is not held. A held place
  without a distance is still counted.
- **Distance bar**: for each held place with a distance, that distance x 100 / the farthest held
  distance, as a whole percent (halves away from zero, decision 0034). The farthest place is
  100. A place with no distance has no bar (never 0, rule 7). When the farthest is 0 m, every bar
  is 0: no place is any distance away. Source: the approved Check an area render ("bar shows
  relative distance"; the farthest place drawn full width).
- **Green-space bar**: the green-space record's published share of homes
  (``homesWithinPercent``), as a whole percent (halves away from zero). No held figure, no bar.

Only exact ``Fraction`` arithmetic is used; no ``float`` is made (rule 2).
"""

from collections.abc import Sequence
from dataclasses import dataclass
from fractions import Fraction
from typing import Final

from vestagraph_area.json_reader import PLAIN_DECIMAL, InvalidAreaDataError
from vestagraph_area.records import AreaRecord

PLACE_TOPICS: Final = ("transport-stop", "amenity", "school")
_HAS_VALUE: Final = ("recorded", "stale")
_FULL: Final = 100


def _round_half_away(value: Fraction) -> int:
    """Round a non-negative fraction to a whole number, halves away from zero."""
    return int(value + Fraction(1, 2))  # int() floors a non-negative Fraction


@dataclass(frozen=True, slots=True)
class PlaceBar:
    """One held place's distance bar, as a whole percent of the farthest held distance."""

    record_id: str
    percent: int


@dataclass(frozen=True, slots=True)
class HeldPlaces:
    """How many places the answer holds, the farthest held distance and each place's bar."""

    count: int
    farthest_metres: Fraction | None
    bars: tuple[PlaceBar, ...]


@dataclass(frozen=True, slots=True)
class GreenSpaceBar:
    """The green-space record and its published share as a whole percent."""

    record_id: str
    percent: int


def bar_percent(metres: Fraction, farthest: Fraction) -> int:
    """``metres`` as a whole percent of ``farthest``; 0 when ``farthest`` is 0."""
    if metres < 0 or farthest < 0:
        message = f"a distance cannot be negative: {metres} of {farthest}"
        raise ValueError(message)
    if metres > farthest:
        message = f"{metres} m is beyond the farthest held distance, {farthest} m"
        raise ValueError(message)
    if farthest == 0:
        return 0
    return _round_half_away(metres * _FULL / farthest)


def held_places(records: Sequence[AreaRecord]) -> HeldPlaces:
    """The places held for one postcode's records, with their bars in record id order."""
    held = [
        r
        for r in records
        if r.topic in PLACE_TOPICS and r.status in _HAS_VALUE and r.value is not None
    ]
    distances: dict[str, Fraction] = {}
    for record in held:
        metres = record.value.get("distanceMetres") if record.value is not None else None
        if metres is not None:
            distances[record.id] = Fraction(metres)
    if not distances:
        return HeldPlaces(count=len(held), farthest_metres=None, bars=())
    farthest = max(distances.values())
    bars = tuple(
        PlaceBar(record_id, bar_percent(metres, farthest))
        for record_id, metres in sorted(distances.items())
    )
    return HeldPlaces(count=len(held), farthest_metres=farthest, bars=bars)


def _percent(record: AreaRecord, text: object) -> Fraction:
    if not isinstance(text, str) or PLAIN_DECIMAL.fullmatch(text) is None:
        message = f"{record.id}: homesWithinPercent {text!r} is not a plain decimal."
        raise InvalidAreaDataError(message)
    percent = Fraction(text)
    if percent > _FULL:
        message = f"{record.id}: homesWithinPercent {text} is more than 100."
        raise InvalidAreaDataError(message)
    return percent


def green_space_bar(records: Sequence[AreaRecord]) -> GreenSpaceBar | None:
    """The green-space bar for one postcode's records, or ``None`` when no share is held."""
    found = [
        (record, record.value["homesWithinPercent"])
        for record in records
        if record.topic == "green-space"
        and record.status in _HAS_VALUE
        and record.value is not None
        and "homesWithinPercent" in record.value
    ]
    if not found:
        return None
    if len(found) > 1:
        ids = ", ".join(record.id for record, _ in found)
        message = f"More than one green-space share is held for one postcode: {ids}."
        raise InvalidAreaDataError(message)
    record, text = found[0]
    return GreenSpaceBar(record.id, _round_half_away(_percent(record, text)))
