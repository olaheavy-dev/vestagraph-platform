"""The anonymous no-data counter (batch 3, R8; decision 0014 allows "how often a source has no
data"; design, "Missing, late and failed sources").

One integer per day, source and reason (`unknown-code` or `force-missing`). No postcode, no area
code, no point, and no time finer than the day: `count` takes only a source id and a reason, so
nothing else can reach it. It lives in the API's memory, and a finished day's counts are written
to the API's log once, as Report a problem's counts are (`report_store.ReportCounts`, 0069
Assessment 3), so a check still writes nothing to Neon. A restart loses the open day's counts, as
Report a problem's do, except that `flush(include_today=True)` at shutdown writes them first.

The day comes from the clock, never from the caller. A finished day is written when the next count
arrives on a later day, or at shutdown; each day is written once.
"""

from __future__ import annotations

import logging
import threading
from collections.abc import Callable, Sequence
from datetime import date
from typing import Any

from vestagraph_area_read.topics import NoDataReason

Written = Callable[[Sequence[dict[str, Any]]], None]

_log = logging.getLogger(__name__)


def _log_counts(counts: Sequence[dict[str, Any]]) -> None:
    _log.info("no_data_counts counts=%s", list(counts))


class DailyNoDataCounter:
    def __init__(self, clock: Callable[[], date], write: Written = _log_counts) -> None:
        self._clock = clock
        self._write = write
        self._counts: dict[tuple[date, str, str], int] = {}
        self._written: set[date] = set()
        self._lock = threading.Lock()  # the route runs in FastAPI's thread pool

    def count(self, source_id: str, reason: NoDataReason) -> None:
        with self._lock:
            finished = self._take(include_today=False)
            slot = (self._clock(), source_id, reason)
            self._counts[slot] = self._counts.get(slot, 0) + 1
        if finished:
            self._write(finished)

    def flush(self, *, include_today: bool = False) -> None:
        """Write the finished days' counts that were not written yet (with `include_today`, the
        open day too, for shutdown), each day once."""
        with self._lock:
            finished = self._take(include_today=include_today)
        if finished:
            self._write(finished)

    def _take(self, *, include_today: bool) -> list[dict[str, Any]]:
        today = self._clock()
        days = {
            slot[0]
            for slot in self._counts
            if slot[0] not in self._written and (slot[0] < today or include_today)
        }
        self._written |= days
        slots = sorted(s for s in self._counts if s[0] in days)
        return [
            {"date": day.isoformat(), "source": source, "reason": reason, "count": self._counts[s]}
            for s in slots
            for day, source, reason in [s]
        ]
