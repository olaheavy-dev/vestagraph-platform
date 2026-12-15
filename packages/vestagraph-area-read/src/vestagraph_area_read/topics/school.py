"""The nearest schools: DfE Get Information about Schools (`school`, batch 6, 6C).

Reads `area.dfe_schools_current` (the 6B loader: open establishments of the kept school types,
with no person-named column). How the schools are chosen and measured is in `places`.

Each school is labelled with its phase and type (DA-49: "labelled with type and phase"):

- `phase` maps GIAS's `PhaseOfEducation (name)` as published. A name not listed here is not
  guessed: the topic reads `source-failed` (rule 7).
- `schoolType` maps GIAS's `TypeOfEstablishment (code)`, the codes the loader keeps
  (`dfe_schools.KEPT_TYPE_CODES`, read from GIAS's code list on 13 Dec 2026): 10 "Other
  independent special school" and 11 "Other independent school" are `independent`; 08
  "Non-maintained special school" is `non-maintained-special` (neither maintained nor
  independent); 30 "Welsh establishment" is `welsh-establishment` (the file gives no funding type
  for it); every other kept code (local authority maintained schools, pupil referral units,
  local authority nurseries, academies, free schools, city technology colleges, university
  technical colleges and studio schools) is `state-funded`. A code not listed is refused.
- The kind's words are the wording file's `phaseLabels` and `typeLabels` (keyed by the code),
  joined: "Primary school, academy".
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

RECORD_TOPIC = "school"
SOURCE_ID = "dfe-schools"
JOIN = "OSEAST1M and OSNRTH1M (the postcode's point)"

LIMIT_METRES = PLACE_SEARCH_LIMITS[RECORD_TOPIC]

_SCHOOLS = (
    "SELECT urn, name, type_code, phase_name, easting, northing "
    "FROM area.dfe_schools_current "
    "WHERE easting BETWEEN %(west)s AND %(east)s AND northing BETWEEN %(south)s AND %(north)s"
)

PHASES: dict[str, str] = {
    "Nursery": "nursery",
    "Primary": "primary",
    "Middle deemed primary": "middle-deemed-primary",
    "Secondary": "secondary",
    "Middle deemed secondary": "middle-deemed-secondary",
    "16 plus": "16-plus",
    "All-through": "all-through",
    "Not applicable": "not-applicable",
}

_INDEPENDENT = ("10", "11")
_STATE_FUNDED = (
    "01", "02", "03", "05", "06", "07", "12", "14", "15",
    "28", "33", "34", "35", "36", "38", "40", "41", "42", "43", "44",
)  # fmt: skip
SCHOOL_TYPES: dict[str, str] = {
    **dict.fromkeys(_STATE_FUNDED, "state-funded"),
    **dict.fromkeys(_INDEPENDENT, "independent"),
    "08": "non-maintained-special",
    "30": "welsh-establishment",
}


def coverage(conn: Connection, place: Place, context: TopicContext) -> Coverage:
    return places.coverage(place)


def fetch(conn: Connection, place: Place, context: TopicContext) -> list[Any]:
    return list(conn.execute(_SCHOOLS, places.box(place, LIMIT_METRES)).fetchall())


def read(conn: Connection, place: Place, context: TopicContext) -> tuple[Coverage, list[Any]]:
    return read_with(coverage, fetch, conn, place, context)


def area_name(place: Place, rows: Sequence[Any]) -> str | None:
    return None  # measured from the postcode's point: the level names no area


def entries(rows: Sequence[Any], place: Place, edition: Edition) -> list[Entry]:
    found = []
    for near, (urn, name, type_code, phase_name, _, _) in places.nearest(place, rows, LIMIT_METRES):
        school_name = places.name_of(name)
        phase = PHASES.get(phase_name) if isinstance(phase_name, str) else None
        school_type = SCHOOL_TYPES.get(type_code) if isinstance(type_code, str) else None
        if phase is None or school_type is None:
            raise InvalidAreaDataError("a school has an unknown phase or type")
        found.append(
            Entry(
                value={
                    "name": school_name,
                    "phase": phase,
                    "schoolType": school_type,
                    "distanceMetres": near.metres,
                },
                source_record_id=urn,
                label=school_name,
                kind_words=(("phaseLabels", phase), ("typeLabels", type_code)),
            )
        )
    return found
