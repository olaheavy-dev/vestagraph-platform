"""The area result for one postcode, and the lookup of a typed postcode.

Shared by the generator (``area-result.json``) and the API, so both give the same answer.
There is no ``float`` anywhere: a whole ``Fraction`` is written as an integer and a non-whole
number as an exact decimal string (for example ``"1.5"``).
"""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from fractions import Fraction
from typing import Any, Literal

from vestagraph_area.buses import buses_in_hour
from vestagraph_area.captions import series_caption
from vestagraph_area.council_records import CouncilArea
from vestagraph_area.distance import display_distance
from vestagraph_area.figure_bars import green_space_bar, held_places
from vestagraph_area.glance import at_a_glance
from vestagraph_area.hero_places import HERO_RING_METRES, nearby_places
from vestagraph_area.priorities import PLACE_SEARCH_LIMITS, priority_result
from vestagraph_area.records import (
    AreaRecord,
    InvalidAreaDataError,
    PostcodeArea,
    Priority,
    Registry,
    records_of,
)

_HAS_VALUE = ("recorded", "stale")
_BUS_HOURS = (8, 12)
_MAX_PLACES = 12


def json_number(value: Fraction | int) -> int | str:
    """A whole number as an ``int``; any other exact number as a decimal string."""
    fraction = Fraction(value)
    if fraction.denominator == 1:
        return fraction.numerator
    scaled = abs(fraction)
    places = 0
    while scaled.denominator != 1:
        scaled *= 10
        places += 1
        if places > _MAX_PLACES:
            message = f"{fraction} has no short exact decimal form."
            raise InvalidAreaDataError(message)
    text = str(scaled.numerator).rjust(places + 1, "0")
    sign = "-" if fraction < 0 else ""
    return f"{sign}{text[:-places]}.{text[-places:]}"


def _distances(records: list[AreaRecord]) -> list[dict[str, Any]]:
    found: list[dict[str, Any]] = []
    for record in sorted(records, key=lambda r: r.id):
        if record.status not in _HAS_VALUE or record.value is None:
            continue
        metres = record.value.get("distanceMetres")
        if metres is None:
            continue
        entry: dict[str, Any] = {"recordId": record.id, "metres": json_number(metres)}
        walking = record.value.get("walkingMinutes")
        if walking is not None:
            entry["walkingMinutes"] = json_number(walking)
        entry["display"] = display_distance(metres)
        found.append(entry)
    return found


@dataclass(frozen=True, slots=True)
class SearchDistance:
    """How far a place topic searched before reporting nothing found (TOPIC-09)."""

    record_id: str
    metres: Fraction
    display: str


def search_distances(
    records: Sequence[AreaRecord], limits: Mapping[str, Fraction]
) -> list[SearchDistance]:
    """For each ``no-record-in-source`` record of a topic in ``limits``, its search distance.

    Other statuses get none: a recorded place has its own distance, and the gap labels of
    ``source-failed`` and ``not-covered`` carry no distance (DA-20). Sorted by record id.
    """
    return [
        SearchDistance(
            record_id=record.id,
            metres=limits[record.topic],
            display=display_distance(limits[record.topic]),
        )
        for record in sorted(records, key=lambda r: r.id)
        if record.status == "no-record-in-source" and record.topic in limits
    ]


def _buses(records: list[AreaRecord]) -> list[dict[str, Any]]:
    found: list[dict[str, Any]] = []
    for record in records:
        if record.topic != "bus-departures" or record.status not in _HAS_VALUE:
            continue
        if record.value is None:
            continue
        found.extend(
            {
                "stopItemId": record.value["stopItemId"],
                "routeNumber": record.value["routeNumber"],
                "destination": record.value["destination"],
                "hour": hour,
                "count": buses_in_hour(record.value["departures"], hour),
            }
            for hour in _BUS_HOURS
        )
    found.sort(key=lambda b: (b["stopItemId"], b["routeNumber"], b["hour"]))
    return found


def _nearby_places(records: list[AreaRecord]) -> dict[str, Any]:
    found = nearby_places(records)
    return {
        "ringMetres": HERO_RING_METRES,
        "ringDisplay": display_distance(HERO_RING_METRES),
        "places": [
            {
                "recordId": p.record_id,
                "kind": p.kind,
                "metres": json_number(p.metres),
                "display": display_distance(p.metres),
            }
            for p in found.places
        ],
        "moreNearby": found.more_nearby,
    }


def _held_places(records: Sequence[AreaRecord]) -> dict[str, Any]:
    found = held_places(records)
    farthest = found.farthest_metres
    return {
        "count": found.count,
        "farthestMetres": None if farthest is None else json_number(farthest),
        "bars": [{"recordId": b.record_id, "percent": b.percent} for b in found.bars],
    }


def _green_space_bar(records: Sequence[AreaRecord]) -> dict[str, Any] | None:
    bar = green_space_bar(records)
    return None if bar is None else {"recordId": bar.record_id, "percent": bar.percent}


def council_code_of(records: Sequence[AreaRecord]) -> str | None:
    """The council a postcode's council-rent record names, or ``None`` when it names none."""
    for record in records:
        if record.topic == "council-rent" and record.value is not None:
            code = record.value.get("councilCode")
            if isinstance(code, str):
                return code
    return None


def _council_rent(
    records: Sequence[AreaRecord], councils: CouncilArea, code: str | None
) -> dict[str, Any]:
    """The council-wide rent caption (the one ``council-result.json`` holds), or a gap.

    A gap has no council and no figure (rule 7); its reason is the council-rent record's own
    gap status, or ``not-known`` when the postcode has no such record or the record is not a gap.
    """
    council = next((c for c in councils.councils if c.code == code), None)
    if code is not None and council is not None:
        caption = series_caption("rent", council.rent_series)
        return {"councilCode": code, "kind": caption.kind, "values": caption.values}
    rent = next((r for r in records if r.topic == "council-rent"), None)
    # Only a gap status is a reason; a record with a value ("recorded" or a late "stale") whose
    # council is unknown is not known.
    reason = rent.status if rent is not None and rent.status not in _HAS_VALUE else "not-known"
    return {
        "councilCode": None,
        "kind": "missing",
        "values": {"topic": "rent", "pattern": "missing", "reason": reason},
    }


def _search_distances(records: Sequence[AreaRecord]) -> list[dict[str, Any]]:
    return [
        {"recordId": d.record_id, "metres": json_number(d.metres), "display": d.display}
        for d in search_distances(records, PLACE_SEARCH_LIMITS)
    ]


def postcode_result(
    registry: Registry,
    area: PostcodeArea,
    priorities: Sequence[Priority],
    postcode: str,
    councils: CouncilArea,
    *,
    crosses_border: bool = False,
) -> dict[str, Any]:
    """Exactly one entry of ``area-result.json``'s ``postcodes`` list.

    ``crosses_border`` is decided by the caller with ``border.crosses_border`` from the postcode
    directory's points; the sample postcodes have no point beside another nation, so it is
    ``False`` for them."""
    topics = {t.key: t for t in registry.topics}
    records = [r for r in area.records if r.postcode == postcode]
    glance = at_a_glance(registry, area, postcode)
    postcode_priorities: list[dict[str, Any]] = []
    for priority in sorted(priorities, key=lambda p: p.id):
        result = priority_result(priority, records_of(topics[priority.topic_key], records))
        postcode_priorities.append(
            {
                "priorityId": priority.id,
                "outcome": result.outcome,
                "nearestRecordId": result.nearest_record_id,
            }
        )
    return {
        "postcode": postcode,
        "glance": {
            "found": glance.found,
            "notKnown": glance.not_known,
            "coverageFound": glance.coverage_found,
            "coverageTotal": glance.coverage_total,
            "questions": [{"recordId": q.record_id, "text": q.text} for q in glance.questions],
            "checkInPerson": [
                {"topicKey": c.topic_key, "text": text}
                for c in glance.check_in_person
                for text in c.items
            ],
        },
        "topics": [
            {"key": t.key, "outcome": glance.outcomes[t.key]} for t in registry.topics if t.counted
        ],
        "distances": _distances(records),
        "busesPerHour": _buses(records),
        "priorities": postcode_priorities,
        "nearbyPlaces": _nearby_places(records),
        "heldPlaces": _held_places(records),
        "greenSpaceBar": _green_space_bar(records),
        "searchDistances": _search_distances(records),
        "councilRent": _council_rent(records, councils, council_code_of(records)),
        "crossesBorder": crosses_border,
    }


def postcode_key(text: str) -> str:
    """The text with all whitespace removed and case folded, for matching postcodes."""
    return "".join(text.split()).casefold()


@dataclass(frozen=True, slots=True)
class PostcodeLookup:
    """A typed postcode: ``found`` (England), ``notCovered`` (other nation) or ``notFound``."""

    state: Literal["found", "notFound", "notCovered"]
    postcode: str | None
    nation: str | None


def check_postcode(area: PostcodeArea, typed: str) -> PostcodeLookup:
    """Match what was typed against the data's postcodes, ignoring case and spaces."""
    key = postcode_key(typed)
    for postcode in area.postcodes:
        if postcode_key(postcode) == key:
            nation = area.nations[postcode]
            state: Literal["found", "notCovered"] = "found" if nation == "england" else "notCovered"
            return PostcodeLookup(state=state, postcode=postcode, nation=nation)
    return PostcodeLookup(state="notFound", postcode=None, nation=None)
