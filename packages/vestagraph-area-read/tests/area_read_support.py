"""Fixtures for the database store's tests: the pipeline's own migrated PostGIS test database
with the synthetic postcode directory loaded through the pipeline's own load and switch.

The read package never imports the pipeline in its source (import-linter); only its tests do.
"""

from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import psycopg
import pytest
from edition_support import conn, psycopg_url
from pipeline_support import database_url, pg_url
from vestagraph_pipeline.raw_store import LocalRawStore
from vestagraph_pipeline.register import load_register
from vestagraph_pipeline.run import run_source
from vestagraph_pipeline.sources.ons_postcode_directory import OnsPostcodeDirectory

__all__ = ["Conn", "conn", "database_url", "loaded", "pg_url", "psycopg_url"]

Conn = psycopg.Connection[Any]
_PACKAGES = Path(__file__).resolve().parents[2]
SAMPLE = (
    _PACKAGES
    / "vestagraph-pipeline"
    / "tests"
    / "data"
    / ("ons_postcode_directory_SYNTHETIC_sample.csv")
)
REGISTER = _PACKAGES / "fixtures" / "reference" / "source-register.json"
SOURCE = "ons-postcode-directory"
NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)


class _FileAdapter(OnsPostcodeDirectory):
    """The real tidy step, with the sample file in place of a download."""

    def fetch(self, dest: Path) -> None:
        dest.write_bytes(SAMPLE.read_bytes())


@pytest.fixture
def loaded(conn: Conn, tmp_path: Path) -> Conn:
    """The synthetic sample loaded and live as the postcode directory."""
    source = load_register(REGISTER)[SOURCE]
    adapter = _FileAdapter("https://example.invalid/onspd.csv")
    assert run_source(conn, LocalRawStore(tmp_path / "raw"), source, adapter, NOW) == "live"
    return conn
