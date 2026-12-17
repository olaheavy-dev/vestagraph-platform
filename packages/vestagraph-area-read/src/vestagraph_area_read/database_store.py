"""The database store: the postcode lookup and the found answer from the live editions (batch 3,
R5 and R7).

One request is one read-only transaction at `REPEATABLE READ`, so every query sees one consistent
snapshot ([PostgreSQL, transaction isolation](https://www.postgresql.org/docs/current/transaction-iso.html)).
Inside it:

1. The live edition of every source is read from `area.editions` first.
2. The postcode directory's own view is checked against its edition number, then the postcode is
   looked up (R5) and, for a found England postcode, its border inputs are read.
3. Each topic runs in its own `SAVEPOINT` (psycopg's nested `transaction()`;
   [PostgreSQL, SAVEPOINT](https://www.postgresql.org/docs/current/sql-savepoint.html)) with its
   own `statement_timeout` set by `set_config(..., true)`, the function form of `SET LOCAL`
   ([PostgreSQL, SET](https://www.postgresql.org/docs/current/sql-set.html)): the smaller of 2 s
   and the time left of a 5 s budget. The topic first checks that its view's `edition` column
   equals the number read in step 1. A mismatch, or a view that returns no edition at all (its
   new table looks empty), is that topic's `source-failed`, never `no-record-in-source`. Any
   exception from a topic, not only a database error, rolls back to the savepoint and is that
   topic's `source-failed` only; the snapshot stays and the next topic runs. When the budget is
   used up, every remaining topic is `source-failed` without a query.

   Why the view is checked: PostgreSQL does not apply the snapshot to the system catalogs, so a
   view repointed after the snapshot began is read with its new definition and its new table can
   look empty ([MVCC caveats](https://www.postgresql.org/docs/current/mvcc-caveats.html)). Once a
   topic has read a view, its lock on the view (held to the end of the transaction) stops a later
   switch dropping it under us, so one check before the topic's queries is enough for that topic.
4. A record topic with no module yet is `source-failed` (batch 4 adds them).
5. Records are built (`builder`), `vestagraph_area.postcode_result` makes the result, and the
   header's council and the sources list are written from what was read.

Privacy (decisions 0014 and 0046): the typed postcode is bound as text by `lookup_postcode`; it
reaches no log line, no SQL text and no exception. A failure to connect or to query raises the
fixed-message `PostcodeLookupFailed` from outside the `except` block, so no cause or context
carries anything.
"""

from __future__ import annotations

import logging
import math
import time
from collections.abc import Callable, Mapping, Sequence
from contextlib import AbstractContextManager
from datetime import UTC, date, datetime
from typing import Any, cast

import psycopg
from psycopg import sql
from vestagraph_area.area_check import postcode_result
from vestagraph_area.border import crosses_border
from vestagraph_area.council_records import CouncilArea
from vestagraph_area.grid import GridPoint
from vestagraph_area.priorities import SEARCH_LIMIT_METRES
from vestagraph_area.records import PostcodeArea, area_record

from vestagraph_area_read.builder import (
    RECORD_TOPIC_ORDER,
    TOPIC_MODULES,
    build_records,
    pending_topic_rows,
)
from vestagraph_area_read.changelog import SOURCE_ID as CHANGELOG_SOURCE
from vestagraph_area_read.changelog import read_changelog_forces
from vestagraph_area_read.editions import read_live_editions
from vestagraph_area_read.postcodes import (
    PostcodeLookupFailed,
    PostcodeResult,
    lookup_postcode,
)
from vestagraph_area_read.reference import AreaReference
from vestagraph_area_read.state import SourceState, StateProvider, is_late
from vestagraph_area_read.store import (
    AreaAnswer,
    Found,
    NoLocation,
    NotCovered,
    NotFound,
    Retired,
)
from vestagraph_area_read.topics import (
    Edition,
    NoDataCounter,
    NoDataReason,
    Place,
    TopicContext,
    TopicModule,
    TopicRows,
    read_topic,
)

ConnectionFactory = Callable[[], AbstractContextManager[psycopg.Connection[Any]]]

BUDGET_SECONDS = 5.0
TOPIC_SECONDS = 2.0
POSTCODE_SOURCE = "ons-postcode-directory"
# The topics that read police.uk's changelog (DA-43).
_NEEDS_CHANGELOG = ("crime",)
_BORDER_METRES = math.ceil(
    SEARCH_LIMIT_METRES
)  # whole metres, rounded up so the box is never short

# Any live Welsh or Scottish postcode point inside a box as wide as the largest place search limit
# (design, "Border crossing"). The box only selects inputs; `crosses_border` decides with
# `within()`. The easting and northing columns are integers, so the box is bound as whole metres
# and the easting index is used (a numeric parameter would cast the column).
BORDER_QUERY = (
    "SELECT oseast1m, osnrth1m FROM area.ons_postcode_directory_current "
    "WHERE oseast1m BETWEEN %(west)s AND %(east)s AND osnrth1m BETWEEN %(south)s AND %(north)s "
    "AND ctry IN ('W92000004', 'S92000003') "  # Wales and Scotland (ONSPD's CTRY codes)
    "AND (doterm IS NULL OR (dointr IS NOT NULL AND doterm < dointr)) "
    "AND osgrdind NOT IN (6, 9)"
)


_log = logging.getLogger(__name__)


class _BudgetUsed(Exception):  # noqa: N818
    """The request's time budget is gone before a statement could start."""


class _EditionChanged(Exception):  # noqa: N818
    """A view no longer answers the edition read at the start of the request."""


class _Discard:
    def count(self, source_id: str, reason: NoDataReason) -> None:
        return None


def _require_edition(conn: psycopg.Connection[Any], source_id: str, number: int) -> None:
    """The view answers the edition read at the start, and answers at all."""
    view = sql.SQL("{}.{}").format(
        sql.Identifier("area"), sql.Identifier(f"{source_id.replace('-', '_')}_current")
    )
    row = conn.execute(sql.SQL("SELECT edition FROM {} LIMIT 1").format(view)).fetchone()
    if row is None or row[0] != number:
        raise _EditionChanged("the view does not answer the edition read")


class _Budgeted:
    """A connection that, before each statement, sets `statement_timeout` to the smaller of one
    topic's limit and the time left of the request's budget, and refuses to start a statement once
    the budget is gone. A topic's several statements therefore share the one 5 s budget, not 2 s
    each. Topics may only call `conn.execute` (the cast to a `psycopg.Connection` below hides that
    this class has no other method): a topic that needs another method must extend this class."""

    def __init__(
        self,
        conn: psycopg.Connection[Any],
        left: Callable[[], float],
        topic_seconds: float,
    ) -> None:
        self._conn = conn
        self._left = left
        self._topic_seconds = topic_seconds

    def execute(self, query: Any, params: Any = None) -> Any:
        remaining = self._left()
        if remaining <= 0:
            raise _BudgetUsed("the request's budget is used up")
        _set_time_limit(self._conn, min(self._topic_seconds, remaining))
        return self._conn.execute(query, params)


def _set_time_limit(conn: psycopg.Connection[Any], seconds: float) -> None:
    """`SET LOCAL statement_timeout`, as a bound value; whole milliseconds, at least one."""
    milliseconds = max(1, int(seconds * 1000))
    conn.execute("SELECT set_config('statement_timeout', %s, true)", (str(milliseconds),))


class DatabaseAreaStore:
    """Reads the live editions through a connection factory (a pool's connection, for example).

    `states` gives the pipeline's state file (`state.StateFile`); with none, or a file that cannot
    be read, no source can be shown as confirmed and every topic is `source-failed` (rule 7). The
    default is that, so a store built without a state file fails closed. `modules`,
    `budget_seconds`, `topic_seconds`, `clock`, `today` and `now` are the knobs the tests turn; the
    defaults are the design's (5 s in all, 2 s a topic).
    """

    def __init__(
        self,
        connect: ConnectionFactory,
        *,
        reference: AreaReference,
        modules: Sequence[TopicModule] = TOPIC_MODULES,
        states: StateProvider = lambda: None,
        counter: NoDataCounter | None = None,
        budget_seconds: float = BUDGET_SECONDS,
        topic_seconds: float = TOPIC_SECONDS,
        clock: Callable[[], float] = time.monotonic,
        today: Callable[[], date] = lambda: datetime.now(UTC).date(),
        now: Callable[[], datetime] = lambda: datetime.now(UTC),
    ) -> None:
        self._connect = connect
        self._reference = reference
        self._modules = tuple(modules)
        self._states = states
        self._now = now
        self._counter: NoDataCounter = counter if counter is not None else _Discard()
        self._budget = budget_seconds
        self._topic_seconds = topic_seconds
        self._clock = clock
        self._today = today

    def lookup(self, typed: str) -> PostcodeResult:
        failed = False
        result: PostcodeResult | None = None
        try:
            with self._connect() as conn:
                result = lookup_postcode(conn, typed)
        except psycopg.Error:
            failed = True
        if failed or result is None:
            # Outside the `except` block: neither `__cause__` nor `__context__` is set.
            raise PostcodeLookupFailed("postcode lookup failed")
        return result

    def check(self, typed: str) -> AreaAnswer:
        failed = False
        kind = ""
        answer: AreaAnswer | None = None
        try:
            with self._connect() as conn:
                answer = self._answer(conn, typed)
        except Exception as error:
            failed = True
            kind = type(error).__qualname__
        if failed or answer is None:
            # One fixed event with the error's class name only: no message, no traceback, so a
            # programming error is seen without a postcode or record id reaching the log.
            _log.error("area_check_failed kind=%s", kind or "unknown")
            # Outside the `except` block: neither `__cause__` nor `__context__` is set. Any error,
            # not only a database one, ends here: the record reader's own messages carry record
            # ids (and so the postcode), and the API logs an unhandled error's traceback.
            raise PostcodeLookupFailed("postcode lookup failed")
        return answer

    def _answer(self, conn: psycopg.Connection[Any], typed: str) -> AreaAnswer:
        started = self._clock()
        # One reading of the state file and one clock reading per request: every topic and the
        # sources list agree on what is confirmed and what is late.
        states, now = self._states(), self._now()
        with conn.transaction():
            conn.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
            self._limit(conn, started)
            editions = read_live_editions(conn)
            postcode_edition = editions.get(POSTCODE_SOURCE)
            if postcode_edition is None:
                raise PostcodeLookupFailed("postcode lookup failed")
            self._limit(conn, started)
            _require_edition(conn, POSTCODE_SOURCE, postcode_edition.number)
            self._limit(conn, started)
            result = lookup_postcode(conn, typed)
            answer = _not_found_answer(result)
            if answer is not None:
                return answer
            place = _place_of(result)
            self._limit(conn, started)
            border_points = self._border_points(conn, place)
            # Lateness first: crime trusts the changelog only while it is not late now.
            late = self._late_sources(states or {}, editions, now)
            rows = self._read_topics(conn, place, editions, started, states, late)
        return self._found(
            place,
            rows,
            editions,
            crosses_border(place.point, border_points, SEARCH_LIMIT_METRES),
            states,
            late,
        )

    def _limit(self, conn: psycopg.Connection[Any], started: float) -> None:
        """Before each statement of the lookup phase: its time limit is the smaller of one topic's
        and the time left of the request's budget. With none left the check ends (the 503)."""
        remaining = self._budget - (self._clock() - started)
        if remaining <= 0:
            raise PostcodeLookupFailed("postcode lookup failed")
        _set_time_limit(conn, min(self._topic_seconds, remaining))

    def _border_points(self, conn: psycopg.Connection[Any], place: Place) -> list[GridPoint]:
        box = {
            "west": place.point.easting - _BORDER_METRES,
            "east": place.point.easting + _BORDER_METRES,
            "south": place.point.northing - _BORDER_METRES,
            "north": place.point.northing + _BORDER_METRES,
        }
        return [GridPoint(east, north) for east, north in conn.execute(BORDER_QUERY, box)]

    def _read_topics(
        self,
        conn: psycopg.Connection[Any],
        place: Place,
        editions: Mapping[str, Edition],
        started: float,
        states: Mapping[str, SourceState] | None,
        late: frozenset[str],
    ) -> list[TopicRows]:
        rows: list[TopicRows] = []
        for module in self._modules:
            topic, source = module.RECORD_TOPIC, module.SOURCE_ID
            edition = editions.get(source)
            remaining = self._budget - (self._clock() - started)
            # No state file: no source can be shown as confirmed. A source the file does not list
            # (its register record is not cleared, or it was never live) is not shown either.
            if states is None or source not in states or edition is None or remaining <= 0:
                rows.append(TopicRows(topic, source, "source-failed"))
                continue
            rows.append(
                self._read_one(conn, module, place, edition, started, editions, states, late)
            )
        return rows

    def _read_one(
        self,
        conn: psycopg.Connection[Any],
        module: TopicModule,
        place: Place,
        edition: Edition,
        started: float,
        editions: Mapping[str, Edition],
        states: Mapping[str, SourceState],
        late: frozenset[str],
    ) -> TopicRows:
        topic, source = module.RECORD_TOPIC, module.SOURCE_ID
        read: TopicRows | None = None
        failed = False
        try:
            with conn.transaction():  # a SAVEPOINT: the snapshot stays if this topic fails
                budgeted = cast(
                    "psycopg.Connection[Any]",
                    _Budgeted(
                        conn,
                        lambda: self._budget - (self._clock() - started),
                        self._topic_seconds,
                    ),
                )
                _require_edition(budgeted, source, edition.number)
                read = read_topic(
                    budgeted,
                    module,
                    place,
                    self._context_for(budgeted, module, editions, states, late),
                    self._counter,
                )
        except Exception:
            failed = True
        if failed or read is None:
            return TopicRows(topic, source, "source-failed")
        return read

    def _context_for(
        self,
        conn: psycopg.Connection[Any],
        module: TopicModule,
        editions: Mapping[str, Edition],
        states: Mapping[str, SourceState],
        late: frozenset[str],
    ) -> TopicContext:
        """What a topic needs besides the database: the force mapping and, for crime, the forces
        police.uk's changelog names. The changelog is read here, inside the topic's savepoint and
        time limit, from the editions the request already read. Its state is the state file's word
        for it (None when the file does not list it), and only "fresh" gives a list."""
        if module.RECORD_TOPIC not in _NEEDS_CHANGELOG:
            return TopicContext(self._reference.police_force_areas)
        listed = states.get(CHANGELOG_SOURCE)
        # Trusted only when the file's word is "fresh" AND it is not late now, worked out for this
        # request like every other source (the word can be hours or weeks old).
        word = listed.state if listed and CHANGELOG_SOURCE not in late else None
        forces = read_changelog_forces(conn, editions, word)
        return TopicContext(self._reference.police_force_areas, forces)

    def _late_sources(
        self,
        states: Mapping[str, SourceState],
        editions: Mapping[str, Edition],
        now: datetime,
    ) -> frozenset[str]:
        """The sources more than their allowed age past their last confirmation, worked out now
        from the state file's last-confirmed time and the register's `allowedAge`, not from the
        file's one-word state (which can be hours old). A source the register does not know, or
        never confirmed, is late, and so is one whose state-file entry names another edition than
        the live one (its confirmation is not the live edition's; safe side, not source-failed)."""
        late = set()
        for source, state in states.items():
            entry = self._reference.register.get(source)
            allowed = entry.allowed_age if entry is not None else None
            live = editions.get(source)
            other_edition = live is not None and live.number != state.edition
            if other_edition or is_late(state.last_confirmed_at, allowed, now):
                late.add(source)
        return frozenset(late)

    def _found(
        self,
        place: Place,
        module_rows: list[TopicRows],
        editions: Mapping[str, Edition],
        crossed_border: bool,
        states: Mapping[str, SourceState] | None,
        late: frozenset[str],
    ) -> Found:
        rows = [*module_rows, *pending_topic_rows(self._reference.registry)]
        records = self._records(place, rows, editions, _neighbourhood_name(module_rows), late)
        area = PostcodeArea(
            postcodes=(place.postcode,),
            unknown_postcodes=(),
            records=tuple(area_record(record) for record in records),
            nations={place.postcode: "england"},
        )
        return Found(
            postcode=place.postcode,
            place=_place(place),
            sources=_sources(records, editions, states or {}, late),
            result=postcode_result(
                self._reference.registry,
                area,
                self._reference.priorities,
                place.postcode,
                # No council series is loaded from a real source yet, so the rent caption is a gap.
                CouncilArea((), (), (), ()),
                crosses_border=crossed_border,
            ),
            records=records,
        )

    def _records(
        self,
        place: Place,
        rows: list[TopicRows],
        editions: Mapping[str, Edition],
        neighbourhood_name: str | None,
        late: frozenset[str],
    ) -> list[dict[str, Any]]:
        """Records for every topic. A topic whose rows cannot be turned into records (any
        exception, not only bad published data) is built again as `source-failed`: it fails
        alone."""
        reference, today = self._reference, self._today()
        grouped: dict[str, list[TopicRows]] = {}
        for read in rows:
            grouped.setdefault(read.topic, []).append(read)
        records: list[dict[str, Any]] = []
        for group in grouped.values():
            built: list[dict[str, Any]] | None
            try:
                built = build_records(
                    place,
                    group,
                    reference.register,
                    editions,
                    reference.wording,
                    checked_on=today,
                    neighbourhood_name=neighbourhood_name,
                    late_sources=late,
                    subtype_names=reference.registry.subtype_names,
                )
            except Exception:
                built = None
            if built is None:
                failed = [
                    TopicRows(r.topic, r.source_id, "source-failed", (), r.subtype) for r in group
                ]
                built = build_records(
                    place,
                    failed,
                    reference.register,
                    editions,
                    reference.wording,
                    checked_on=today,
                    neighbourhood_name=neighbourhood_name,
                    subtype_names=reference.registry.subtype_names,
                )
            records += built
        order = {topic: index for index, topic in enumerate(RECORD_TOPIC_ORDER)}
        return sorted(records, key=lambda record: order[record["topic"]])


def _not_found_answer(result: PostcodeResult) -> AreaAnswer | None:
    """The answer for every lookup outcome but `found`; `None` for `found`."""
    match result.outcome:
        case "unknown" | "not-a-postcode":
            return NotFound()
        case "retired":
            if result.retired_on is None:
                raise PostcodeLookupFailed("postcode lookup failed")
            return Retired(retired_on=result.retired_on)
        case "no-location":
            return NoLocation()
        case "not-covered-ni" | "not-covered-nation" | "not-covered-crown-dependency":
            if result.nation is None or (result.nation == "crown-dependency") != (
                result.place is not None
            ):
                # A Crown dependency without its place (or a place beside another nation) is a
                # fault, never a guess (rule 7).
                raise PostcodeLookupFailed("postcode lookup failed")
            return NotCovered(nation=result.nation, place=result.place)
        case "found":
            return None
    raise PostcodeLookupFailed("postcode lookup failed")  # an outcome this match misses


def _neighbourhood_name(rows: Sequence[TopicRows]) -> str | None:
    """The LSOA's published name, from the deprivation read, for the neighbourhood level of a
    topic with no module yet; none when that read did not name exactly one."""
    for row in rows:
        if row.topic == "deprivation-rank" and row.status == "covered":
            names = {r[0] for r in row.rows if r[0]}
            return names.pop() if len(names) == 1 else None
    return None


def _place_of(result: PostcodeResult) -> Place:
    unusable = False
    place: Place | None = None
    try:
        place = Place.from_lookup(result)
    except ValueError:
        unusable = True  # a found postcode without its point or codes: a fault, never a gap
    if unusable or place is None:
        raise PostcodeLookupFailed("postcode lookup failed")
    return place


def _place(place: Place) -> dict[str, Any]:
    """The header: the council's name from ONSPD's own council names file (loaded with the
    postcode directory edition, so one edition, one source), with ONSPD's own code. A council the
    edition does not name has a null name, never its code (rule 7), and then so is the council,
    whose contract needs both."""
    if place.council_name is None:
        return {"name": None, "council": None}
    return {
        "name": place.council_name,
        "council": {"code": place.council, "name": place.council_name},
    }


def _sources(
    records: Sequence[Mapping[str, Any]],
    editions: Mapping[str, Edition],
    states: Mapping[str, SourceState],
    late: frozenset[str],
) -> list[dict[str, Any]]:
    """One entry per source the records use, by source id. A source whose records all failed is
    `unavailable` with no edition date, no confirmation and no freshness. Any other source is
    `cached`, with the day the pipeline last confirmed it (UTC) and `late` when it is past its
    allowed age at this request, else `fresh` (a source the state file does not list cannot be
    shown, so it is unavailable)."""
    failed: dict[str, bool] = {}
    for record in records:
        source = record["sourceId"]
        failed[source] = failed.get(source, True) and record["status"] == "source-failed"
    entries = []
    for source in sorted(failed):
        edition, state = editions.get(source), states.get(source)
        on = confirmed = freshness = None
        if not failed[source] and edition is not None and state is not None:
            on = (edition.publisher_date or edition.fetched_on).isoformat()
            if state.last_confirmed_at is not None:
                confirmed = state.last_confirmed_at.astimezone(UTC).date().isoformat()
            freshness = "late" if source in late else "fresh"
        entries.append(
            {
                "sourceId": source,
                "provenance": "cached" if freshness is not None else "unavailable",
                "editionDate": on,
                "confirmedOn": confirmed,
                "freshness": freshness,
            }
        )
    return entries
