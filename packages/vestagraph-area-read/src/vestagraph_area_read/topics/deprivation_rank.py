"""Deprivation by neighbourhood: English Indices of Deprivation 2025, File 7 (`deprivation-rank`).

Join: ONSPD's `LSOA21`. B2-8 read the file's header "LSOA code (2021)" on 11 Dec 2026 (design,
"Joining each topic to the postcode"). Coverage: England (the file is England only). Key check: the
edition holds the 2021 LSOA code; one it does not hold is an unknown code. A held code with no IMD
rank or decile is `no-record-in-source`.

Value: the Index of Multiple Deprivation's rank and decile as published (`imd_rank`,
`imd_decile`), with `ofAreas` the number of ranked rows in the edition: File 7 ranks every 2021
LSOA in England from 1 to N. That number is believed only when it equals the edition's highest
published rank (both selected inputs); if they differ a row is missing or extra, and the topic is
not known (R6 review M3). Nothing is ranked here.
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

RECORD_TOPIC = "deprivation-rank"
SOURCE_ID = "indices-of-deprivation-2025"
JOIN = "LSOA21"

_KNOWN = "SELECT 1 FROM area.indices_of_deprivation_2025_current WHERE lsoa_code = %s LIMIT 1"
_ROWS = (
    "SELECT lsoa_name, imd_rank, imd_decile, "
    "(SELECT max(imd_rank) FROM area.indices_of_deprivation_2025_current), "
    "(SELECT count(imd_rank) FROM area.indices_of_deprivation_2025_current), "
    "(SELECT count(DISTINCT imd_rank) FROM area.indices_of_deprivation_2025_current) "
    "FROM area.indices_of_deprivation_2025_current WHERE lsoa_code = %s"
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
    names = {row[0] for row in rows if row[0]}
    return names.pop() if len(names) == 1 else place.lsoa21


def entries(rows: Sequence[Any], place: Place, edition: Edition) -> list[Entry]:
    if len(rows) != 1:
        raise InvalidAreaDataError("the edition holds the neighbourhood more than once")
    name, rank, decile, highest, ranked, distinct = rows[0]
    # The edition check first: a broken edition is not known, never "no record" (R6 final review).
    # Ranks 1 to N with none missing and none held twice: the count of ranked rows, the count
    # of distinct ranks and the highest rank are all the same number (Codex P1 on #578).
    if not ranked or not ranked == distinct == highest:
        raise InvalidAreaDataError("the edition's ranked rows are not ranked 1 to N")
    if rank is None or decile is None:
        return []
    value = {
        "decile": decile,
        "rank": rank,
        "ofAreas": ranked,
        "edition": "2025",
        "domain": "overall",
    }
    return [Entry(value=value, label_suffix=name or place.lsoa21, source_record_id=place.lsoa21)]
