"""The synthetic ONSPD sample, loaded and live: shared by the pipeline's and the read package's
tests (one copy, so a new required column in the sample is fixed in one place)."""

from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import psycopg
import pytest
from vestagraph_pipeline.raw_store import LocalRawStore
from vestagraph_pipeline.register import load_register
from vestagraph_pipeline.run import run_source
from vestagraph_pipeline.sources.ons_postcode_directory import OnsPostcodeDirectory

Conn = psycopg.Connection[Any]
SAMPLE = Path(__file__).parent / "data" / "ons_postcode_directory_SYNTHETIC_sample.csv"
REGISTER = Path(__file__).parents[2] / "fixtures" / "reference" / "source-register.json"
SOURCE = "ons-postcode-directory"
NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)


class FileAdapter(OnsPostcodeDirectory):
    """The real tidy step, with the sample file in place of a download."""

    def fetch(self, dest: Path) -> None:
        dest.write_bytes(SAMPLE.read_bytes())


@pytest.fixture
def loaded(conn: Conn, tmp_path: Path) -> Conn:
    """The synthetic sample loaded and live as the postcode directory."""
    source = load_register(REGISTER)[SOURCE]  # the real record: cleared, big, with its Table Schema
    adapter = FileAdapter("https://example.invalid/onspd.csv")
    assert run_source(conn, LocalRawStore(tmp_path / "raw"), source, adapter, NOW) == "live"
    return conn
