"""Average private rent for the council: ONS's Price Index of Private Rents, Table 1
(`council-rent`).

Join: ONSPD's `OSLAUA` against the table's `Area code`. The code year is not confirmed (B2-8), so a
code the edition does not hold is an unknown code: `source-failed` and one count. Coverage: England
(the table also covers Wales and other areas; England first, rule 6). The record is a link to the
council (`councilCode`, as `councilRentValue` defines it); it is `recorded` when the council's
average rent for the newest month in the edition is published, else `no-record-in-source`. The
council-wide caption itself is worked out by `vestagraph_area.captions` from the council's series
(R7 builds the series from this view).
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
    read_with,
)

RECORD_TOPIC = "council-rent"
SOURCE_ID = "ons-private-rents"
JOIN = "OSLAUA"

_KNOWN = "SELECT 1 FROM area.ons_private_rents_current WHERE area_code = %s LIMIT 1"
_ROWS = (
    "SELECT area_name, time_period, rental_price FROM area.ons_private_rents_current "
    "WHERE area_code = %s "
    "AND time_period = (SELECT max(time_period) FROM area.ons_private_rents_current)"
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
        raise InvalidAreaDataError("the edition holds the council's month more than once")
    if not rows or rows[0][2] is None:
        return []
    name = rows[0][0]
    if not name:
        raise InvalidAreaDataError("the edition names no council")
    value = {"councilCode": place.council}
    return [Entry(value=value, label_suffix=name, source_record_id=place.council)]
