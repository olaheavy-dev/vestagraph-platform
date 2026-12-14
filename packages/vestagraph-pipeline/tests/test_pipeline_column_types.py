"""Every adapter's declared column types load its own synthetic good sample (ticket #536, BE-54).

Each adapter's `tidy` is run on the sample its own test module builds, and the result goes into
the test database with `load_candidate`, so a declared type that a value of the sample cannot
take (an exponent, a negative score, a blank) fails here and not at the first real load.
"""

from collections.abc import Callable
from pathlib import Path
from typing import Any

import psycopg
import pytest
import test_sources_dfe_schools as dfe
import test_sources_dft_connectivity as dft
import test_sources_ea_flood_risk_postcode as ea
import test_sources_iod_2025 as iod
import test_sources_mhclg_council_tax as mhclg
import test_sources_ons_affordability as affordability
import test_sources_ons_private_rents as rents
import test_sources_police_uk_crime as police
from onspd_support import archive_of
from psycopg import sql
from sheet_support import write_xlsx
from vestagraph_pipeline.editions import COLUMN_TYPES, load_candidate
from vestagraph_pipeline.identifiers import qualified_table
from vestagraph_pipeline.run import Adapter
from vestagraph_pipeline.sources import (
    dfe_schools,
    dft_connectivity,
    ea_flood_risk_postcode,
    iod_2025,
    mhclg_council_tax,
    ons_affordability,
    ons_postcode_directory,
    ons_private_rents,
    police_uk_crime,
)

Conn = psycopg.Connection[Any]
POSTCODE_SAMPLE = Path(__file__).parent / "data" / "ons_postcode_directory_SYNTHETIC_sample.csv"


def _postcode(tmp_path: Path) -> Path:
    return archive_of(POSTCODE_SAMPLE, tmp_path / "raw")


def _rents(tmp_path: Path) -> Path:
    return rents.write(tmp_path, rents.row("2026-10-01"), rents.row("2026-09-01", "E06000002"))


def _affordability(tmp_path: Path) -> Path:
    return write_xlsx(tmp_path / "raw", "5c", affordability.sample_rows())


CASES: dict[str, tuple[Adapter, Callable[[Path], Path], dict[str, str]]] = {
    "dfe": (
        dfe_schools.ADAPTER,
        lambda p: dfe.write_csv(p / "raw", dfe.sample_rows()),
        dfe_schools.COLUMN_TYPES,
    ),
    "dft": (
        dft_connectivity.ADAPTER,
        lambda p: dft.make_ods(p / "raw.ods"),
        dft_connectivity.COLUMN_TYPES,
    ),
    "ea": (
        ea_flood_risk_postcode.ADAPTER,
        lambda p: ea.make_zip(p / "raw", ea.sample_text()),
        ea_flood_risk_postcode.COLUMN_TYPES,
    ),
    "iod": (
        iod_2025.ADAPTER,
        lambda p: iod.write_csv(p / "raw", iod.good_rows()),
        iod_2025.COLUMN_TYPES,
    ),
    "mhclg": (
        mhclg_council_tax.ADAPTER,
        lambda p: mhclg.make_ods(p / "raw.ods"),
        mhclg_council_tax.COLUMN_TYPES,
    ),
    "affordability": (ons_affordability.ADAPTER, _affordability, ons_affordability.COLUMN_TYPES),
    "postcodes": (
        ons_postcode_directory.OnsPostcodeDirectory("https://example.invalid/x.csv"),
        _postcode,
        ons_postcode_directory.COLUMN_TYPES,
    ),
    "rents": (ons_private_rents.ADAPTER, _rents, ons_private_rents.COLUMN_TYPES),
    "police": (
        police_uk_crime.ADAPTER,
        lambda p: police.make_zip(p / "raw"),
        police_uk_crime.COLUMN_TYPES,
    ),
}


@pytest.mark.parametrize("name", sorted(CASES))
def test_adapter_sample_loads_with_declared_types(name: str, conn: Conn, tmp_path: Path) -> None:
    adapter, make_raw, declared = CASES[name]
    result = adapter.tidy(make_raw(tmp_path))
    assert dict(result.column_types) == declared
    assert declared, "an adapter with nothing typed has no numeric column to declare"
    assert set(declared) <= set(result.columns)
    assert set(declared.values()) <= COLUMN_TYPES - {"text"}
    source = f"types-{name}"
    edition = load_candidate(
        conn,
        source,
        result.rows,
        result.columns,
        "0" * 64,
        None,
        None,
        column_types=result.column_types,
    )
    stored = dict(
        conn.execute(
            "SELECT column_name, data_type FROM information_schema.columns "
            "WHERE table_schema = 'area' AND table_name = %s",
            (f"{source.replace('-', '_')}_e{edition}",),
        ).fetchall()
    )
    assert stored, "the edition table was not found"
    for column in result.columns:
        assert stored[column] == declared.get(column, "text")
    count = conn.execute(
        sql.SQL("SELECT count(*) FROM {}").format(qualified_table(source, edition))
    ).fetchone()
    assert count is not None
    assert count[0] > 0
