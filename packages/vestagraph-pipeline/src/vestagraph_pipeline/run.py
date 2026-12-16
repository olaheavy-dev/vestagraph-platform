"""Run one source from fetch to live (decisions 0061 and 0062, plan Task 5).

Steps: refuse a source that is not cleared; then, holding the source's lock from start to
finish, fetch to a temporary file, compare its hash with the live and rejected editions, store
the raw file, tidy, load a candidate edition, run the checks and switch it live. The lock is
taken before the fetch (Codex P1 on #538: a stalled run that downloaded an older publication
must not load it after a newer run went live) and is one hold across the whole run (it is
re-entrant, so the functions take it again), so the row-change check compares with the
edition that is live at the switch. A fetch error is recorded under the lock too.

Nothing here writes a value or a URL into an error or a log: `last_failure` holds a fixed
code, plus an adapter's `TidyError` reason, which an adapter must write without values.

Raw files: the three newest are kept (`PRUNE_KEEP`). The prune runs after a new file is
stored, so three new downloads in a row that fail tidying or checks can remove the live
edition's raw file. Storing bytes again prunes too, so at most three files stay. That is
accepted: the live edition is its own table, and a repeat of the
live bytes only needs the hash recorded on the edition, not the file.
"""

import contextlib
import tempfile
from collections.abc import Iterator, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import date, datetime
from pathlib import Path
from typing import Any, Literal, Protocol

from psycopg import sql
from psycopg.types.json import Jsonb

from vestagraph_pipeline.checks import run_checks
from vestagraph_pipeline.editions import (
    Connection,
    EditionLoadError,
    load_candidate,
    source_lock,
    switch_live,
)
from vestagraph_pipeline.identifiers import qualified_table
from vestagraph_pipeline.raw_store import RawStore, file_sha256
from vestagraph_pipeline.register import SourceRecord, require_cleared

PRUNE_KEEP = 3
_REASON_LIMIT = 200
_SUPERSEDED_DETAIL = "a newer run found this candidate unfinished"

RunOutcome = Literal["unchanged", "live", "rejected-content", "failed"]


class TidyError(Exception):
    """The raw file could not be made into rows. The reason must not contain a value."""


class FetchError(Exception):
    """The download failed. The message is never stored (it could hold a URL)."""


@dataclass(frozen=True)
class TidyResult:
    """What `tidy` returns.

    `column_types` maps a column name to a database type from `editions.COLUMN_TYPES` (decision
    BE-54: the adapter declares them). A column not named is `text`. A value that does not parse
    as its column's type fails the load (`load-error:22P02`) inside `load_candidate`'s
    transaction, so no edition is left behind.

    `unique_columns` gets one UNIQUE index and each of `index_columns` a plain index, made after
    the rows load, in the same transaction. A repeated unique value fails the load
    (`load-error:23505`) and leaves nothing behind.
    """

    columns: Sequence[str]
    rows: Iterator[tuple[Any, ...]]
    publisher_date: date | None
    column_types: Mapping[str, str] = field(default_factory=dict)
    unique_columns: Sequence[str] = ()
    index_columns: Sequence[str] = ()
    # Where the raw file came from, when the adapter knows it (OpenStreetMap: the run id and
    # commit). Stored on the edition as `run_ref`; never a URL or a secret.
    run_ref: str | None = None


class Adapter(Protocol):
    """`fetch` must raise `FetchError` for any download failure (not an `httpx` or `OSError`).

    Any other exception is still recorded, as `unexpected-error`, and then re-raised.
    """

    def fetch(self, dest: Path) -> None: ...

    def tidy(self, raw: Path) -> TidyResult: ...


def _set_state(
    conn: Connection,
    source: str,
    *,
    ok: bool,
    failure: str | None,
    confirmed_at: datetime | None,
) -> None:
    """Write the source's state row.

    A `None` confirmed time leaves the old one, and an older one never replaces a newer one
    (PostgreSQL's `greatest` ignores NULLs), so a slow run that waited for the lock cannot move
    the last-confirmed time backwards.
    """
    conn.execute(
        "INSERT INTO area.source_state (source, last_confirmed_at, last_run_ok, last_failure) "
        "VALUES (%s, %s, %s, %s) ON CONFLICT (source) DO UPDATE SET "
        "last_confirmed_at = greatest(EXCLUDED.last_confirmed_at, "
        "area.source_state.last_confirmed_at), "
        "last_run_ok = EXCLUDED.last_run_ok, last_failure = EXCLUDED.last_failure",
        (source, confirmed_at, ok, failure),
    )


def _fail(conn: Connection, source: str, failure: str) -> RunOutcome:
    _set_state(conn, source, ok=False, failure=failure[:_REASON_LIMIT], confirmed_at=None)
    return "failed"


def _supersede_candidates(conn: Connection, source: str) -> None:
    """A candidate left by a run that died is marked failed and its table dropped.

    Nothing else reads a candidate, and `switch_live` refuses one older than the live edition,
    so a leftover can never go live later by mistake. Its `editions` row stays as history.
    """
    rows = conn.execute(
        "SELECT edition FROM area.editions WHERE source = %s AND status = 'candidate'", (source,)
    ).fetchall()
    superseded = Jsonb([{"name": "superseded", "passed": False, "detail": _SUPERSEDED_DETAIL}])
    for (edition,) in rows:
        # One transaction, so a crash never leaves a `failed` row whose table nothing drops.
        with conn.transaction():
            conn.execute(
                "UPDATE area.editions SET status = 'failed', checks = %s "
                "WHERE source = %s AND edition = %s",
                (superseded, source, edition),
            )
            conn.execute(
                sql.SQL("DROP TABLE IF EXISTS {}").format(qualified_table(source, edition))
            )


def _has_status(conn: Connection, source: str, sha256: str, status: str) -> bool:
    row = conn.execute(
        "SELECT 1 FROM area.editions WHERE source = %s AND raw_sha256 = %s AND status = %s",
        (source, sha256, status),
    ).fetchone()
    return row is not None


def _store_again(store: RawStore, record: SourceRecord, raw: Path) -> None:
    """Store bytes an edition already has, so they count as the newest raw file.

    A big source keeps its raw file only until its edition is live (5b design), and these bytes
    already went live once, so a big source's file is not stored again.
    """
    if not record.big_source:
        store.put_file(record.id, raw)
        store.prune(record.id, PRUNE_KEEP)


def run_source(
    conn: Connection,
    store: RawStore,
    record: SourceRecord,
    adapter: Adapter,
    now: datetime,
) -> RunOutcome:
    require_cleared(record)
    if now.tzinfo is None:
        # A naive time would be read in the database session's time zone, silently shifted.
        raise ValueError("now must carry a time zone")
    source = record.id
    try:
        # The lock comes first and covers the fetch: a run that stalled while downloading an
        # older publication cannot load it after a newer run has gone live.
        with (
            source_lock(conn, source),
            tempfile.TemporaryDirectory(prefix="vestagraph-fetch-") as directory,
        ):
            raw = Path(directory) / "raw"
            try:
                adapter.fetch(raw)
            except FetchError:
                return _fail(conn, source, "fetch-error")
            sha256 = file_sha256(raw)
            return _run_locked(conn, store, record, adapter, now, raw, sha256)
    except Exception:
        # Record it so the source stops reading as fresh, then let the original go up. The
        # record is best effort: its own failure must not hide the original, and no message
        # or value is stored.
        with contextlib.suppress(Exception):
            _fail(conn, source, "unexpected-error")
        raise


def _run_locked(
    conn: Connection,
    store: RawStore,
    record: SourceRecord,
    adapter: Adapter,
    now: datetime,
    raw: Path,
    sha256: str,
) -> RunOutcome:
    source = record.id
    _supersede_candidates(conn, source)

    if _has_status(conn, source, sha256, "live"):
        _store_again(store, record, raw)
        _set_state(conn, source, ok=True, failure=None, confirmed_at=now)
        return "unchanged"

    if _has_status(conn, source, sha256, "rejected"):
        _store_again(store, record, raw)
        marker = f"rejected-content:{sha256}"
        row = conn.execute(
            "SELECT last_failure FROM area.source_state WHERE source = %s", (source,)
        ).fetchone()
        if row is not None and row[0] == marker:
            # Already alerted for these bytes: not a new failure, and not a confirmation.
            _set_state(conn, source, ok=True, failure=marker, confirmed_at=None)
        else:
            _set_state(conn, source, ok=False, failure=marker, confirmed_at=None)
        return "rejected-content"

    store.put_file(source, raw)
    store.prune(source, PRUNE_KEEP)
    try:
        tidied = adapter.tidy(raw)
        edition = load_candidate(
            conn,
            source,
            tidied.rows,
            tidied.columns,
            sha256,
            tidied.publisher_date,
            tidied.run_ref,
            column_types=tidied.column_types,
            unique_columns=tidied.unique_columns,
            index_columns=tidied.index_columns,
        )
    except TidyError as error:
        return _fail(conn, source, f"tidy-error: {error}")
    except EditionLoadError as error:
        return _fail(conn, source, f"load-error:{error.sqlstate}")

    if not all(result.passed for result in run_checks(conn, source, edition, record)):
        return _fail(conn, source, "checks-failed")
    switch_live(conn, source, edition, big_source=record.big_source)
    if record.big_source:
        store.drop_after_live(source, sha256)
    _set_state(conn, source, ok=True, failure=None, confirmed_at=now)
    return "live"
