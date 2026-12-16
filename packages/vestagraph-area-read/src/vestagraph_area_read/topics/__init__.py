"""What every record topic module shares (batch 3, R6; design "Joining each topic to the postcode").

Each topic module reads one source's `area.<source>_current` view and declares:

- `RECORD_TOPIC` and `SOURCE_ID` (the register id);
- `JOIN`: the ONSPD field it joins on;
- `coverage(conn, place, context) -> Coverage`: whether the source covers the place and knows its
  code;
- `fetch(conn, place, context) -> list[...]`: the inputs, selected by key or by a box (SQL only
  selects; it never returns a shown figure);
- `read(conn, place, context)`: coverage, then fetch, as one step (crime does both with one
  survey of the forces);
- `area_name(place, rows)`: the name a `neighbourhood` or `local-authority` level carries;
- `entries(rows, place, edition)`: the recorded records' own content; an empty list means
  covered, code known, nothing found (`no-record-in-source`).

The outcome rule is the same for every topic: a code the edition does not hold is `source-failed`
and one count on the anonymous no-data counter; a place outside the source's coverage is
`not-covered`; only covered, code known and nothing found is `no-record-in-source` (rule 7).

Privacy (decisions 0014 and 0046): the postcode is only ever a bound parameter. Nothing here logs,
and no message names a postcode, a code or a point.
"""

from __future__ import annotations

from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from typing import Any, Literal, Protocol

import psycopg
from vestagraph_area.grid import GridPoint
from vestagraph_area.records import InvalidAreaDataError

from vestagraph_area_read.postcodes import PostcodeResult

Connection = psycopg.Connection[Any]

# ONSPD's country codes (CTRY), as postcodes.py reads them.
ENGLAND = "E92000001"
WALES = "W92000004"

Coverage = Literal["covered", "not-covered", "unknown-code", "force-missing", "not-known"]
NoDataReason = Literal["unknown-code", "force-missing"]
TopicStatus = Literal["covered", "not-covered", "source-failed"]


@dataclass(frozen=True, slots=True)
class Place:
    """What the topics need from a found postcode. Every code is required: ONSPD fills the area
    fields for every postcode with a grid reference (User Guide), and the lookup answers
    `noLocation` for one without."""

    postcode: str
    country: str
    point: GridPoint
    council: str
    lsoa21: str
    police_force: str
    # The council's name from ONSPD's own council names file; None where the edition holds none.
    council_name: str | None = None

    @classmethod
    def from_lookup(cls, result: PostcodeResult) -> Place:
        """A found lookup as a place. The lookup gives `found` only for England (CTRY E92000001)."""
        if (
            result.outcome != "found"
            or result.postcode is None
            or result.easting is None
            or result.northing is None
            or result.council is None
            or result.lsoa21 is None
            or result.police_force is None
        ):
            # Names no value: the caller answers with a lookup failure, never a made-up gap.
            raise ValueError("a found postcode is missing a point or an area code")
        return cls(
            postcode=result.postcode,
            country=ENGLAND,
            point=GridPoint(result.easting, result.northing),
            council=result.council,
            lsoa21=result.lsoa21,
            police_force=result.police_force,
            council_name=result.council_name,
        )


@dataclass(frozen=True, slots=True)
class ChangelogForces:
    """DA-41: the police.uk ids of the forces that police.uk's changelog names for one month
    (late, partial or refreshed data), read by the pipeline's `police-uk-changelog` adapter
    (DA-43) and turned into this by `vestagraph_area_read.changelog.read_changelog_forces`. Until a
    list is supplied for the edition's month, crime reads "Not known right now"."""

    month: str  # "YYYY-MM"
    forces: frozenset[str]


@dataclass(frozen=True, slots=True)
class TopicContext:
    """Inputs a topic needs that are not in the database."""

    police_force_areas: Mapping[str, str]  # ONS PFA code -> police.uk force id
    changelog_forces: ChangelogForces | None = None


@dataclass(frozen=True, slots=True)
class Edition:
    """A source's live edition, as `area.editions` records it."""

    source_id: str
    number: int
    publisher_date: date | None
    fetched_on: date
    row_count: int | None


@dataclass(frozen=True, slots=True)
class Entry:
    """One recorded record's own content; the builder adds the wording, level, ids and source."""

    value: dict[str, Any]
    label_suffix: str | None = None
    source_record_id: str | None = None
    # A place's own name: the whole label, in place of the wording's recorded label (6C).
    label: str | None = None
    # The wording keys of a place's kind, joined with ", " into its `kindLabel`: pairs of (the
    # topic's word list, the key in it), for example (("phaseLabels", "primary"),
    # ("typeLabels", "34")) for "Primary school, academy" (6C).
    kind_words: tuple[tuple[str, str], ...] = ()
    # The wording key of a place's distance method: the topic's `distanceMethod`, or for a park
    # measured to its outline `edgeDistanceMethod` (7C).
    method_words: str = "distanceMethod"


@dataclass(frozen=True, slots=True)
class TopicRows:
    """What reading one topic gave: covered with its rows (possibly none), or a gap."""

    topic: str
    source_id: str
    status: TopicStatus
    rows: tuple[Any, ...] = ()
    # A record's own subtype, for a topic whose records are told apart by it (amenity places).
    subtype: str | None = None


class NoDataCounter(Protocol):
    """The anonymous no-data counter (design, "Missing, late and failed sources"): one count per
    source and reason, with no postcode, no area code and no time finer than the day (R8 keeps
    it)."""

    def count(self, source_id: str, reason: NoDataReason) -> None: ...


class TopicModule(Protocol):
    RECORD_TOPIC: str
    SOURCE_ID: str
    JOIN: str

    def coverage(self, conn: Connection, place: Place, context: TopicContext) -> Coverage: ...

    def fetch(self, conn: Connection, place: Place, context: TopicContext) -> list[Any]: ...

    def read(
        self, conn: Connection, place: Place, context: TopicContext
    ) -> tuple[Coverage, list[Any]]: ...

    def area_name(self, place: Place, rows: Sequence[Any]) -> str | None: ...

    def entries(self, rows: Sequence[Any], place: Place, edition: Edition) -> list[Entry]: ...


def read_with(
    coverage: Callable[[Connection, Place, TopicContext], Coverage],
    fetch: Callable[[Connection, Place, TopicContext], list[Any]],
    conn: Connection,
    place: Place,
    context: TopicContext,
) -> tuple[Coverage, list[Any]]:
    """Coverage first; the rows are read only for a covered place with a known code."""
    found = coverage(conn, place, context)
    if found != "covered":
        return found, []
    return found, fetch(conn, place, context)


def read_topic(
    conn: Connection,
    module: TopicModule,
    place: Place,
    context: TopicContext,
    counter: NoDataCounter,
) -> TopicRows:
    """Read one topic and turn its coverage into the outcome rule (one count per unknown code or
    missing force). Database errors go up: the caller runs each topic in its own savepoint (R7)."""
    coverage, rows = module.read(conn, place, context)
    topic, source = module.RECORD_TOPIC, module.SOURCE_ID
    match coverage:
        case "covered":
            return TopicRows(topic, source, "covered", tuple(rows))
        case "not-covered":
            return TopicRows(topic, source, "not-covered")
        case "unknown-code" | "force-missing":
            counter.count(source, coverage)
            return TopicRows(topic, source, "source-failed")
        case "not-known":
            return TopicRows(topic, source, "source-failed")


def code_known(conn: Connection, query: str, code: str) -> bool:
    """Whether the edition holds the code at all (`query` selects one row by one parameter)."""
    return conn.execute(query, (code,)).fetchone() is not None


def published_decimal(value: object) -> str:
    """A published non-negative number as the schema's decimal string (`"99.03"`, `"1471.7"`).

    The database gives `numeric` as `Decimal` (with the scale it was loaded with, so "1471.70" stays
    "1471.70") and `integer` as `int`; the text is written without rounding or padding. Anything
    else, or a negative number, is a broken input, never shown.
    """
    if isinstance(value, bool) or not isinstance(value, (Decimal, int)):
        raise InvalidAreaDataError("a published number is not a number")
    number = Decimal(value)
    if not number.is_finite() or number < 0:
        raise InvalidAreaDataError("a published number is negative or not finite")
    return format(number, "f")
