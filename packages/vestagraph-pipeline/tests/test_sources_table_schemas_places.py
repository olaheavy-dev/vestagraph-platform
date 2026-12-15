"""The register's Table Schemas for the places sources against their adapters (batch 6, 6R).

Each source is checked against its real adapter's sample.
Each expected Table Schema type is worked out here from the database type the adapter declares
(`COLUMN_TYPES`): `integer` is `integer`, `date` is `date`, no declared type is `string`.
"""

from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import psycopg
import test_sources_dfe_schools as dfe_samples
import test_sources_naptan_stops as naptan_samples
from edition_support import conn as conn
from edition_support import psycopg_url as psycopg_url
from vestagraph_pipeline.raw_store import LocalRawStore
from vestagraph_pipeline.register import load_register
from vestagraph_pipeline.run import run_source
from vestagraph_pipeline.sources import dfe_schools, naptan_stops

REGISTER = Path(__file__).parents[2] / "fixtures" / "reference" / "source-register.json"
NOW = datetime(2026, 12, 15, 12, 0, tzinfo=UTC)
TYPE = {"integer": "integer", "date": "date"}


def test_register_dfe_schools_fields_are_the_adapters_columns(tmp_path: Path) -> None:
    record = load_register(REGISTER)["dfe-schools"]
    assert record.fields is not None
    raw = dfe_samples.write_csv(tmp_path / "sample.csv", dfe_samples.sample_rows())
    columns = list(dfe_schools.ADAPTER.tidy(raw).columns)
    assert [f.name for f in record.fields] == columns
    for field in record.fields:
        assert field.type == TYPE.get(dfe_schools.COLUMN_TYPES.get(field.name, ""), "string")
        assert field.required == (field.name == "urn")
    nation = next(f for f in record.fields if f.name == "nation")
    returned = {dfe_schools._nation(r) for r in (*dfe_schools._ENGLISH_REGIONS, "W")}
    assert set(nation.enum or ()) == returned  # what `dfe_schools._nation` can return (not None)
    assert set(dfe_schools.INDEX_COLUMNS) <= set(columns)


def test_register_dfe_schools_sample_goes_live_with_the_register_schema(
    conn: psycopg.Connection[Any], tmp_path: Path
) -> None:
    record = load_register(REGISTER)["dfe-schools"]
    assert record.fields is not None
    fields = record.fields
    real = dfe_schools.ADAPTER

    class SampleAdapter:
        def fetch(self, dest: Path) -> None:
            built = dfe_samples.write_csv(tmp_path / "built.csv", dfe_samples.sample_rows())
            dest.write_bytes(built.read_bytes())

        tidy = real.tidy

    assert run_source(conn, LocalRawStore(tmp_path / "raw"), record, SampleAdapter(), NOW) == "live"
    row = conn.execute(
        "SELECT checks FROM area.editions WHERE source = 'dfe-schools' AND status = 'live'"
    ).fetchone()
    assert row is not None
    passed = {c["name"] for c in row[0] if c["passed"]}
    assert {f"{f.name}:present" for f in fields} <= passed
    assert "urn:required" in passed


def test_register_naptan_stops_fields_are_the_adapters_columns() -> None:
    record = load_register(REGISTER)["naptan-stops"]
    assert record.fields is not None
    assert [f.name for f in record.fields] == list(naptan_stops.COLUMNS)
    for field in record.fields:
        assert field.type == TYPE.get(naptan_stops.COLUMN_TYPES.get(field.name, ""), "string")
    assert set(naptan_stops.INDEX_COLUMNS) <= {f.name for f in record.fields}
    assert {f.name for f in record.fields if f.required} == {"atco_code", "stop_type"}
    # The enums equal the adapter's own constants, so a later adapter change cannot drift silently.
    fields = {f.name: f for f in record.fields}
    assert fields["stop_type"].enum == tuple(naptan_stops.KEPT_STOP_TYPES)
    assert set(fields["nation"].enum or ()) == set(naptan_stops._NATION_BY_FIRST_DIGIT.values())
    # The real file holds an easting of 759,596 and a northing of 1,214,595: no maximum (6A P1-3).
    assert {f.name for f in record.fields if f.maximum is not None} == set()


def test_register_naptan_stops_sample_goes_live_with_the_register_schema(
    conn: psycopg.Connection[Any], tmp_path: Path
) -> None:
    record = load_register(REGISTER)["naptan-stops"]
    assert record.fields is not None
    fields = record.fields

    class SampleAdapter:
        def fetch(self, dest: Path) -> None:
            naptan_samples.write_xml(dest)

        tidy = naptan_stops.ADAPTER.tidy

    assert run_source(conn, LocalRawStore(tmp_path / "raw"), record, SampleAdapter(), NOW) == "live"
    row = conn.execute(
        "SELECT checks FROM area.editions WHERE source = 'naptan-stops' AND status = 'live'"
    ).fetchone()
    assert row is not None
    passed = {c["name"] for c in row[0] if c["passed"]}
    assert {f"{f.name}:present" for f in fields} <= passed
    assert {"atco_code:required", "stop_type:required"} <= passed
