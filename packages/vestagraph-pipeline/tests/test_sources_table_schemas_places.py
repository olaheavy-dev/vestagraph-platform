"""The register's Table Schemas for the places sources against their adapters (batch 6, 6R).

`dfe-schools` is checked against the real adapter's sample. `naptan-stops` is checked the same way
once its adapter module is on the branch (PR 6A); until then its case is skipped, never passed.
Each expected Table Schema type is worked out here from the database type the adapter declares
(`COLUMN_TYPES`): `integer` is `integer`, `date` is `date`, no declared type is `string`.
"""

from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import psycopg
import pytest
import test_sources_dfe_schools as dfe_samples
from edition_support import conn as conn
from edition_support import psycopg_url as psycopg_url
from vestagraph_pipeline.raw_store import LocalRawStore
from vestagraph_pipeline.register import load_register
from vestagraph_pipeline.run import run_source
from vestagraph_pipeline.sources import dfe_schools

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
    module = pytest.importorskip("vestagraph_pipeline.sources.naptan_stops")
    record = load_register(REGISTER)["naptan-stops"]
    assert record.fields is not None
    assert [f.name for f in record.fields] == list(module.COLUMNS)
    for field in record.fields:
        assert field.type == TYPE.get(module.COLUMN_TYPES.get(field.name, ""), "string")
    assert set(module.INDEX_COLUMNS) <= {f.name for f in record.fields}
    assert {f.name for f in record.fields if f.required} == {"atco_code", "stop_type"}
