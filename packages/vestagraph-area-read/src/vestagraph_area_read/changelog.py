"""The forces police.uk's changelog names for its newest month, read back for a request (DA-43).

The pipeline's `police-uk-changelog` edition holds one row `(month, force)` per force named for
crime in the newest month heading, and its publisher date is the first day of that month (so a
month that names no force is an edition with no rows, still dated). This turns the live edition
into R6's `ChangelogForces`, which the crime topic compares with its own edition's month.

`state` is the changelog's state from the pipeline's state file ("fresh", "late", "failing", or
None when unknown); anything but "fresh" gives `None` without reading the database. R7 passes it
through, and R8's state reader supplies it (the state file's word, and only while the changelog
is not late now).

No live edition, one without a publisher date or row count, or rows that do not match the
edition (row count, month) give `None`: the crime topic then reads "Not known right now" (rule 7),
never "recorded". R7 calls this inside the request's snapshot, with the live editions it has
already read, and so inside its per-topic savepoint and time limit; a missing view is an error for
that savepoint to catch, not something to hide here.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

import psycopg

from vestagraph_area_read.topics import ChangelogForces, Edition

SOURCE_ID = "police-uk-changelog"

_ROWS = "SELECT month, force FROM area.police_uk_changelog_current"


def read_changelog_forces(
    conn: psycopg.Connection[Any], editions: Mapping[str, Edition], state: str | None
) -> ChangelogForces | None:
    # A changelog loaded once stays live after a later failed fetch or tidy, so its list may be
    # stale (Codex P1 on #574). The state file's word for it gates it: only "fresh" (its latest run
    # succeeded) gives a list; "late", "failing", an unknown word or None (state unknown, file
    # missing) give none, and crime reads "Not known right now" (rule 7).
    if state != "fresh":
        return None
    edition = editions.get(SOURCE_ID)
    if edition is None or edition.publisher_date is None:
        return None
    month = f"{edition.publisher_date:%Y-%m}"
    rows = conn.execute(_ROWS).fetchall()
    # What was read must be the edition the request was given (I2). A view switched to another
    # edition under the request would read as "no force named" and make crime "recorded", so a
    # row count or a month that differs from the edition gives no list at all.
    if edition.row_count is None or len(rows) != edition.row_count:
        return None
    if any(row_month != month for row_month, _ in rows):
        return None
    return ChangelogForces(month, frozenset(force for _, force in rows))
