"""Each batch 2 adapter's columns against its register record's Table Schema (batch 3, R10a).

The pipeline's checks fail an edition whose record has no Table Schema, so each batch 2 source
needs one. The expected Table Schema type of each column is worked out here from the database type
the adapter declares (`COLUMN_TYPES`): `numeric` is a Table Schema `number`, `integer` is
`integer`, and a column with no declared type is text, so `string`.
"""

from collections.abc import Callable
from datetime import UTC, datetime
from pathlib import Path
from types import ModuleType
from typing import Any

import psycopg
import pytest
import test_sources_dft_connectivity as dft_samples
import test_sources_iod_2025 as iod_samples
import test_sources_mhclg_council_tax as council_tax_samples
import test_sources_ons_affordability as affordability_samples
import test_sources_ons_private_rents as rents_samples
from edition_support import conn as conn
from edition_support import psycopg_url as psycopg_url
from sheet_support import write_xlsx
from vestagraph_pipeline.raw_store import LocalRawStore
from vestagraph_pipeline.register import load_register
from vestagraph_pipeline.run import run_source
from vestagraph_pipeline.sources import (
    dft_connectivity,
    iod_2025,
    mhclg_council_tax,
    ons_affordability,
    ons_private_rents,
)

REGISTER = Path(__file__).parents[2] / "fixtures" / "reference" / "source-register.json"
TABLE_SCHEMA_TYPE = {"numeric": "number", "integer": "integer"}
NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)

# The key columns the read path looks a row up by. `area_code` is not one: the publisher's file
# has rows with no area code ("[z]", kept as None), so a required check would fail a real load.
REQUIRED = {
    "dft-connectivity": {"lsoa21_code"},
    "indices-of-deprivation-2025": {"lsoa_code"},
    "mhclg-council-tax": {"ons_code", "tax_year"},
    "ons-affordability": {"local_authority_code", "year"},
    "ons-private-rents": {"time_period"},
}
MODULES: dict[str, ModuleType] = {
    "dft-connectivity": dft_connectivity,
    "indices-of-deprivation-2025": iod_2025,
    "mhclg-council-tax": mhclg_council_tax,
    "ons-affordability": ons_affordability,
    "ons-private-rents": ons_private_rents,
}


def _dft(path: Path) -> Path:
    return dft_samples.make_ods(path)


def _iod(path: Path) -> Path:
    return iod_samples.write_csv(path, iod_samples.good_rows())


def _council_tax(path: Path) -> Path:
    return council_tax_samples.make_ods(path)


def _affordability(path: Path) -> Path:
    return write_xlsx(path, "5c", affordability_samples.sample_rows())


def _rents(path: Path) -> Path:
    # The second row is a Northern Ireland row with no area code ("[z]", kept as None).
    first = [81.25, "[x]", "[z]", 900.0] + [90.5, "[x]", "[z]", 800.0] * 8
    second = [82.5, 0.5, "[z]", 910.0] + [91.5, "[x]", "[z]", 810.0] * 8
    sheet: list[list[Any]] = [
        ["Title"],
        ["About"],
        rents_samples.header(),
        ["2026-10-01", "E06000001", "Hartlepool", "North East", *first],
        ["2026-09-01", "[z]", "Antrim", "[z]", *second],
    ]
    return write_xlsx(path, "Table 1", sheet)


SAMPLES: dict[str, Callable[[Path], Path]] = {
    "dft-connectivity": _dft,
    "indices-of-deprivation-2025": _iod,
    "mhclg-council-tax": _council_tax,
    "ons-affordability": _affordability,
    "ons-private-rents": _rents,
}


def _tidy_columns(source_id: str, tmp_path: Path) -> list[str]:
    """The columns the adapter's `tidy` returns for its sample (not only its `COLUMNS`)."""
    raw = SAMPLES[source_id](tmp_path / "sample")
    return list(MODULES[source_id].ADAPTER.tidy(raw).columns)


@pytest.mark.parametrize("source_id", sorted(MODULES))
def test_register_table_schema_fields_are_adapter_columns(source_id: str, tmp_path: Path) -> None:
    module = MODULES[source_id]
    assert source_id == module.SOURCE_ID
    record = load_register(REGISTER)[source_id]
    assert record.fields is not None
    columns = _tidy_columns(source_id, tmp_path)
    assert [f.name for f in record.fields] == columns
    for field in record.fields:
        declared = module.COLUMN_TYPES.get(field.name, "")
        assert field.type == TABLE_SCHEMA_TYPE.get(declared, "string")
        assert field.required == (field.name in REQUIRED[source_id])
        assert (field.enum, field.minimum, field.maximum, field.pattern) == (None,) * 4
    assert set(module.INDEX_COLUMNS) <= set(columns)


@pytest.mark.parametrize("source_id", sorted(MODULES))
def test_run_source_batch_2_sample_goes_live_with_register_schema(
    source_id: str, conn: psycopg.Connection[Any], tmp_path: Path
) -> None:
    record = load_register(REGISTER)[source_id]
    assert record.fields is not None
    real = MODULES[source_id].ADAPTER
    sample = SAMPLES[source_id]

    class SampleAdapter:
        def fetch(self, dest: Path) -> None:
            built = sample(tmp_path / "built")
            dest.write_bytes(built.read_bytes())

        tidy = real.tidy

    outcome = run_source(conn, LocalRawStore(tmp_path / "raw"), record, SampleAdapter(), NOW)
    assert outcome == "live"
    row = conn.execute(
        "SELECT checks FROM area.editions WHERE source = %s AND status = 'live'", (source_id,)
    ).fetchone()
    assert row is not None
    passed = {c["name"] for c in row[0] if c["passed"]}
    assert {f"{f.name}:present" for f in record.fields} <= passed
    assert {f"{f.name}:required" for f in record.fields if f.required} <= passed
