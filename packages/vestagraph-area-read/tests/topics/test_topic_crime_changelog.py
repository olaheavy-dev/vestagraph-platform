"""The changelog's forces, from the pipeline's own edition, through the crime topic (R6b, DA-43).

The changelog page is the synthetic page of the pipeline's tests, built here in code: its newest
month is October 2026 and the forces list is `force-a` ("Force A Police"), `force-b` ("Force B
Constabulary") and `force-c` ("Force C & D Police"). The crime edition is the same month
(2026-10) with force-a's three crimes of `test_topic_crime`, around the made-up point
P = (500000, 200000); the postcode is in force-a (ONS code E23999101).
"""

from __future__ import annotations

import json
from dataclasses import replace
from datetime import date
from pathlib import Path
from typing import Any

from area_read_topics_support import (
    NOW,
    REGISTER_FILE,
    Conn,
    add_postcodes,
    check_topic,
    load_source,
    longitude_latitude,
    place,
)
from vestagraph_area.grid import GridPoint
from vestagraph_area_read.changelog import read_changelog_forces
from vestagraph_area_read.editions import read_live_editions
from vestagraph_area_read.topics import ChangelogForces, TopicContext
from vestagraph_area_read.topics import crime as topic
from vestagraph_pipeline.raw_store import LocalRawStore
from vestagraph_pipeline.register import load_register
from vestagraph_pipeline.run import TidyResult, run_source
from vestagraph_pipeline.sources import police_uk_changelog as changelog
from vestagraph_pipeline.sources import police_uk_crime

P = GridPoint(500_000, 200_000)
FORCES = {"E23999101": "force-a", "E23999102": "force-b", "E23999103": "force-c"}
HERE = place(postcode="NC1 1AA", point=P, police_force="E23999101")
FORCES_LIST = json.dumps(
    [
        {"id": "force-a", "name": "Force A Police"},
        {"id": "force-b", "name": "Force B Constabulary"},
        {"id": "force-c", "name": "Force C & D Police"},
    ]
)


def _page(*entries: str) -> str:
    items = "".join(f"<li>{entry}</li>" for entry in entries)
    return f'<h2 id="known-issues">Known Issues</h2><h2>October 2026</h2><ul>{items}</ul>'


class PageAdapter:
    """The real adapter's `tidy`, with `fetch` writing a prepared page instead of downloading."""

    def __init__(self, page: str) -> None:
        self.page = page

    def fetch(self, dest: Path) -> None:
        dest.write_text(json.dumps({"changelog": self.page, "forces": FORCES_LIST}))

    def tidy(self, raw: Path) -> TidyResult:
        return changelog.ADAPTER.tidy(raw)


def _load_changelog(conn: Conn, tmp_path: Path, *entries: str) -> None:
    record = load_register(REGISTER_FILE)[changelog.SOURCE_ID]
    store = LocalRawStore(tmp_path / "raw" / changelog.SOURCE_ID)
    outcome = run_source(conn, store, record, PageAdapter(_page(*entries)), NOW)
    assert outcome == "live"


def _load_crime(conn: Conn, tmp_path: Path) -> None:
    row: tuple[Any, ...] = ("NC1 1AA", "198001", None, P.easting, P.northing, 1, "E92000001")
    row += ("E06999001", "E01999001", "E01999011", "E01999021", "E23999101")
    add_postcodes(conn, [row])
    crimes: list[tuple[Any, ...]] = []
    for east, north, crime_type in (
        (100, 0, "Burglary"),
        (0, 200, "Burglary"),
        (300, 400, "Drugs"),
    ):
        point = GridPoint(P.easting + east, P.northing + north)
        longitude, latitude = longitude_latitude(conn, point)
        crimes.append(("force-a", "2026-10", crime_type, longitude, latitude))
    load_source(
        conn,
        tmp_path,
        "police-uk-crime",
        police_uk_crime.COLUMNS,
        crimes,
        police_uk_crime.COLUMN_TYPES,
        date(2026, 10, 1),
    )


def _crime_status(conn: Conn, state: str | None = "fresh") -> str:
    forces = read_changelog_forces(conn, read_live_editions(conn), state)
    context = TopicContext(police_force_areas=FORCES, changelog_forces=forces)
    records, counter = check_topic(conn, topic, HERE, context)
    assert counter.counts == []
    (record,) = records
    return str(record["status"])


def test_changelog_force_named_for_latest_month_crime_not_known(
    loaded: Conn, tmp_path: Path
) -> None:
    """The page names force-a (crime not provided) and force-c (crime and outcome refresh), and
    force-b only for other data. The adapter's list reaches the crime topic: a search touching
    force-a reads "Not known right now"."""
    _load_crime(loaded, tmp_path)
    _load_changelog(
        loaded,
        tmp_path,
        "Force A Police: Crime data not provided for October 2026.",
        "Force B Constabulary: Stop and search data not provided for October 2026.",
        "Force C and D Police: Crime and outcome data refresh for September 2026.",
    )
    forces = read_changelog_forces(loaded, read_live_editions(loaded), "fresh")
    assert forces == ChangelogForces("2026-10", frozenset({"force-a", "force-c"}))
    assert _crime_status(loaded) == "source-failed"


def test_changelog_month_without_entry_leaves_crime_recorded(loaded: Conn, tmp_path: Path) -> None:
    """A month that names no force for crime is an edition with no rows: read, and none named."""
    _load_crime(loaded, tmp_path)
    _load_changelog(
        loaded, tmp_path, "Force B Constabulary: Outcome data refresh for September 2026."
    )
    forces = read_changelog_forces(loaded, read_live_editions(loaded), "fresh")
    assert forces == ChangelogForces("2026-10", frozenset())
    assert _crime_status(loaded) == "recorded"


def test_changelog_no_edition_reads_none_and_crime_not_known(loaded: Conn, tmp_path: Path) -> None:
    _load_crime(loaded, tmp_path)
    assert read_changelog_forces(loaded, read_live_editions(loaded), "fresh") is None
    assert _crime_status(loaded) == "source-failed"


def test_changelog_view_not_the_edition_read_gives_no_list(loaded: Conn, tmp_path: Path) -> None:
    """I2: an edition switched under the request (the view holds other rows than the edition row
    says) must never read as "no force named". Edition says 2 rows, the view holds 0; edition
    says 0 rows, the view holds 1; the edition's month differs from the rows' month; the edition
    carries no row count or no date: no list each time, so crime reads "Not known right now"."""
    _load_crime(loaded, tmp_path)
    _load_changelog(loaded, tmp_path, "Force A Police: Crime data not provided for October 2026.")
    live = read_live_editions(loaded)
    edition = live[changelog.SOURCE_ID]
    assert edition.row_count == 1

    def read(**changes: Any) -> ChangelogForces | None:
        return read_changelog_forces(
            loaded, {**live, changelog.SOURCE_ID: replace(edition, **changes)}, "fresh"
        )

    assert read() == ChangelogForces("2026-10", frozenset({"force-a"}))
    assert read(row_count=2) is None
    assert read(row_count=0) is None
    assert read(row_count=None) is None
    assert read(publisher_date=date(2026, 9, 1)) is None
    assert read(publisher_date=None) is None
    # The empty case the other way: no rows in the view, and the edition says 0 rows, is a real
    # empty list; a view that is empty while the edition says 1 row is not.
    loaded.execute("DELETE FROM area.police_uk_changelog_current")
    assert read(row_count=1) is None


def test_changelog_latest_run_not_fresh_gives_no_list_and_crime_not_known(
    loaded: Conn, tmp_path: Path
) -> None:
    """Codex P1 on #574: a changelog loaded once stays live after a later failed fetch or tidy,
    so its list may be stale. The state file's word for the changelog ("fresh", "late",
    "failing", or None when unknown or the file is missing) gates it: only "fresh" gives the list.
    Here the load names force-b only, so a stale list would read "recorded" for force-a."""
    _load_crime(loaded, tmp_path)
    _load_changelog(loaded, tmp_path, "Force B Constabulary: Crime data refresh for May 2026.")
    editions = read_live_editions(loaded)
    assert read_changelog_forces(loaded, editions, "fresh") == ChangelogForces(
        "2026-10", frozenset({"force-b"})
    )
    assert _crime_status(loaded, "fresh") == "recorded"
    for state in ("failing", "late", None, "", "FRESH", "unknown"):
        assert read_changelog_forces(loaded, editions, state) is None, state
        assert _crime_status(loaded, state) == "source-failed", state
