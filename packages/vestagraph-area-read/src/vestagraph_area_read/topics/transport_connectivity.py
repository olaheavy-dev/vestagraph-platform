"""Transport connectivity by neighbourhood: DfT's transport connectivity metric
(`transport-connectivity`).

Join: ONSPD's `LSOA21`. B2-8 read the file's key column `LSOA21CD` on 11 Dec 2026 (design,
"Joining each topic to the postcode"). Coverage: England (the file also covers Wales; England first,
rule 6). Key check: the edition holds the code; one it does not hold is an unknown code. A held
code with no published score is `no-record-in-source`.

Value: the published score (0 to 100) for "Overall (public transport)", the adapter's pinned header
(`dft_connectivity.SCORE_HEADERS`), and the file's time period, exactly as published. The metric
publishes scores, not ranks or deciles, so the record carries `score` (batch 3 R6) and no position.
The file names no neighbourhood, so the level names the LSOA code.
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

RECORD_TOPIC = "transport-connectivity"
SOURCE_ID = "dft-connectivity"
JOIN = "LSOA21"

# The publisher's header for the score shown, as the adapter pins it.
MEASURE = "Overall (public transport)"

_KNOWN = "SELECT 1 FROM area.dft_connectivity_current WHERE lsoa21_code = %s LIMIT 1"
_ROWS = (
    "SELECT overall_public_transport, time_period "
    "FROM area.dft_connectivity_current WHERE lsoa21_code = %s"
)


def coverage(conn: Connection, place: Place, context: TopicContext) -> Coverage:
    if place.country != ENGLAND:
        return "not-covered"
    return "covered" if code_known(conn, _KNOWN, place.lsoa21) else "unknown-code"


def fetch(conn: Connection, place: Place, context: TopicContext) -> list[Any]:
    return list(conn.execute(_ROWS, (place.lsoa21,)).fetchall())


def read(conn: Connection, place: Place, context: TopicContext) -> tuple[Coverage, list[Any]]:
    return read_with(coverage, fetch, conn, place, context)


def area_name(place: Place, rows: Sequence[Any]) -> str | None:
    return place.lsoa21


def entries(rows: Sequence[Any], place: Place, edition: Edition) -> list[Entry]:
    if len(rows) != 1:
        raise InvalidAreaDataError("the edition holds the neighbourhood more than once")
    score, period = rows[0]
    if score is None:
        return []
    if not period:
        raise InvalidAreaDataError("the edition names no time period")
    value = {"measure": MEASURE, "edition": period, "score": published_decimal(score)}
    return [Entry(value=value, label_suffix=place.lsoa21, source_record_id=place.lsoa21)]
