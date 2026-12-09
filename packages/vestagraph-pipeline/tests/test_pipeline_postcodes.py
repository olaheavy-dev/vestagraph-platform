"""The postcode lookup and the ONSPD adapter (group B plan Task 7, DA-06; ticket B2-6).

Facts about the directory come from the ONSPD User Guide, February 2025
(https://www.ons.gov.uk/file?uri=%2Faboutus%2Ftransparencyandgovernance%2Ffreedomofinformationfoi%2Fukpostcodesandcorrespondinglocalauthorityfebruary2025%2Fonspduserguidefeb2025.pdf),
as the real-data design (docs/superpowers/specs/2026-12-08-area-check-real-data-design.md,
"Postcode lookup") records them: `DOTERM` set and not older than `DOINTR` means retired;
`CTRY` `L93000001` is the Channel Islands and `M83000003` the Isle of Man; `OSGRDIND` 9 is no
grid reference and 6 is the postcode sector mean. The postcode rule is FE-90's official pattern.

The sample file `data/ons_postcode_directory_SYNTHETIC_sample.csv` is made up: it holds no
real ONSPD content, and its postcodes use the unused `NB` area.
"""

import http.client
import io
import json
import logging
import traceback
import urllib.request
import zipfile
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from urllib.error import URLError

import psycopg
import pytest
from vestagraph_pipeline.postcodes import (
    PostcodeLookupFailed,
    lookup_postcode,
    normalise_postcode,
)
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


# --- normalise_postcode -------------------------------------------------------------------


def test_normalise_postcode_mixed_case_spacing_canonical() -> None:
    assert normalise_postcode(" nb1  4xy ") == "NB1 4XY"


def test_normalise_postcode_no_space_canonical() -> None:
    assert normalise_postcode("nb14xy") == "NB1 4XY"


def test_normalise_postcode_letters_only_none() -> None:
    assert normalise_postcode("hello") is None


def test_normalise_postcode_second_letter_i_none() -> None:
    # FE-90: the second letter of an outward code is A to H or J to Y.
    assert normalise_postcode("NI1 4XY") is None


def test_normalise_postcode_gir_allowed() -> None:
    assert normalise_postcode("gir0aa") == "GIR 0AA"


def _format_cases() -> list[dict[str, Any]]:
    path = Path(__file__).parents[2] / "fixtures" / "test-cases" / "postcode-format.json"
    cases: list[dict[str, Any]] = json.loads(path.read_text())["cases"]
    return cases


@pytest.mark.parametrize("case", _format_cases(), ids=lambda case: str(case["id"]))
def test_normalise_postcode_fe90_worked_cases_agree(case: dict[str, Any]) -> None:
    # The same worked cases the web app's rule is tested against.
    expected = case["normalised"] if case["complete"] else None
    assert normalise_postcode(case["input"]) == expected


# --- lookup_postcode: one test per outcome ------------------------------------------------


def test_lookup_postcode_live_england_found(loaded: Conn) -> None:
    result = lookup_postcode(loaded, " nb1  4xy")
    assert result.outcome == "found"
    assert result.postcode == "NB1 4XY"
    assert (result.easting, result.northing) == (400000, 300000)
    assert result.quality == 1
    assert result.council == "E06999001"
    assert (result.lsoa01, result.lsoa11, result.lsoa21) == (
        "E01999001",
        "E01999011",
        "E01999021",
    )
    assert result.police_force == "E23999001"
    assert result.retired_on is None


def test_lookup_postcode_terminated_retired(loaded: Conn) -> None:
    result = lookup_postcode(loaded, "NB2 1AA")
    assert result.outcome == "retired"
    assert result.retired_on == "2020-03"


def test_lookup_postcode_reintroduced_after_termination_found(loaded: Conn) -> None:
    # DOINTR (2020-01) is newer than DOTERM (2015-01): the postcode is live again.
    result = lookup_postcode(loaded, "NB3 1AA")
    assert result.outcome == "found"
    assert result.retired_on is None


def test_lookup_postcode_not_in_directory_unknown(loaded: Conn) -> None:
    assert lookup_postcode(loaded, "NB1 9ZZ").outcome == "unknown"


def test_lookup_postcode_malformed_not_a_postcode(loaded: Conn) -> None:
    assert lookup_postcode(loaded, "hello").outcome == "not-a-postcode"


def test_lookup_postcode_wales_not_covered_nation(loaded: Conn) -> None:
    result = lookup_postcode(loaded, "NB6 1AA")
    assert (result.outcome, result.nation) == ("not-covered-nation", "wales")


def test_lookup_postcode_scotland_not_covered_nation(loaded: Conn) -> None:
    result = lookup_postcode(loaded, "NB7 1AA")
    assert (result.outcome, result.nation) == ("not-covered-nation", "scotland")


def test_lookup_postcode_wales_sector_mean_not_covered_nation(loaded: Conn) -> None:
    # Founder, 9 Dec 2026, "Nation first (Recommended)": the nation is checked before no-location,
    # so a Welsh postcode with marker 6 is "not covered", never "no location".
    result = lookup_postcode(loaded, "NB10 1AA")
    assert (result.outcome, result.nation) == ("not-covered-nation", "wales")


def test_lookup_postcode_scotland_no_grid_reference_not_covered_nation(loaded: Conn) -> None:
    result = lookup_postcode(loaded, "NB11 1AA")
    assert (result.outcome, result.nation) == ("not-covered-nation", "scotland")


def test_lookup_postcode_doterm_equal_to_dointr_retired(loaded: Conn) -> None:
    result = lookup_postcode(loaded, "NB12 1AA")
    assert (result.outcome, result.retired_on) == ("retired", "2020-01")


def test_lookup_postcode_england_point_blank_marker_no_location(loaded: Conn) -> None:
    result = lookup_postcode(loaded, "NB13 1AA")
    assert result.outcome == "no-location"
    assert result.easting is None


def test_lookup_postcode_england_marker_1_blank_easting_no_location(loaded: Conn) -> None:
    result = lookup_postcode(loaded, "NB14 1AA")
    assert result.outcome == "no-location"
    assert result.northing is None


class _OneRow:
    def __init__(self, row: tuple[Any, ...]) -> None:
        self._row = row

    def execute(self, query: object, params: tuple[str, ...]) -> _OneRow:
        return self

    def fetchone(self) -> tuple[Any, ...]:
        return self._row


def test_lookup_postcode_unexpected_country_code_lookup_failed() -> None:
    # Not "unknown": the web app words that as "may be too new", which is untrue here.
    row = (None, None, "400000", "300000", "1", "X99999999", None, None, None, None, None)
    with pytest.raises(PostcodeLookupFailed) as caught:
        lookup_postcode(_OneRow(row), "NB1 4XY")  # type: ignore[arg-type]
    assert str(caught.value) == "postcode lookup failed"


def test_lookup_postcode_bt_not_covered_ni(loaded: Conn) -> None:
    # Northern Ireland rows are never loaded, so the prefix alone decides.
    result = lookup_postcode(loaded, "BT1 1AA")
    assert (result.outcome, result.nation) == ("not-covered-ni", "northern-ireland")


def test_lookup_postcode_channel_islands_not_covered_crown_dependency(loaded: Conn) -> None:
    result = lookup_postcode(loaded, "NB8 1AA")
    assert (result.outcome, result.nation) == ("not-covered-crown-dependency", "crown-dependency")


def test_lookup_postcode_isle_of_man_not_covered_crown_dependency(loaded: Conn) -> None:
    assert lookup_postcode(loaded, "NB9 1AA").outcome == "not-covered-crown-dependency"


def test_lookup_postcode_no_grid_reference_no_location(loaded: Conn) -> None:
    assert lookup_postcode(loaded, "NB4 1AA").outcome == "no-location"


def test_lookup_postcode_sector_mean_no_location(loaded: Conn) -> None:
    # Marker 6 has a point, but it is the sector's mean, so no distance can be quoted.
    result = lookup_postcode(loaded, "NB5 1AA")
    assert result.outcome == "no-location"
    assert result.easting is None
    assert result.northing is None


def test_lookup_postcode_northern_ireland_row_never_loaded(loaded: Conn) -> None:
    assert lookup_postcode(loaded, "NB0 1AA").outcome == "unknown"


# --- privacy ------------------------------------------------------------------------------


def test_lookup_postcode_query_binds_text_with_no_cast() -> None:
    from vestagraph_pipeline import postcodes

    query = postcodes._QUERY
    assert "pcds = %s" in query
    assert "::" not in query
    assert "cast" not in query.lower()
    assert "lower(" not in query.lower()
    assert "upper(" not in query.lower()


def test_lookup_postcode_any_outcome_postcode_not_logged(
    loaded: Conn, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.DEBUG)
    for text in ("NB1 4XY", "NB2 1AA", "NB1 9ZZ", "hello", "BT1 1AA", "NB6 1AA", "NB4 1AA"):
        lookup_postcode(loaded, text)
    assert "NB1" not in caplog.text
    assert "4XY" not in caplog.text
    assert "9ZZ" not in caplog.text


class _ExplodingConnection:
    """Raises a database error whose message repeats the bound value, as PostgreSQL's can."""

    def execute(self, query: object, params: tuple[str, ...]) -> Any:
        raise psycopg.errors.DataException(f'invalid input "{params[0]}"')


def test_lookup_postcode_database_error_postcode_absent() -> None:
    with pytest.raises(PostcodeLookupFailed) as caught:
        lookup_postcode(_ExplodingConnection(), "NB1 4XY")  # type: ignore[arg-type]
    error = caught.value
    assert str(error) == "postcode lookup failed"
    assert error.__cause__ is None
    assert error.__context__ is None
    assert "NB1" not in "".join(traceback.format_exception_only(error))


def test_lookup_postcode_real_database_error_postcode_absent(conn: Conn) -> None:
    # No postcode directory is loaded here, so the view is missing: a real PostgreSQL error.
    with pytest.raises(PostcodeLookupFailed) as caught:
        lookup_postcode(conn, "NB1 4XY")
    assert caught.value.__cause__ is None
    assert caught.value.__context__ is None
    assert "NB1" not in "".join(traceback.format_exception_only(caught.value))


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


def test_onspd_fetch_network_failure_fetch_error(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    def refuse(*args: object, **kwargs: object) -> None:
        raise URLError("https://secret.example/onspd")

    monkeypatch.setattr(urllib.request, "urlopen", refuse)
    with pytest.raises(FetchError):
        OnsPostcodeDirectory("https://example.invalid/x").fetch(tmp_path / "raw")


def test_onspd_fetch_plain_http_fetch_error(tmp_path: Path) -> None:
    with pytest.raises(FetchError):
        OnsPostcodeDirectory("http://example.invalid/x").fetch(tmp_path / "raw")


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


def test_onspd_fetch_redirect_to_plain_http_fetch_error(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setattr(
        urllib.request, "urlopen", lambda *a, **k: _Response("http://example.invalid/x")
    )
    with pytest.raises(FetchError):
        OnsPostcodeDirectory("https://example.invalid/x").fetch(tmp_path / "raw")


def test_onspd_fetch_cut_short_fetch_error(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    class _CutShort(_Response):
        def read(self, size: int | None = -1) -> bytes:
            raise http.client.IncompleteRead(b"", 10)

    monkeypatch.setattr(
        urllib.request, "urlopen", lambda *a, **k: _CutShort("https://example.invalid/x")
    )
    with pytest.raises(FetchError):
        OnsPostcodeDirectory("https://example.invalid/x").fetch(tmp_path / "raw")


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


class _RealResponse(http.client.HTTPResponse):
    """A real `http.client.HTTPResponse` read from bytes, with the `geturl` urllib adds."""

    def __init__(self, head_length: int | None, body: bytes) -> None:
        length = b"" if head_length is None else b"Content-Length: %d\r\n" % head_length
        raw = b"HTTP/1.1 200 OK\r\n" + length + b"\r\n" + body

        class _Socket:
            def makefile(self, *_: object, **__: object) -> io.BytesIO:
                return io.BytesIO(raw)

        super().__init__(_Socket())  # type: ignore[arg-type]
        self.begin()

    def geturl(self) -> str:
        return "https://example.invalid/x"


def test_onspd_fetch_closed_early_without_incomplete_read_is_fetch_error(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Real HTTPResponse: 10 bytes sent, 20 declared; read() ends cleanly, no IncompleteRead.
    monkeypatch.setattr(urllib.request, "urlopen", lambda *a, **k: _RealResponse(20, b"0123456789"))
    with pytest.raises(FetchError) as raised:
        OnsPostcodeDirectory("https://example.invalid/x").fetch(tmp_path / "raw")
    assert "example.invalid" not in str(raised.value)


def test_onspd_fetch_matching_declared_length_is_kept(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(urllib.request, "urlopen", lambda *a, **k: _RealResponse(10, b"0123456789"))
    OnsPostcodeDirectory("https://example.invalid/x").fetch(tmp_path / "raw")
    assert (tmp_path / "raw").read_bytes() == b"0123456789"


def test_onspd_fetch_without_declared_length_is_kept(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(
        urllib.request, "urlopen", lambda *a, **k: _RealResponse(None, b"0123456789")
    )
    OnsPostcodeDirectory("https://example.invalid/x").fetch(tmp_path / "raw")
    assert (tmp_path / "raw").read_bytes() == b"0123456789"
