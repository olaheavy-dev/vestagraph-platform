"""Freshness of each source and the state file (decisions 0061 and 0070, DA-40).

A source is `late` when more than its allowed age has passed since the pipeline last confirmed
it (a fetch whose content passed every check, or matched the live edition), counted from the
register's `allowedAge`, never from the publisher's date. `failing` means the last run failed
and wins over `late` in the one-word state, but it never hides lateness: `SourceStatus.late`
is always worked out too, and the state file carries it with the last-confirmed time, so the
API can also work lateness out per request (area-check real-data design). A source that was
never confirmed counts as late, never as fresh (rule 7).

Only `cleared` sources that have been live at least once are listed. The state file holds
source ids, states, edition numbers and dates, never a row value or a failure text.
"""

import json
import os
import re
import tempfile
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Literal

from vestagraph_pipeline.editions import Connection
from vestagraph_pipeline.register import SourceNotCleared, SourceRecord, require_cleared

State = Literal["fresh", "late", "failing"]

# The register schema allows years and months too, but they have no fixed length. Every
# allowed age in the register is in days (DA-40), so only weeks and days are read.
_DURATION = re.compile(r"^P(?=[0-9])(?:([0-9]+)W)?(?:([0-9]+)D)?$")


@dataclass(frozen=True)
class SourceStatus:
    state: State
    late: bool
    edition: int
    publisher_date: date | None
    last_confirmed_at: datetime | None


def parse_allowed_age(text: str) -> timedelta:
    match = _DURATION.match(text)
    if match is None:
        raise ValueError("allowed age must be an ISO 8601 duration in weeks and days, like P45D")
    weeks, days = match.groups()
    return timedelta(weeks=int(weeks or 0), days=int(days or 0))


def source_states(
    conn: Connection, register: Mapping[str, SourceRecord], now: datetime
) -> dict[str, SourceStatus]:
    """The status of every cleared source that has been live at least once."""
    if now.tzinfo is None:
        raise ValueError("now must carry a time zone")
    rows = conn.execute(
        "SELECT e.source, e.edition, e.publisher_date, s.last_confirmed_at, s.last_run_ok "
        "FROM area.editions e LEFT JOIN area.source_state s ON s.source = e.source "
        "WHERE e.status = 'live' ORDER BY e.source"
    ).fetchall()
    result: dict[str, SourceStatus] = {}
    for source, edition, publisher_date, confirmed, run_ok in rows:
        record = register.get(source)
        if record is None:
            continue
        try:
            require_cleared(record)
        except SourceNotCleared:
            continue
        # Both in UTC first: Python subtracts two times that share a tzinfo by their wall
        # clocks, which is an hour out across a clock change (say both in Europe/London).
        try:
            allowed = parse_allowed_age(record.allowed_age)
        except ValueError:
            allowed = None  # an unreadable allowed age makes this source late, never fresh
        late = (
            confirmed is None
            or allowed is None
            or now.astimezone(UTC) - confirmed.astimezone(UTC) > allowed
        )
        state: State = "failing" if run_ok is False else ("late" if late else "fresh")
        result[source] = SourceStatus(state, late, int(edition), publisher_date, confirmed)
    return result


def freshness(
    conn: Connection, register: Mapping[str, SourceRecord], now: datetime
) -> dict[str, State]:
    return {s: status.state for s, status in source_states(conn, register, now).items()}


def write_state_file(path: Path, states: Mapping[str, SourceStatus]) -> None:
    """Write the state file atomically: a reader sees the old file or the new one, never half."""
    document = {
        source: {
            "state": status.state,
            "late": status.late,
            "edition": status.edition,
            "publisherDate": status.publisher_date.isoformat() if status.publisher_date else None,
            "lastConfirmedAt": (
                status.last_confirmed_at.isoformat() if status.last_confirmed_at else None
            ),
        }
        for source, status in sorted(states.items())
    }
    handle, temporary = tempfile.mkstemp(dir=path.parent, prefix=f".{path.name}.")
    try:
        with os.fdopen(handle, "w", encoding="utf-8") as out:
            json.dump(document, out, indent=2)
            out.write("\n")
            out.flush()
            os.fsync(out.fileno())  # on disk before the rename, so a crash never leaves it short
        Path(temporary).chmod(0o644)
        os.replace(temporary, path)
    except BaseException:
        Path(temporary).unlink(missing_ok=True)
        raise
