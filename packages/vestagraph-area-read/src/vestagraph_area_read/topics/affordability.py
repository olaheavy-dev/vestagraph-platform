"""House price to earnings: ONS's house price to workplace-based earnings ratio, sheet 5c
(`affordability`).

Join: ONSPD's `OSLAUA` against the sheet's `Local authority code`. The code year is not confirmed
(B2-8), so a code the edition does not hold is an unknown code: `source-failed` and one count.
Coverage: England (the sheet also covers Wales; England first, rule 6). The ratio shown is the
council's for the newest year in the edition; a council whose ratio for that year is not published
(`[x]`, stored as no value) is `no-record-in-source`, never an older year shown as current.

`MEASURE` is sheet 5c's title as the source research quoted it from the workbook
(docs/reviews/2026-11-16-city-explorer-sources.md, read 16 Nov 2026).
"""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any

from vestagraph_area.records import InvalidAreaDataError

from vestagraph_area_read.topics import (
    ENGLAND,
    Connection,
    Coverage,
    Edition,
    Entry,
    Place,
    TopicContext,
    code_known,
    published_decimal,
    read_with,
)

RECORD_TOPIC = "affordability"
SOURCE_ID = "ons-affordability"
JOIN = "OSLAUA"

MEASURE = "Ratio of median house price to median gross annual workplace-based earnings"

_KNOWN = "SELECT 1 FROM area.ons_affordability_current WHERE local_authority_code = %s LIMIT 1"
_ROWS = (
    "SELECT local_authority_name, year, ratio FROM area.ons_affordability_current "
    "WHERE local_authority_code = %s "
    "AND year = (SELECT max(year) FROM area.ons_affordability_current)"
)


def coverage(conn: Connection, place: Place, context: TopicContext) -> Coverage:
    if place.country != ENGLAND:
        return "not-covered"
    return "covered" if code_known(conn, _KNOWN, place.council) else "unknown-code"


def fetch(conn: Connection, place: Place, context: TopicContext) -> list[Any]:
    return list(conn.execute(_ROWS, (place.council,)).fetchall())


def read(conn: Connection, place: Place, context: TopicContext) -> tuple[Coverage, list[Any]]:
    return read_with(coverage, fetch, conn, place, context)


def area_name(place: Place, rows: Sequence[Any]) -> str | None:
    names = {row[0] for row in rows if row[0]}
    return names.pop() if len(names) == 1 else place.council


def entries(rows: Sequence[Any], place: Place, edition: Edition) -> list[Entry]:
    if len(rows) > 1:
        raise InvalidAreaDataError("the edition holds the council's year more than once")
    if not rows or rows[0][2] is None:
        return []
    name, year, ratio = rows[0]
    if not name:
        raise InvalidAreaDataError("the edition names no council")
    value = {"areaName": name, "year": year, "measure": MEASURE, "ratio": published_decimal(ratio)}
    return [Entry(value=value, label_suffix=name, source_record_id=place.council)]
