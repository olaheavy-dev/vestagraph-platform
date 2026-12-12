"""The synthetic ONSPD sample, loaded and live: shared by the pipeline's and the read package's
tests (one copy, so a new required column in the sample is fixed in one place)."""

import io
import re
import zipfile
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


# The real archive's council names file (ONSPD November 2026, read 12 Dec 2026): the member
# `Documents/LAD Local Authority District names and codes UK as at 04_25.csv`, header
# `LAD25CD,LAD25NM,LAD25NMW`.
NAMES_MEMBER = "Documents/LAD Local Authority District names and codes UK as at 04_25.csv"
MAIN_MEMBER = "Data/ONSPD_NOV_2026_UK.csv"
_LAD_CODE = re.compile(r"\b(?:[EWS]0[6-9]|S12|N09|L99)[0-9]{6}\b")
_SYNTHETIC_NAMES = {
    "E06999001": "Northbridge",
    "W06999001": "Westvale",
    "S12999001": "Northfells",
}


def names_file(*texts: bytes) -> bytes:
    """A synthetic council names file naming every council code found in the given CSV texts."""
    codes = sorted({m for text in texts for m in _LAD_CODE.findall(text.decode("utf-8-sig"))})
    lines = ["LAD25CD,LAD25NM,LAD25NMW"]
    lines += [f"{code},{_SYNTHETIC_NAMES.get(code, 'Council ' + code)}," for code in codes]
    return ("\n".join(lines) + "\n").encode()


def write_archive(path: Path, members: dict[str, bytes], *, names: bool = True) -> Path:
    """A zip like the publisher's: the given members, plus (unless `names` is false or the caller
    gave one) a synthetic council names file for every council code in the CSV members."""
    members = dict(members)
    if names and not any(m.startswith("Documents/LAD ") for m in members):
        members[NAMES_MEMBER] = names_file(*(v for k, v in members.items() if k.endswith(".csv")))
    with zipfile.ZipFile(path, "w") as archive:
        for name, data in members.items():
            archive.writestr(name, data)
    return path


def archive_of(csv: Path, dest: Path | None = None) -> Path:
    """The CSV file as the main member of a synthetic archive with its names file."""
    return write_archive(dest or csv.with_suffix(".zip"), {MAIN_MEMBER: csv.read_bytes()})


def sample_archive_bytes() -> bytes:
    buffer = io.BytesIO()
    members = {MAIN_MEMBER: SAMPLE.read_bytes()}
    members[NAMES_MEMBER] = names_file(members[MAIN_MEMBER])
    with zipfile.ZipFile(buffer, "w") as archive:
        for name, data in members.items():
            archive.writestr(name, data)
    return buffer.getvalue()


class FileAdapter(OnsPostcodeDirectory):
    """The real tidy step, with the sample archive in place of a download."""

    def fetch(self, dest: Path) -> None:
        dest.write_bytes(sample_archive_bytes())


@pytest.fixture
def loaded(conn: Conn, tmp_path: Path) -> Conn:
    """The synthetic sample loaded and live as the postcode directory."""
    source = load_register(REGISTER)[SOURCE]  # the real record: cleared, big, with its Table Schema
    adapter = FileAdapter("https://example.invalid/onspd.csv")
    assert run_source(conn, LocalRawStore(tmp_path / "raw"), source, adapter, NOW) == "live"
    return conn
