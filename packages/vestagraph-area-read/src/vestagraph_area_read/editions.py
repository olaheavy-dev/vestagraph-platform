"""The live edition of each source, as the pipeline records it in `area.editions` (R6).

R7 reads these first, inside the request's snapshot, and checks each topic's view against them.
"""

from __future__ import annotations

from typing import Any

import psycopg

from vestagraph_area_read.topics import Edition

_QUERY = (
    "SELECT source, edition, publisher_date, (fetched_at AT TIME ZONE 'UTC')::date, row_count "
    "FROM area.editions WHERE status = 'live'"
)


def read_live_editions(conn: psycopg.Connection[Any]) -> dict[str, Edition]:
    return {
        source: Edition(source, number, publisher_date, fetched_on, row_count)
        for source, number, publisher_date, fetched_on, row_count in conn.execute(_QUERY)
    }
