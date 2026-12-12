"""The database store: the postcode lookup (batch 3, R5).

It answers what the postcode alone decides: not found, not covered, retired, no location. The
topics come in R6 and the found answer in R7, so a found postcode raises `NotImplementedError`
here rather than answer with made-up facts (rule 7); the API refuses to start with
`AREA_DATA_SOURCE=database` until R7 lands, so no request reaches that line.

A found postcode gives the later tasks its own grid point (integers, as the database holds them,
BE-54) and its council, LSOA and police force codes, on `PostcodeResult` from `lookup`. These are
not the design's "border inputs" (the live non-England postcode points inside the largest search
box, which `crosses_border` needs): that query comes in R7.

Privacy (decisions 0014 and 0046): the typed postcode is bound as text by `lookup_postcode`; it
reaches no log line, no SQL text and no exception. A failure to connect or to query raises the
fixed-message `PostcodeLookupFailed` from outside the `except` block, so no cause or context
carries anything.
"""

from __future__ import annotations

from collections.abc import Callable
from contextlib import AbstractContextManager
from typing import Any

import psycopg

from vestagraph_area_read.postcodes import PostcodeLookupFailed, PostcodeResult, lookup_postcode
from vestagraph_area_read.store import AreaAnswer, NoLocation, NotCovered, NotFound, Retired

ConnectionFactory = Callable[[], AbstractContextManager[psycopg.Connection[Any]]]


class DatabaseAreaStore:
    """Reads the live editions through a connection factory (a pool's `connection`, for example)."""

    def __init__(self, connect: ConnectionFactory) -> None:
        self._connect = connect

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
        result = self.lookup(typed)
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
                if result.nation is None:
                    raise PostcodeLookupFailed("postcode lookup failed")
                return NotCovered(nation=result.nation)
            case "found":
                raise NotImplementedError("found answers come from the topics (R6, R7)")
        raise PostcodeLookupFailed("postcode lookup failed")  # an outcome this match misses
