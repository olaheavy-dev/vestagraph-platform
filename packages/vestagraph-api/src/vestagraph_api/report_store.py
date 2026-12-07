"""The state behind Report a problem (BE-50): what a report may name, the daily counts, the overall
cap and the proofs already used. All of it is in memory and is lost on a restart, until the database
exists (founder, 5 Dec 2026: "Build now, counts in memory").

Nothing here sees a person: no postcode, address, time of day, free text or client key is taken or
kept (decision 0014). A count is one integer for a day, a source, a topic, a council and a reason.
No I/O except ``read_record_sources``.
"""

from __future__ import annotations

import json
from collections import deque
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from datetime import date, timedelta
from pathlib import Path
from typing import Literal

from vestagraph_area.records import AreaRecord, PostcodeArea, Registry, records_of

Reason = Literal["wrong", "out-of-date", "missing-something"]

# The counts contract (problem-report-counts): "Retention is 90 days" (REPORT-28).
RETENTION_DAYS = 90


@dataclass(frozen=True, slots=True)
class ReportKey:
    """What a report names. ``record_id`` is the source's own identifier for a place, or None;
    no record in our data carries one yet (#349), so every key in the index has None.
    ``council`` is None where our data holds no council code for the area (never guessed)."""

    source: str
    topic: str
    record_id: str | None
    council: str | None


def read_record_sources(path: Path) -> dict[str, str]:
    """The record topic to source key table (``data/record-sources.json``)."""
    document = json.loads(path.read_text(encoding="utf-8"))
    sources: dict[str, str] = document["sources"]
    return sources


def _council_code(registry_records: Sequence[AreaRecord]) -> str | None:
    """The postcode's council: the council code of its council-rent record, but only when some
    record names a local authority and the code is not empty; otherwise None, never guessed. The
    same rule as the web app's councilOf in frontend/src/lib/area/view.ts."""
    if not any(record.council_name for record in registry_records):
        return None
    for record in registry_records:
        if record.topic == "council-rent" and record.value is not None:
            code = record.value.get("councilCode")
            if isinstance(code, str) and code != "":
                return code
    return None


def build_index(
    registry: Registry, area: PostcodeArea, sources: Mapping[str, str]
) -> frozenset[ReportKey]:
    """Every report the API accepts (REPORT-31): for each English postcode, each counted topic
    and each record of that topic (status does not matter: a gap is reportable, REPORT-10), the
    key (source, topic, no record id, the postcode's council)."""
    keys: set[ReportKey] = set()
    for postcode in area.postcodes:
        if area.nations.get(postcode) != "england":
            continue
        records = [r for r in area.records if r.postcode == postcode]
        council = _council_code(records)
        for topic in registry.topics:
            if not topic.counted:
                continue
            for record in records_of(topic, records):
                keys.add(ReportKey(sources[record.topic], topic.key, None, council))
    return frozenset(keys)


class ReportCounts:
    """One integer per (day, source, topic, council, reason). The day comes from the clock, never
    from the caller, so a client cannot back-date a count (REPORT-20)."""

    def __init__(self, clock: Callable[[], date]) -> None:
        self._clock = clock
        self._counts: dict[tuple[date, str, str, str | None, str], int] = {}
        self._written: set[date] = set()

    def add(self, key: ReportKey, reason: Reason) -> None:
        if key.record_id is not None:
            # A fact count also needs the record's kind, which nothing supplies yet (#349).
            message = "A count with a record id is not supported until records carry one (#349)."
            raise ValueError(message)
        today = self._clock()
        oldest = today - timedelta(days=RETENTION_DAYS)
        self._counts = {k: v for k, v in self._counts.items() if k[0] >= oldest}
        self._written &= {k[0] for k in self._counts}
        slot = (today, key.source, key.topic, key.council, reason)
        self._counts[slot] = self._counts.get(slot, 0) + 1

    @staticmethod
    def _entry(slot: tuple[date, str, str, str | None, str], count: int) -> dict[str, object]:
        day, source, topic, council, reason = slot
        entry: dict[str, object] = {
            "date": day.isoformat(),
            "source": source,
            "reason": reason,
            "count": count,
            "topic": topic,
        }
        if council is not None:
            entry["localAuthority"] = council
        return entry

    def _sorted(self, days: set[date] | None = None) -> list[dict[str, object]]:
        slots = sorted(
            (s for s in self._counts if days is None or s[0] in days),
            key=lambda s: (s[0], s[1], s[2], s[3] or "", s[4]),
        )
        return [self._entry(slot, self._counts[slot]) for slot in slots]

    def export(self) -> list[dict[str, object]]:
        """The counts in the shape of the counts contract (problem-report-counts)."""
        return self._sorted()

    def take_finished_days(self, *, include_today: bool = False) -> list[dict[str, object]]:
        """The counts of days that are over (with ``include_today``, the open day too, for the
        shutdown), each day once: a day returned here is not returned again."""
        today = self._clock()
        days = {
            k[0]
            for k in self._counts
            if k[0] not in self._written and (k[0] < today or include_today)
        }
        self._written |= days
        return self._sorted(days)


class OverallCap:
    """At most ``limit`` reports in any ``window_seconds`` for the whole site (the API never sees a
    person's address, so this is a site-wide ceiling, not a per-person limit)."""

    def __init__(self, limit: int, window_seconds: int, clock: Callable[[], float]) -> None:
        self._limit = limit
        self._window = window_seconds
        self._clock = clock
        self._attempts: deque[float] = deque()

    def _forget_old(self) -> float:
        now = self._clock()
        while self._attempts and self._attempts[0] <= now - self._window:
            self._attempts.popleft()
        return now

    def has_room(self) -> bool:
        """Whether another attempt would be allowed; records nothing."""
        self._forget_old()
        return len(self._attempts) < self._limit

    def record(self) -> None:
        self._attempts.append(self._forget_old())

    def allow(self) -> bool:
        """Records an attempt and says True when there was room."""
        if not self.has_room():
            return False
        self.record()
        return True


class UsedProofs:
    """Signatures of challenges already used, kept until they expire, so a proof is used once."""

    def __init__(self, clock: Callable[[], float]) -> None:
        self._clock = clock
        self._expires: dict[str, float] = {}

    def use(self, signature: str, expires_at: float) -> bool:
        """True the first time a signature is used; False while it is remembered."""
        now = self._clock()
        self._expires = {s: e for s, e in self._expires.items() if e > now}
        if signature in self._expires:
            return False
        self._expires[signature] = expires_at
        return True

    def __len__(self) -> int:
        return len(self._expires)
