"""The ONSPD adapter and the load of the postcode directory (group B plan Task 7, DA-06; B2-6).
The lookup itself moved to the read package in batch 3 (R5): `packages/vestagraph-area-read`.

Facts about the directory come from the ONSPD User Guide, February 2025
(https://www.ons.gov.uk/file?uri=%2Faboutus%2Ftransparencyandgovernance%2Ffreedomofinformationfoi%2Fukpostcodesandcorrespondinglocalauthorityfebruary2025%2Fonspduserguidefeb2025.pdf),
as the real-data design (docs/superpowers/specs/2026-12-08-area-check-real-data-design.md,
"Postcode lookup") records them: `DOTERM` set and not older than `DOINTR` means retired;
`CTRY` `L93000001` is the Channel Islands and `M83000003` the Isle of Man; `OSGRDIND` 9 is no
grid reference and 6 is the postcode sector mean. The postcode rule is FE-90's official pattern.

The sample file `data/ons_postcode_directory_SYNTHETIC_sample.csv` is made up: it holds no
real ONSPD content, and its postcodes use the unused `NB` area.
"""

import io
import urllib.request
import zipfile
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import psycopg
import pytest
from vestagraph_pipeline.raw_store import LocalRawStore
from vestagraph_pipeline.register import load_register
from vestagraph_pipeline.run import FetchError, TidyError, run_source
from vestagraph_pipeline.sources.ons_postcode_directory import OnsPostcodeDirectory

Conn = psycopg.Connection[Any]
SAMPLE = Path(__file__).parent / "data" / "ons_postcode_directory_SYNTHETIC_sample.csv"
REGISTER = Path(__file__).parents[2] / "fixtures" / "reference" / "source-register.json"
SOURCE = "ons-postcode-directory"
NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)


class _FileAdapter(OnsPostcodeDirectory):
    """The real tidy step, with the sample file in place of a download."""

    def fetch(self, dest: Path) -> None:
        dest.write_bytes(SAMPLE.read_bytes())


@pytest.fixture
def loaded(conn: Conn, tmp_path: Path) -> Conn:
    """The synthetic sample loaded and live as the postcode directory."""
    source = load_register(REGISTER)[SOURCE]  # the real record: cleared, big, with its Table Schema
    adapter = _FileAdapter("https://example.invalid/onspd.csv")
    assert run_source(conn, LocalRawStore(tmp_path / "raw"), source, adapter, NOW) == "live"
    return conn


# --- the unique index the lookup relies on -------------------------------------------------


def test_run_source_postcode_directory_pcds_is_unique_indexed(loaded: Conn) -> None:
    definitions = [
        str(row[0])
        for row in loaded.execute(
            "SELECT indexdef FROM pg_indexes WHERE schemaname = 'area' "
            "AND tablename = 'ons_postcode_directory_e1'"
        ).fetchall()
    ]
    assert any("CREATE UNIQUE INDEX" in d and "(pcds)" in d for d in definitions)


# --- the adapter --------------------------------------------------------------------------


def test_onspd_tidy_sample_columns_and_rows() -> None:
    tidied = OnsPostcodeDirectory("https://example.invalid/x").tidy(SAMPLE)
    assert tuple(tidied.columns) == (
        "pcds",
        "dointr",
        "doterm",
        "oseast1m",
        "osnrth1m",
        "osgrdind",
        "ctry",
        "oslaua",
        "lsoa01",
        "lsoa11",
        "lsoa21",
        "pfa",
    )
    rows = {row[0]: row for row in tidied.rows}
    assert rows["NB1 4XY"][6] == "E92000001"
    assert rows["NB4 1AA"][3] is None  # blank is NULL, never zero or an empty string
    assert "NB0 1AA" not in rows  # Northern Ireland is not loaded (register restriction)
    # A crown dependency row keeps its country code and nothing else.
    assert rows["NB8 1AA"] == ("NB8 1AA", None, None, None, None, None, "L93000001", *[None] * 5)


def test_onspd_tidy_missing_column_tidy_error_without_value(tmp_path: Path) -> None:
    bad = tmp_path / "bad.csv"
    bad.write_text("pcds,ctry\nNB1 4XY,E92000001\n")
    with pytest.raises(TidyError) as caught:
        list(OnsPostcodeDirectory("https://example.invalid/x").tidy(bad).rows)
    assert "NB1" not in str(caught.value)


def test_onspd_tidy_bad_grid_value_names_line_and_column_not_value(tmp_path: Path) -> None:
    bad = tmp_path / "bad.csv"
    bad.write_text(
        "pcds,dointr,doterm,oseast1m,osnrth1m,osgrdind,ctry,oslaua,lsoa01,lsoa11,lsoa21,pfa\n"
        "NB1 4XY,198001,,400000,30O000,1,E92000001,E06999001,E01999001,E01999011,E01999021,E2\n"
    )
    with pytest.raises(TidyError) as caught:
        list(OnsPostcodeDirectory("https://example.invalid/x").tidy(bad).rows)
    assert str(caught.value) == "line 2, column osnrth1m: not a whole number"


def _zip(path: Path, members: dict[str, bytes]) -> Path:
    with zipfile.ZipFile(path, "w") as archive:
        for name, data in members.items():
            archive.writestr(name, data)
    return path


def test_onspd_tidy_zip_reads_only_the_directory_file(tmp_path: Path) -> None:
    # User Guide, Annex B: the file is "ONSPD_MMM_YYYY_UK"; name lookups sit in "Documents".
    raw = _zip(
        tmp_path / "raw",
        {
            "Data/ONSPD_FEB_2025_UK.csv": SAMPLE.read_bytes(),
            "Data/multi_csv/ONSPD_FEB_2025_UK_NB.csv": SAMPLE.read_bytes(),
            "Documents/Country names and codes UK.csv": b"CTRY25CD,CTRY25NM\nE92000001,England\n",
        },
    )
    rows = list(OnsPostcodeDirectory("https://example.invalid/x").tidy(raw).rows)
    assert len(rows) == 14  # the sample's fifteen rows less Northern Ireland, read once


def test_onspd_tidy_zip_without_directory_file_tidy_error(tmp_path: Path) -> None:
    raw = _zip(tmp_path / "raw", {"Documents/names.csv": b"a,b\n1,2\n"})
    with pytest.raises(TidyError):
        list(OnsPostcodeDirectory("https://example.invalid/x").tidy(raw).rows)


class _Response(io.BytesIO):
    def __init__(self, url: str) -> None:
        super().__init__(b"pcds\n")
        self._url = url

    def geturl(self) -> str:
        return self._url


class _Big(_Response):
    """A download of exactly 100 bytes."""

    def __init__(self, url: str) -> None:
        super().__init__(url)
        self.seek(0)
        self.write(b"x" * 100)
        self.seek(0)


def test_onspd_fetch_over_download_cap_fetch_error(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    from vestagraph_pipeline.sources import ons_postcode_directory as module

    monkeypatch.setattr(module, "MAX_DOWNLOAD_BYTES", 50)
    monkeypatch.setattr(
        urllib.request, "urlopen", lambda *a, **k: _Big("https://example.invalid/x")
    )
    with pytest.raises(FetchError):
        OnsPostcodeDirectory("https://example.invalid/x").fetch(tmp_path / "raw")


def test_onspd_fetch_at_download_cap_kept(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    from vestagraph_pipeline.sources import ons_postcode_directory as module

    monkeypatch.setattr(module, "MAX_DOWNLOAD_BYTES", 100)
    monkeypatch.setattr(
        urllib.request, "urlopen", lambda *a, **k: _Big("https://example.invalid/x")
    )
    OnsPostcodeDirectory("https://example.invalid/x").fetch(tmp_path / "raw")
    assert (tmp_path / "raw").stat().st_size == 100


def test_onspd_tidy_zip_declared_size_over_cap_tidy_error(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    from vestagraph_pipeline.sources import ons_postcode_directory as module

    monkeypatch.setattr(module, "MAX_UNCOMPRESSED_BYTES", 10)
    raw = _zip(tmp_path / "raw", {"Data/ONSPD_FEB_2025_UK.csv": SAMPLE.read_bytes()})
    with pytest.raises(TidyError):
        list(OnsPostcodeDirectory("https://example.invalid/x").tidy(raw).rows)


def test_onspd_tidy_zip_counted_size_over_cap_tidy_error(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    # The header can lie about the size, so the bytes read are counted too.
    from vestagraph_pipeline.sources import ons_postcode_directory as module

    size = len(SAMPLE.read_bytes())
    monkeypatch.setattr(module, "MAX_UNCOMPRESSED_BYTES", size - 1)
    monkeypatch.setattr(module, "_declared_size", lambda info: 0)
    raw = _zip(tmp_path / "raw", {"Data/ONSPD_FEB_2025_UK.csv": SAMPLE.read_bytes()})
    with pytest.raises(TidyError):
        list(OnsPostcodeDirectory("https://example.invalid/x").tidy(raw).rows)


class _TextAdapter(OnsPostcodeDirectory):
    def __init__(self, text: str) -> None:
        super().__init__("https://example.invalid/onspd.csv")
        self._text = text

    def fetch(self, dest: Path) -> None:
        dest.write_text(self._text)


_HEADER = "pcds,dointr,doterm,oseast1m,osnrth1m,osgrdind,ctry,oslaua,lsoa01,lsoa11,lsoa21,pfa\n"


@pytest.mark.parametrize(
    "row",
    [
        "NB1 4XY,198001,,400000,300000,1,X99999999,E06999001,,,,",  # unknown country code
        "NB1 4XY,198001,,400000,300000,7,E92000001,E06999001,,,,",  # marker 7 is not in the guide
        "NB1 4XY,198001,,4000000x,300000,1,E92000001,E06999001,,,,",  # easting not digits
        "NB1 4XY,198001,,400000,30000000,1,E92000001,E06999001,,,,",  # northing too long
    ],
)
def test_onspd_load_bad_value_not_live(conn: Conn, tmp_path: Path, row: str) -> None:
    source = load_register(REGISTER)[SOURCE]
    adapter = _TextAdapter(_HEADER + row + "\n")
    assert run_source(conn, LocalRawStore(tmp_path / "raw"), source, adapter, NOW) != "live"
