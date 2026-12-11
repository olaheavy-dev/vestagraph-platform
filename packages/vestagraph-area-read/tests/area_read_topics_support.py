"""Helpers for the topic tests (R6): load synthetic rows as a source's live edition through the
pipeline's own run (the real register record, its Table Schema checks and the edition switch),
add postcodes to the live postcode directory, and check a record against the API's record schema.

The read package never imports the pipeline in its source (import-linter); only its tests do.
"""

from __future__ import annotations

import itertools
from collections.abc import Iterator, Mapping, Sequence
from dataclasses import replace
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

import jsonschema
import psycopg
from psycopg import sql
from vestagraph_api.contract_schemas import RECORD_SCHEMA
from vestagraph_area.grid import GridPoint
from vestagraph_area_read.builder import build_records
from vestagraph_area_read.editions import read_live_editions
from vestagraph_area_read.reference import read_register, read_wording
from vestagraph_area_read.topics import (
    ENGLAND,
    Edition,
    NoDataReason,
    Place,
    TopicContext,
    TopicModule,
    read_topic,
)
from vestagraph_pipeline.raw_store import LocalRawStore
from vestagraph_pipeline.register import FieldSpec, load_register
from vestagraph_pipeline.run import TidyResult, run_source

Conn = psycopg.Connection[Any]
REFERENCE = Path(__file__).resolve().parents[2] / "fixtures" / "reference"
REGISTER_FILE = REFERENCE / "source-register.json"
NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
FETCHED_ON = date(2026, 12, 9)

REGISTER = read_register(REGISTER_FILE)
WORDING = read_wording(REFERENCE / "area-record-wording.json")

_runs = itertools.count(1)
NB1_POINT = GridPoint(400_000, 300_000)


class RowsAdapter:
    """An adapter whose 'download' is unique bytes and whose tidy gives its rows."""

    def __init__(
        self,
        columns: Sequence[str],
        rows: Sequence[tuple[Any, ...]],
        column_types: Mapping[str, str],
        publisher_date: date | None,
    ) -> None:
        self._columns = tuple(columns)
        self._rows = list(rows)
        self._types = dict(column_types)
        self._publisher_date = publisher_date

    def fetch(self, dest: Path) -> None:
        dest.write_bytes(f"synthetic rows {next(_runs)}".encode())

    def tidy(self, raw: Path) -> TidyResult:
        rows: Iterator[tuple[Any, ...]] = iter(self._rows)
        return TidyResult(
            columns=self._columns,
            rows=rows,
            publisher_date=self._publisher_date,
            column_types=self._types,
        )


def load_source(
    conn: Conn,
    tmp_path: Path,
    source_id: str,
    columns: Sequence[str],
    rows: Sequence[tuple[Any, ...]],
    column_types: Mapping[str, str],
    publisher_date: date | None = None,
) -> Edition:
    """Load `rows` as the source's live edition and return it as the read path sees it."""
    record = load_register(REGISTER_FILE)[source_id]
    if record.fields is None:
        # The register has no Table Schema for this source yet, so the pipeline would refuse it;
        # the test gives the first column as the only checked field.
        record = replace(record, fields=(FieldSpec(columns[0], "string", required=True),))
    adapter = RowsAdapter(columns, rows, column_types, publisher_date)
    outcome = run_source(conn, LocalRawStore(tmp_path / "raw" / source_id), record, adapter, NOW)
    if outcome != "live":
        failure = conn.execute(
            "SELECT last_failure FROM area.source_state WHERE source = %s", (source_id,)
        ).fetchone()
        raise AssertionError(f"{source_id} did not go live: {outcome}, {failure}")
    return read_live_editions(conn)[source_id]


def place(
    *,
    postcode: str = "NB1 4XY",
    country: str = ENGLAND,
    point: GridPoint = NB1_POINT,
    council: str = "E06999001",
    lsoa21: str = "E01999021",
    police_force: str = "E23999001",
) -> Place:
    return Place(
        postcode=postcode,
        country=country,
        point=point,
        council=council,
        lsoa21=lsoa21,
        police_force=police_force,
    )


class RecordingCounter:
    """Keeps every count the read path makes, to check what it counted (and that nothing more)."""

    def __init__(self) -> None:
        self.counts: list[tuple[str, NoDataReason]] = []

    def count(self, source_id: str, reason: NoDataReason) -> None:
        self.counts.append((source_id, reason))


def assert_valid_record(record: dict[str, Any]) -> None:
    jsonschema.Draft202012Validator(RECORD_SCHEMA).validate(record)


def add_postcodes(conn: Conn, rows: Sequence[tuple[Any, ...]]) -> None:
    """Add rows (pcds, dointr, doterm, oseast1m, osnrth1m, osgrdind, ctry, oslaua, lsoa01, lsoa11,
    lsoa21, pfa) to the live postcode directory's edition table."""
    found = conn.execute(
        "SELECT edition FROM area.editions "
        "WHERE source = 'ons-postcode-directory' AND status = 'live'"
    ).fetchone()
    assert found is not None
    table = sql.Identifier(f"ons_postcode_directory_e{found[0]}")
    statement = sql.SQL(
        "INSERT INTO area.{} (pcds, dointr, doterm, oseast1m, osnrth1m, osgrdind, ctry, oslaua, "
        "lsoa01, lsoa11, lsoa21, pfa) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)"
    ).format(table)
    with conn.cursor() as cursor:
        cursor.executemany(statement, rows)


def longitude_latitude(conn: Conn, point: GridPoint) -> tuple[str, str]:
    """The WGS84 longitude and latitude of a grid point, to 8 decimal places (about 1 mm), as the
    publisher's text. PostGIS converts both ways, so the read path's grid point lands back on the
    same whole metres."""
    row = conn.execute(
        "SELECT round(ST_X(g)::numeric, 8)::text, round(ST_Y(g)::numeric, 8)::text FROM "
        "(SELECT ST_Transform(ST_SetSRID(ST_MakePoint(%s, %s), 27700), 4326) AS g) s",
        (point.easting, point.northing),
    ).fetchone()
    assert row is not None
    return str(row[0]).strip(), str(row[1]).strip()


NO_FORCES = TopicContext(police_force_areas={})


def check_topic(
    conn: Conn,
    module: TopicModule,
    where: Place,
    context: TopicContext = NO_FORCES,
) -> tuple[list[dict[str, Any]], RecordingCounter]:
    """Read one topic for `where` and build its records, as the database store will (R7). Every
    record is checked against the API's record schema."""
    counter = RecordingCounter()
    rows = read_topic(conn, module, where, context, counter)
    records = build_records(
        where, [rows], REGISTER, read_live_editions(conn), WORDING, checked_on=FETCHED_ON
    )
    for record in records:
        assert_valid_record(record)
    return records, counter


def source_block(source_id: str, on: str) -> dict[str, Any]:
    entry = REGISTER[source_id]
    return {
        "origin": "official-dataset",
        "label": entry.name,
        "date": on,
        "synthetic": False,
        "citationUrl": entry.source_url,
    }
