"""Helpers for the topic tests (R6): load synthetic rows as a source's live edition through the
pipeline's own run (the real register record, its Table Schema checks and the edition switch),
add postcodes to the live postcode directory, and check a record against the API's record schema.

The read package never imports the pipeline in its source (import-linter); only its tests do.
"""

from __future__ import annotations

import dataclasses
import itertools
from collections.abc import Iterator, Mapping, Sequence
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

import jsonschema
import psycopg
from psycopg import sql
from vestagraph_api.contract_schemas import RECORD_SCHEMA
from vestagraph_area.grid import GridPoint
from vestagraph_area.records import read_registry
from vestagraph_area_read.builder import build_records
from vestagraph_area_read.editions import read_live_editions
from vestagraph_area_read.reference import RegisterEntry, read_register, read_wording
from vestagraph_area_read.state import SourceState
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
from vestagraph_pipeline.sources import (
    dfe_schools,
    dft_connectivity,
    ea_flood_risk_postcode,
    iod_2025,
    mhclg_council_tax,
    naptan_stops,
    ons_affordability,
    ons_private_rents,
    openstreetmap_england,
    police_uk_crime,
)

Conn = psycopg.Connection[Any]
REFERENCE = Path(__file__).resolve().parents[2] / "fixtures" / "reference"
REGISTER_FILE = REFERENCE / "source-register.json"
NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
FETCHED_ON = date(2026, 12, 9)

REGISTER = read_register(REGISTER_FILE)
WORDING = read_wording(REFERENCE / "area-record-wording.json")
SUBTYPE_NAMES = read_registry(REFERENCE.parent / "data" / "pilot-topics.json").subtype_names

_runs = itertools.count(1)
# The indexes each adapter declares for its edition tables (what the read queries need).
INDEXES: dict[str, tuple[str, ...]] = {
    "dft-connectivity": dft_connectivity.INDEX_COLUMNS,
    "ea-flood-risk-postcode": ea_flood_risk_postcode.INDEX_COLUMNS,
    "indices-of-deprivation-2025": iod_2025.INDEX_COLUMNS,
    "mhclg-council-tax": mhclg_council_tax.INDEX_COLUMNS,
    "ons-affordability": ons_affordability.INDEX_COLUMNS,
    "ons-private-rents": ons_private_rents.INDEX_COLUMNS,
    "police-uk-crime": police_uk_crime.INDEX_COLUMNS,
}
# Each adapter's declared column types, for the schema columns a test does not fill.
DECLARED_TYPES: dict[str, Mapping[str, str]] = {
    "dft-connectivity": dft_connectivity.COLUMN_TYPES,
    "ea-flood-risk-postcode": ea_flood_risk_postcode.COLUMN_TYPES,
    "indices-of-deprivation-2025": iod_2025.COLUMN_TYPES,
    "mhclg-council-tax": mhclg_council_tax.COLUMN_TYPES,
    "ons-affordability": ons_affordability.COLUMN_TYPES,
    "ons-private-rents": ons_private_rents.COLUMN_TYPES,
    "police-uk-crime": police_uk_crime.COLUMN_TYPES,
}
NB1_POINT = GridPoint(400_000, 300_000)


class RowsAdapter:
    """An adapter whose 'download' is unique bytes and whose tidy gives its rows."""

    def __init__(
        self,
        columns: Sequence[str],
        rows: Sequence[tuple[Any, ...]],
        column_types: Mapping[str, str],
        publisher_date: date | None,
        index_columns: Sequence[str] = (),
    ) -> None:
        self._columns = tuple(columns)
        self._rows = list(rows)
        self._types = dict(column_types)
        self._publisher_date = publisher_date
        self._indexes = tuple(index_columns)

    def fetch(self, dest: Path) -> None:
        dest.write_bytes(f"synthetic rows {next(_runs)}".encode())

    def tidy(self, raw: Path) -> TidyResult:
        rows: Iterator[tuple[Any, ...]] = iter(self._rows)
        return TidyResult(
            columns=self._columns,
            rows=rows,
            publisher_date=self._publisher_date,
            column_types=self._types,
            index_columns=self._indexes,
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
    assert record.fields is not None, f"{source_id} has no Table Schema in the register"
    # The checks need every schema column, so those the test does not give load as NULLs of the
    # adapter's declared type.
    extra = [f.name for f in record.fields if f.name not in columns]
    declared = DECLARED_TYPES[source_id]
    column_types = {**{n: declared[n] for n in extra if n in declared}, **column_types}
    columns = (*columns, *extra)
    rows = [(*row, *(None,) * len(extra)) for row in rows]
    adapter = RowsAdapter(columns, rows, column_types, publisher_date, INDEXES[source_id])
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
    register: Mapping[str, RegisterEntry] | None = None,
    late_sources: Sequence[str] = (),
) -> tuple[list[dict[str, Any]], RecordingCounter]:
    """Read one topic for `where` and build its records, as the database store will (R7). Every
    record is checked against the API's record schema."""
    counter = RecordingCounter()
    rows = read_topic(conn, module, where, context, counter)
    records = build_records(
        where,
        [rows],
        REGISTER if register is None else register,
        read_live_editions(conn),
        WORDING,
        checked_on=FETCHED_ON,
        late_sources=late_sources,
        subtype_names=SUBTYPE_NAMES,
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


def load_batch_2(
    conn: Conn, tmp_path: Path, crime_rows: list[tuple[Any, ...]] | None = None
) -> dict[str, Edition]:
    """Synthetic rows for NB1 4XY's council (E06999001), LSOA (E01999021) and postcode."""
    tax = ("E9991", "E06999001", "Northbridge", "1440.00", "1680.00", "1920.00", "2160.00",
           "2640.00", "3120.00", "3600.00", "4320.00", None, "2026-27")  # fmt: skip
    flood = ("NB1 4XY", *("0" for _ in ea_flood_risk_postcode.COLUMNS[1:]))
    flood_columns = tuple(ours for _, ours in ea_flood_risk_postcode.COLUMNS)
    return {
        "police-uk-crime": load_source(
            conn, tmp_path, "police-uk-crime", police_uk_crime.COLUMNS,
            crime_rows or [("force-a", "2026-10", "Burglary", "-1.80000000", "52.50000000")],
            police_uk_crime.COLUMN_TYPES, date(2026, 10, 1),
        ),
        "mhclg-council-tax": load_source(
            conn, tmp_path, "mhclg-council-tax",
            mhclg_council_tax.TABLE_COLUMNS, [tax],
            dict(mhclg_council_tax.COLUMN_TYPES), date(2026, 3, 25),
        ),
        "ons-affordability": load_source(
            conn, tmp_path, "ons-affordability", ons_affordability.COLUMNS,
            [("E12999001", "North", "E06999001", "Northbridge", "2025", "8.44")],
            dict(ons_affordability.COLUMN_TYPES),
        ),
        "ons-private-rents": load_source(
            conn, tmp_path, "ons-private-rents",
            ("time_period", "area_code", "area_name", "region_or_country_name", "rental_price"),
            [("2026-10", "E06999001", "Northbridge", "North", "960")],
            {"rental_price": "numeric"}, date(2026, 11, 18),
        ),
        "dft-connectivity": load_source(
            conn, tmp_path, "dft-connectivity",
            ("lsoa21_code", "overall_public_transport", "time_period", "version_date"),
            [("E01999021", "61.07", "Q4 (October to December 2024)", "2025-08-21")],
            {"overall_public_transport": "numeric"},
        ),
        "indices-of-deprivation-2025": load_source(
            conn, tmp_path, "indices-of-deprivation-2025",
            ("lsoa_code", "lsoa_name", "council_code", "council_name", "imd_rank", "imd_decile"),
            [
                ("E01999021", "Northbridge Central 003", "E06999001", "Northbridge", "2", "3"),
                ("E01999022", "Northbridge Central 004", "E06999001", "Northbridge", "1", "1"),
            ],
            {"imd_rank": "integer", "imd_decile": "integer"},
        ),
        "ea-flood-risk-postcode": load_source(
            conn, tmp_path, "ea-flood-risk-postcode", flood_columns, [flood],
            dict(ea_flood_risk_postcode.COLUMN_TYPES),
        ),
    }  # fmt: skip


def load_changelog(
    conn: Conn, tmp_path: Path, *entries: str, heading: str = "October 2026"
) -> None:
    """The police.uk changelog edition for the month named by `heading` (October 2026 by default;
    R6b's own adapter, with a prepared page in place of the download): each entry names a force's
    late or partial data. By default only "force-a"
    is named, so the Metropolitan Police (a real force code in the tests) is not."""
    import json

    from vestagraph_pipeline.sources import police_uk_changelog

    forces = json.dumps(
        [
            {"id": "metropolitan", "name": "Metropolitan Police Service"},
            {"id": "force-a", "name": "Force A Police"},
        ]
    )
    # An edition with no rows is refused by the checks, so by default one other force is named.
    entries = entries or ("Force A Police: Crime data not provided for October 2026.",)
    items = "".join(f"<li>{entry}</li>" for entry in entries)
    page = f'<h2 id="known-issues">Known Issues</h2><h2>{heading}</h2><ul>{items}</ul>'

    class _Page:
        def fetch(self, dest: Path) -> None:
            dest.write_text(json.dumps({"changelog": page, "forces": forces}))

        def tidy(self, raw: Path) -> TidyResult:
            return police_uk_changelog.ADAPTER.tidy(raw)

    record = load_register(REGISTER_FILE)[police_uk_changelog.SOURCE_ID]
    store = LocalRawStore(tmp_path / "raw" / police_uk_changelog.SOURCE_ID)
    assert run_source(conn, store, record, _Page(), NOW) == "live"


def live_states(
    conn: Conn,
    *,
    confirmed: datetime | None = NOW,
    state: str = "fresh",
    **overrides: str | datetime | None,
) -> dict[str, SourceState]:
    """The state file's entries for every live edition, as the pipeline would write them: each
    last confirmed at `confirmed`, each in `state`. `overrides` replaces one source's entry:
    `source_id=...` gives that source another state word, and `source_id__confirmed=...` another
    confirmation time (None: never confirmed); an override named with `None` state removes it."""
    states: dict[str, SourceState] = {}
    for source_id, edition in read_live_editions(conn).items():
        key = source_id.replace("-", "_")
        word = overrides.get(key, state)
        if word is None:
            continue
        moment = overrides.get(f"{key}__confirmed", confirmed)
        assert isinstance(word, str)
        assert moment is None or isinstance(moment, datetime)
        states[source_id] = SourceState(word, edition.number, edition.publisher_date, moment)
    return states


# DA-49 (founder, 14 Dec 2026, "OGL's default line (Recommended)"): the licence's own statement.
OGL_LINE = "Contains public sector information licensed under the Open Government Licence v3.0."
PLACE_ADAPTERS: dict[str, Any] = {"naptan-stops": naptan_stops, "dfe-schools": dfe_schools}


def with_attribution(
    register: Mapping[str, RegisterEntry], line: str | None = OGL_LINE
) -> dict[str, RegisterEntry]:
    """The register with the stop and school records' attribution set to `line` (6R records the
    OGL line in the register itself; until it merges the register holds none)."""
    changed = dict(register)
    for source_id in PLACE_ADAPTERS:
        changed[source_id] = dataclasses.replace(register[source_id], attribution=line)
    return changed


def stop_row(
    code: str,
    east: int,
    north: int,
    *,
    stop_type: str = "BCT",
    bus_stop_type: str | None = "MKD",
    name: str | None = None,
    nation: str | None = "England",
    centre: GridPoint = NB1_POINT,
) -> tuple[Any, ...]:
    """A NaPTAN row (the loader's columns) `east` and `north` metres from `centre`."""
    values = {
        "atco_code": code,
        "common_name": name if name is not None else f"Stop {code}",
        "stop_type": stop_type,
        "bus_stop_type": bus_stop_type,
        "easting": str(centre.easting + east),
        "northing": str(centre.northing + north),
        "nation": nation,
        "modified": "2026-11-30",
    }
    return tuple(values[column] for column in naptan_stops.COLUMNS)


def school_row(
    urn: str,
    east: int,
    north: int,
    *,
    type_code: str = "34",
    phase_name: str = "Primary",
    name: str | None = None,
    nation: str | None = "england",
    centre: GridPoint = NB1_POINT,
) -> tuple[Any, ...]:
    """A GIAS row (the loader's columns) `east` and `north` metres from `centre`."""
    values = {
        "urn": urn,
        "name": name if name is not None else f"School {urn}",
        "type_code": type_code,
        "type_name": dfe_schools.KEPT_TYPE_CODES[type_code],
        "type_group_code": "10",
        "type_group_name": "Academies",
        "status_code": "1",
        "status_name": "Open",
        "phase_code": None,
        "phase_name": phase_name,
        "easting": str(centre.easting + east),
        "northing": str(centre.northing + north),
        "la_code": "999",
        "la_name": "Northbridge",
        "region_code": "W" if nation == "wales" else "A",
        "region_name": "Wales (pseudo)" if nation == "wales" else "North East",
        "nation": nation,
        "open_date": "2010-09-01",
    }
    return tuple(values[column] for column in dfe_schools.COLUMNS)


def load_places(
    conn: Conn,
    tmp_path: Path,
    source_id: str,
    rows: Sequence[tuple[Any, ...]],
    publisher_date: date | None = None,
    *,
    past_the_register_check: bool = False,
) -> Edition:
    """Load stop or school rows (the loader's own columns, types and index) as the live edition.

    The register's Table Schema (6R, #649) checks every row, so a code the loader never keeps
    (a taxi rank, say) is refused before it is stored. `past_the_register_check=True` gives the
    record one plain text field per column instead, to model a row that got past that check:
    the reader's own guard (an unknown code is never named, rule 7) is then tested on its own."""
    adapter = PLACE_ADAPTERS[source_id]
    record = load_register(REGISTER_FILE)[source_id]
    if record.fields is None or past_the_register_check:
        fields = tuple(FieldSpec(column, "string") for column in adapter.COLUMNS)
        record = dataclasses.replace(record, fields=fields)
    rows_adapter = RowsAdapter(
        adapter.COLUMNS, rows, adapter.COLUMN_TYPES, publisher_date, adapter.INDEX_COLUMNS
    )
    store = LocalRawStore(tmp_path / "raw" / source_id)
    outcome = run_source(conn, store, record, rows_adapter, NOW)
    assert outcome == "live", outcome
    return read_live_editions(conn)[source_id]


OSM_DATE = date(2026, 12, 14)


def osm_row(
    ref: str,
    subtype: str,
    east: int,
    north: int,
    *,
    name: str | None = None,
    name_source: str = "name",
    centre: GridPoint = NB1_POINT,
) -> tuple[Any, ...]:
    """An OpenStreetMap place that is a point (the 7L loader's columns), `east` and `north`
    metres from `centre`; its box is the point itself, as the loader stores it."""
    e, n = centre.easting + east, centre.northing + north
    values = {
        "osm_ref": ref,
        "subtype": subtype,
        "name": name if name is not None else f"Place {ref}",
        "name_source": name_source,
        "easting": e,
        "northing": n,
        "min_easting": e,
        "max_easting": e,
        "min_northing": n,
        "max_northing": n,
        "outline_bng_wkt": None,
        "nation": "unknown",
        "osm_date": OSM_DATE.isoformat(),
    }
    return tuple(values[column] for column in openstreetmap_england.COLUMNS)


def park_row(
    ref: str,
    west: int,
    south: int,
    east: int,
    north: int,
    *,
    holes: Sequence[tuple[int, int, int, int]] = (),
    name: str | None = None,
    name_source: str = "name",
    centre: GridPoint = NB1_POINT,
) -> tuple[Any, ...]:
    """A rectangular park from `west` to `east` and `south` to `north` metres of `centre`, with
    any rectangular holes, as the loader stores it: its outline as BNG `MULTIPOLYGON` text, its
    box, and its point in the middle of the rectangle."""

    def ring(w: int, s: int, e: int, n: int) -> str:
        x0, y0, x1, y1 = (
            centre.easting + w,
            centre.northing + s,
            centre.easting + e,
            centre.northing + n,
        )
        return f"({x0} {y0},{x1} {y0},{x1} {y1},{x0} {y1},{x0} {y0})"

    rings = ",".join([ring(west, south, east, north), *(ring(*hole) for hole in holes)])
    values = {
        "osm_ref": ref,
        "subtype": "park",
        "name": name if name is not None else f"Park {ref}",
        "name_source": name_source,
        "easting": centre.easting + (west + east) // 2,
        "northing": centre.northing + (south + north) // 2,
        "min_easting": centre.easting + west,
        "max_easting": centre.easting + east,
        "min_northing": centre.northing + south,
        "max_northing": centre.northing + north,
        "outline_bng_wkt": f"MULTIPOLYGON(({rings}))",
        "nation": "unknown",
        "osm_date": OSM_DATE.isoformat(),
    }
    return tuple(values[column] for column in openstreetmap_england.COLUMNS)


def load_osm(conn: Conn, tmp_path: Path, rows: Sequence[tuple[Any, ...]]) -> Edition:
    """Load OpenStreetMap place rows (the 7L loader's columns, types and indexes) as the live
    edition of `openstreetmap-england`. Until 7R records its Table Schema, the register record
    gets one plain text field per column (the loader's column types still apply)."""
    record = load_register(REGISTER_FILE)[openstreetmap_england.SOURCE_ID]
    if record.fields is None:
        fields = tuple(FieldSpec(c, "string") for c in openstreetmap_england.COLUMNS)
        record = dataclasses.replace(record, fields=fields)
    adapter = RowsAdapter(
        openstreetmap_england.COLUMNS,
        rows,
        openstreetmap_england.COLUMN_TYPES,
        OSM_DATE,
        openstreetmap_england.INDEX_COLUMNS,
    )
    store = LocalRawStore(tmp_path / "raw" / openstreetmap_england.SOURCE_ID)
    outcome = run_source(conn, store, record, adapter, NOW)
    assert outcome == "live", outcome
    return read_live_editions(conn)[openstreetmap_england.SOURCE_ID]
