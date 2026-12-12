"""The pipeline's state file, read for each request (batch 3, R8; design, "Missing, late and failed
sources" and "About the data and `/healthz/data`").

The pipeline writes, for every cleared source that has been live, one entry: the one-word state
("fresh", "late" or "failing"), the live edition's number and publisher date, and when the pipeline
last confirmed the source. The API reads this file (path in `DATA_STATE_FILE`), never the database,
for states: the reader role cannot read `area.source_state`.

**Lateness is worked out per request**, from the last-confirmed time and the register's
`allowedAge`, not taken from the state file's word, which can be hours old. The rule is the
pipeline's own (`vestagraph_pipeline.freshness`): a source is late when MORE than its allowed age
has passed, and a source never confirmed, or with an allowed age that cannot be read, is late,
never fresh (rule 7). The one-word state is used for one thing only: the changelog's list is
trusted only when its state is "fresh" and the changelog is not late now
(`changelog.read_changelog_forces`).

The file is read again only when its size or modification time changes. A file that is missing,
unreadable, or not the shape written gives `None`: no source can be shown as confirmed, so every
topic reads "Not known right now" (rule 7). It holds source ids, states, edition numbers and dates
only, and nothing here logs or raises a message with a value from it.
"""

from __future__ import annotations

import json
import re
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Any

# The register allows years and months too, but they have no fixed length; every allowed age in the
# register is in weeks and days (the pipeline reads only these two as well).
_DURATION = re.compile(r"^P(?=[0-9])(?:([0-9]+)W)?(?:([0-9]+)D)?$")


@dataclass(frozen=True, slots=True)
class SourceState:
    """One source's entry in the state file."""

    state: str  # "fresh", "late" or "failing" as the pipeline last wrote it
    edition: int
    publisher_date: date | None
    last_confirmed_at: datetime | None


# What the store asks for each request: the sources' entries, or None when the file cannot be read.
StateProvider = Callable[[], Mapping[str, SourceState] | None]


def parse_allowed_age(text: str) -> timedelta | None:
    """An ISO 8601 duration in weeks and days ("P45D"); None when it is anything else."""
    match = _DURATION.match(text)
    if match is None:
        return None
    weeks, days = match.groups()
    return timedelta(weeks=int(weeks or 0), days=int(days or 0))


def is_late(
    last_confirmed_at: datetime | None, allowed_age: timedelta | None, now: datetime
) -> bool:
    """Late when more than the allowed age has passed since the last confirmation. Never
    confirmed, or no readable allowed age, is late. Both times go to UTC first: Python subtracts
    two times that share a `tzinfo` by their wall clocks, which is an hour out across a clock
    change."""
    if last_confirmed_at is None or allowed_age is None:
        return True
    return now.astimezone(UTC) - last_confirmed_at.astimezone(UTC) > allowed_age


def _aware(text: object) -> datetime | None:
    if text is None:
        return None
    if not isinstance(text, str):
        raise ValueError("a time is not text")
    moment = datetime.fromisoformat(text)
    if moment.tzinfo is None:
        raise ValueError("a time carries no time zone")
    return moment


def _entry(raw: Any) -> SourceState:
    if not isinstance(raw, dict):
        raise ValueError("an entry is not an object")
    state, edition, published = raw["state"], raw["edition"], raw["publisherDate"]
    if not isinstance(state, str) or isinstance(edition, bool) or not isinstance(edition, int):
        raise ValueError("an entry has a wrong state or edition")
    if published is not None and not isinstance(published, str):
        raise ValueError("a publisher date is not text")
    return SourceState(
        state,
        edition,
        date.fromisoformat(published) if published is not None else None,
        _aware(raw["lastConfirmedAt"]),
    )


def parse_state_text(text: str) -> dict[str, SourceState] | None:
    """The file's entries, or None when it is not the shape the pipeline writes."""
    try:
        document = json.loads(text)
        if not isinstance(document, dict):
            return None
        return {str(source): _entry(raw) for source, raw in document.items()}
    except ValueError, KeyError, TypeError:
        return None


class StateFile:
    """A `StateProvider` over the file at `path` (None: no file configured, so none can be read)."""

    def __init__(self, path: Path | None) -> None:
        self._path = path
        self._seen: tuple[int, int] | None = None
        self._states: dict[str, SourceState] | None = None

    def __call__(self) -> Mapping[str, SourceState] | None:
        if self._path is None:
            return None
        try:
            stat = self._path.stat()
            marker = (stat.st_mtime_ns, stat.st_size)
            if marker != self._seen:
                self._states = parse_state_text(self._path.read_text(encoding="utf-8"))
                self._seen = marker
        except OSError, UnicodeDecodeError:
            self._seen, self._states = None, None
        return self._states
