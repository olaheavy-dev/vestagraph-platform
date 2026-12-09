"""Run one source from fetch to live (decisions 0061 and 0062, plan Task 5).

Steps: refuse a source that is not cleared; fetch to a temporary file; store the raw file;
then, holding the source's lock from start to finish, compare its hash with the live and
rejected editions, tidy, load a candidate edition, run the checks and switch it live. The
lock is one hold across load, checks and switch (it is re-entrant, so the functions take it
again), so the row-change check compares with the edition that is live at the switch.

Nothing here writes a value or a URL into an error or a log: `last_failure` holds a fixed
code, plus an adapter's `TidyError` reason, which an adapter must write without values.

Raw files: the three newest are kept (`PRUNE_KEEP`). The prune runs after a new file is
stored, so three rejected downloads in a row can remove the live edition's raw file. That is
accepted: the live edition is its own table, and a repeat of the live bytes only needs the
hash recorded on the edition, not the file.
"""

import tempfile
from collections.abc import Iterator, Sequence
from dataclasses import dataclass
from datetime import date, datetime
from pathlib import Path
from typing import Any, Literal, Protocol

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

RunOutcome = Literal["unchanged", "live", "rejected-content", "failed"]


class TidyError(Exception):
    """The raw file could not be made into rows. The reason must not contain a value."""


class FetchError(Exception):
    """The download failed. The message is never stored (it could hold a URL)."""


@dataclass(frozen=True)
class TidyResult:
    columns: Sequence[str]
    rows: Iterator[tuple[Any, ...]]
    publisher_date: date | None


class Adapter(Protocol):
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
    """Write the source's state row; a `None` confirmed time leaves the old one."""
    conn.execute(
        "INSERT INTO area.source_state (source, last_confirmed_at, last_run_ok, last_failure) "
        "VALUES (%s, %s, %s, %s) ON CONFLICT (source) DO UPDATE SET "
        "last_confirmed_at = coalesce(EXCLUDED.last_confirmed_at, "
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
    for (edition,) in rows:
        conn.execute(
            "UPDATE area.editions SET status = 'failed', checks = %s::jsonb "
            "WHERE source = %s AND edition = %s",
            (
                '[{"name": "superseded", "passed": false, '
                '"detail": "a newer run found this candidate unfinished"}]',
                source,
                edition,
            ),
        )
        conn.execute(f"DROP TABLE IF EXISTS {qualified_table(source, edition).as_string(conn)}")


def _has_status(conn: Connection, source: str, sha256: str, status: str) -> bool:
    row = conn.execute(
        "SELECT 1 FROM area.editions WHERE source = %s AND raw_sha256 = %s AND status = %s",
        (source, sha256, status),
    ).fetchone()
    return row is not None


def run_source(
    conn: Connection,
    store: RawStore,
    record: SourceRecord,
    adapter: Adapter,
    now: datetime,
) -> RunOutcome:
    require_cleared(record)
    source = record.id
    with tempfile.TemporaryDirectory(prefix="vestagraph-fetch-") as directory:
        raw = Path(directory) / "raw"
        try:
            adapter.fetch(raw)
        except FetchError:
            return _fail(conn, source, "fetch-error")
        sha256 = file_sha256(raw)
        with source_lock(conn, source):
            return _run_locked(conn, store, record, adapter, now, raw, sha256)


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
        store.put_file(source, raw)
        _set_state(conn, source, ok=True, failure=None, confirmed_at=now)
        return "unchanged"

    if _has_status(conn, source, sha256, "rejected"):
        store.put_file(source, raw)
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
            None,
        )
    except TidyError as error:
        return _fail(conn, source, f"tidy-error: {error}")
    except EditionLoadError as error:
        return _fail(conn, source, f"load-error: {str(error)[-30:]}")

    if not all(result.passed for result in run_checks(conn, source, edition, record)):
        return _fail(conn, source, "checks-failed")
    switch_live(conn, source, edition, big_source=record.big_source)
    if record.big_source:
        store.drop_after_live(source, sha256)
    _set_state(conn, source, ok=True, failure=None, confirmed_at=now)
    return "live"
