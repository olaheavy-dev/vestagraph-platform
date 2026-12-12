"""Numbered edition tables, the `_current` view and switching it (decisions 0061 and 0062).

Each load makes a new table `area.<source>_e<n>`. Nothing reads it until every check has passed
and `_make_live` points `area.<source>_current` at it. A roll-back is the same switch to an
older table. Every function that changes a source runs inside `source_lock`, so two runs on one
source (an overlap, a retry, a roll-back) never collide.

The functions take a psycopg connection in autocommit mode (the direct connection, never the
pooled one: session-level advisory locks do not survive a transaction-mode pooler). Each
function opens its own transaction where it needs one.

Errors never carry a statement parameter or a row value: PostgreSQL's own message can repeat a
bad value, so database errors while loading are re-raised as `EditionLoadError` with the
SQLSTATE code only, raised outside the `except` block so no original stays on `__context__`.
"""

from collections.abc import Iterable, Iterator, Mapping, Sequence
from contextlib import contextmanager
from datetime import date
from typing import Any, Literal

import psycopg
from psycopg import sql
from psycopg.types.json import Jsonb

from vestagraph_pipeline.identifiers import (
    AREA_READER_ROLE,
    column_name,
    index_name,
    qualified_table,
    qualified_view,
)

# Postgres types an adapter may ask for. Anything else is refused, so a type never comes from
# free text.
COLUMN_TYPES = frozenset(
    {
        "text",
        "integer",
        "bigint",
        "double precision",
        "numeric",
        "boolean",
        "date",
        "timestamptz",
    }
)
# The view adds this column; a source table may not have one of its own.
EDITION_COLUMN = "edition"
# Editions that passed every check; only these are counted and pruned (never a candidate).
_PASSED_STATUSES = ("live", "retired", "rejected")

Connection = psycopg.Connection[Any]


class EditionError(Exception):
    """Base class for refusals in this module."""


class EditionNotPassed(EditionError):  # noqa: N818
    """The edition's checks did not all pass (or never ran), so it may not go live."""


class EditionStateError(EditionError):
    """The edition is not in the state the operation needs (or no longer exists)."""


class EditionLoadError(EditionError):
    """The database refused the rows. The message has only the SQLSTATE, never a value."""

    def __init__(self, sqlstate: str) -> None:
        super().__init__(f"the database refused the rows (SQLSTATE {sqlstate})")
        self.sqlstate = sqlstate


@contextmanager
def source_lock(conn: Connection, source: str) -> Iterator[None]:
    """Hold a session-level advisory lock for one source; the second caller waits.

    Taking it again on the same connection is allowed (PostgreSQL counts the holds), so the
    functions below take it themselves and a caller may wrap several of them in one hold.
    """
    qualified_view(source)  # refuses an id that does not match the register's pattern
    if not conn.autocommit:
        raise ValueError("the pipeline's connection must be in autocommit mode")
    key = f"vestagraph-pipeline:{source}"
    conn.execute("SELECT pg_advisory_lock(hashtextextended(%s, 0))", (key,))
    try:
        yield
    finally:
        conn.execute("SELECT pg_advisory_unlock(hashtextextended(%s, 0))", (key,))


def _status(conn: Connection, source: str, edition: int) -> str | None:
    row = conn.execute(
        "SELECT status FROM area.editions WHERE source = %s AND edition = %s", (source, edition)
    ).fetchone()
    return None if row is None else str(row[0])


def _table_exists(conn: Connection, source: str, edition: int) -> bool:
    query = sql.SQL("SELECT to_regclass({})").format(
        sql.Literal(qualified_table(source, edition).as_string(conn))
    )
    return conn.execute(query).fetchone() != (None,)


def load_candidate(
    conn: Connection,
    source: str,
    rows: Iterable[tuple[Any, ...]],
    columns: Sequence[str],
    raw_sha256: str,
    publisher_date: date | None,
    run_ref: str | None,
    *,
    column_types: Mapping[str, str] | None = None,
    unique_columns: Sequence[str] = (),
    index_columns: Sequence[str] = (),
) -> int:
    """Make the next edition's table, stream the rows into it and record it as a candidate.

    Columns are `text` unless `column_types` names a type from `COLUMN_TYPES`. A `None` in a row
    is stored as NULL, never as zero or an empty string (rule 7). Everything happens in one
    transaction: on any exception (a `TidyError` raised while rows stream in included) nothing is
    left behind. Returns the new edition number.

    After the COPY (faster than indexing while loading) it creates one UNIQUE index over
    `unique_columns` (a repeated value fails the load with SQLSTATE 23505 and leaves nothing) and
    one plain index per entry of `index_columns`. Index names are `<table>_uq` and
    `<table>_ix<n>`: deterministic, and at most 58 bytes (see `index_name`), under PostgreSQL's 63.
    """
    types = column_types or {}
    if EDITION_COLUMN in columns:
        raise ValueError(f"a source table may not have a column named {EDITION_COLUMN}")
    if len(set(columns)) != len(columns) or not columns:
        raise ValueError("columns must be a non-empty list without repeats")
    for name, kind in types.items():
        if name not in columns or kind not in COLUMN_TYPES:
            raise ValueError("column_types names an unknown column or an unsupported type")
    for name in (*unique_columns, *index_columns):
        if name not in columns:
            raise ValueError("an index names an unknown column")
    definitions = sql.SQL(", ").join(
        [sql.SQL("{} {}").format(column_name(c), sql.SQL(types.get(c, "text"))) for c in columns]
    )
    names = sql.SQL(", ").join([column_name(c) for c in columns])

    database_failure: str | None = None
    with source_lock(conn, source):
        last = conn.execute(
            "SELECT coalesce(max(edition), 0) FROM area.editions WHERE source = %s", (source,)
        ).fetchone()
        edition = (0 if last is None else int(last[0])) + 1
        try:
            with conn.transaction():
                conn.execute(
                    sql.SQL("CREATE TABLE {} ({})").format(
                        qualified_table(source, edition), definitions
                    )
                )
                count = 0
                with conn.cursor() as cursor:
                    copy_sql = sql.SQL("COPY {} ({}) FROM STDIN").format(
                        qualified_table(source, edition), names
                    )
                    with cursor.copy(copy_sql) as copy:
                        for row in rows:
                            copy.write_row(row)
                            count += 1
                table = qualified_table(source, edition)
                if unique_columns:
                    conn.execute(
                        sql.SQL("CREATE UNIQUE INDEX {} ON {} ({})").format(
                            index_name(source, edition, "uq"),
                            table,
                            sql.SQL(", ").join([column_name(c) for c in unique_columns]),
                        )
                    )
                for position, indexed in enumerate(index_columns):
                    conn.execute(
                        sql.SQL("CREATE INDEX {} ON {} ({})").format(
                            index_name(source, edition, f"ix{position}"),
                            table,
                            column_name(indexed),
                        )
                    )
                conn.execute(
                    "INSERT INTO area.editions (source, edition, fetched_at, publisher_date, "
                    "row_count, raw_sha256, run_ref, checks, status) "
                    "VALUES (%s, %s, now(), %s, %s, %s, %s, %s, 'candidate')",
                    (source, edition, publisher_date, count, raw_sha256, run_ref, Jsonb([])),
                )
        except psycopg.Error as error:
            database_failure = error.sqlstate or "unknown"
        if database_failure is None:
            return edition
    raise EditionLoadError(database_failure)


def _passed(conn: Connection, source: str, edition: int) -> bool:
    row = conn.execute(
        "SELECT checks FROM area.editions WHERE source = %s AND edition = %s", (source, edition)
    ).fetchone()
    checks = row[0] if row else []
    return bool(checks) and all(c["passed"] for c in checks)


def _require(
    conn: Connection, source: str, edition: int, allowed: str, *, needs_table: bool = True
) -> None:
    status = _status(conn, source, edition)
    if status is None:
        raise EditionStateError(f"{source} has no edition {edition}")
    if status == "failed" or not _passed(conn, source, edition):
        raise EditionNotPassed(f"edition {edition} of {source} did not pass every check")
    if status != allowed:
        raise EditionStateError(f"edition {edition} of {source} is {status}, not {allowed}")
    if needs_table and not _table_exists(conn, source, edition):
        raise EditionStateError(f"edition {edition} of {source} was pruned and cannot be used")


def _prune(conn: Connection, source: str, big_source: bool) -> None:
    keep = 2 if big_source else 3
    rows = conn.execute(
        "SELECT edition, status FROM area.editions WHERE source = %s "
        "AND status = ANY(%s) ORDER BY edition DESC",
        (source, list(_PASSED_STATUSES)),
    ).fetchall()
    kept = 0
    for edition, status in rows:
        if status == "live" or kept < keep:
            kept += 1
            continue
        conn.execute(sql.SQL("DROP TABLE IF EXISTS {}").format(qualified_table(source, edition)))


def _grant_view_to_reader(conn: Connection, source: str) -> None:
    """A dropped view loses its grants, so the read-only role's `SELECT` is given again each time
    the view is made (B2-3 review). Only the view is granted, never the edition table behind it.
    Where the role does not exist (a database the migrations have not reached), nothing is
    granted."""
    exists = conn.execute(
        "SELECT 1 FROM pg_roles WHERE rolname = %s", (AREA_READER_ROLE,)
    ).fetchone()
    if exists is not None:
        conn.execute(
            sql.SQL("GRANT SELECT ON {} TO {}").format(
                qualified_view(source), sql.Identifier(AREA_READER_ROLE)
            )
        )


def _make_live(
    conn: Connection,
    source: str,
    edition: int,
    replaced_status: Literal["retired", "rejected"],
    big_source: bool,
) -> None:
    """The one place that switches: view, statuses and pruning (the caller holds the lock)."""
    with conn.transaction():
        conn.execute(
            "UPDATE area.editions SET status = %s WHERE source = %s AND status = 'live'",
            (replaced_status, source),
        )
        conn.execute(
            "UPDATE area.editions SET status = 'live' WHERE source = %s AND edition = %s",
            (source, edition),
        )
        conn.execute(sql.SQL("DROP VIEW IF EXISTS {}").format(qualified_view(source)))
        conn.execute(
            sql.SQL("CREATE VIEW {} AS SELECT {}::integer AS {}, t.* FROM {} t").format(
                qualified_view(source),
                sql.Literal(edition),
                sql.Identifier(EDITION_COLUMN),
                qualified_table(source, edition),
            )
        )
        _grant_view_to_reader(conn, source)
    _prune(conn, source, big_source)


def _switch(
    conn: Connection,
    source: str,
    edition: int,
    allowed: str,
    replaced_status: Literal["retired", "rejected"],
    big_source: bool,
) -> None:
    with source_lock(conn, source):
        _require(conn, source, edition, allowed)
        if allowed == "candidate":
            # A candidate numbered below the live edition is older data (a crashed or slow run);
            # switching to it would quietly go backwards. A roll-back is the deliberate way.
            newer = conn.execute(
                "SELECT 1 FROM area.editions WHERE source = %s AND status = 'live' "
                "AND edition > %s",
                (source, edition),
            ).fetchone()
            if newer is not None:
                raise EditionStateError(
                    f"edition {edition} of {source} is older than the live edition"
                )
        _make_live(conn, source, edition, replaced_status, big_source)


def switch_live(conn: Connection, source: str, edition: int, *, big_source: bool) -> None:
    """Make a passed candidate live; the edition it replaces becomes `retired`."""
    _switch(conn, source, edition, "candidate", "retired", big_source)


def rollback(conn: Connection, source: str, to_edition: int, *, big_source: bool) -> None:
    """Go back to a retired edition; the one it replaces becomes `rejected`."""
    _switch(conn, source, to_edition, "retired", "rejected", big_source)


def restore_edition(conn: Connection, source: str, edition: int, *, big_source: bool) -> None:
    """The operator's deliberate undo of a roll-back; nothing automatic calls it.

    Only from `rejected`. The edition it replaces goes back to `retired`, so it can be rolled
    back to again.
    """
    _switch(conn, source, edition, "rejected", "retired", big_source)
