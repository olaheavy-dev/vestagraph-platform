"""The police recorded crime adapter (plan Task 6, ticket B2-7b).

The samples are synthetic (tests/samples/README.md): the publisher's 12-column header, made-up
forces, ids, streets and points. The publisher's ZIP layout is built here. No real content.

Worked by hand from the samples (newest month 2026-10):

* `nb-alpha` has 3 crimes: a burglary at (-1.500001, 52.000002), a shoplifting at
  (-1.500500, 52.000100) and an anti-social behaviour crime with no location.
* `nb-beta` has 2 crimes: a burglary at (0.250000, 53.500000) and a vehicle crime at
  (0.250100, 53.500100).
* The older month (2026-09) has 1 more crime, which must not be read: 3 + 2 = 5 rows.
* The publisher's month is October 2026, so `publisher_date` is 2026-10-01.
"""

import http.client
import io
import urllib.error
import urllib.request
import zipfile
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

import psycopg
import pytest
from vestagraph_pipeline.raw_store import LocalRawStore
from vestagraph_pipeline.register import SourceRecord, load_register
from vestagraph_pipeline.run import FetchError, TidyError, run_source
from vestagraph_pipeline.sources import police_uk_crime as source

SAMPLES = Path(__file__).parent / "samples"
REGISTER = Path(__file__).parents[2] / "fixtures" / "reference" / "source-register.json"
NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
Conn = psycopg.Connection[Any]


def sample(name: str) -> str:
    return (SAMPLES / f"police_uk_crime_synthetic_{name}.csv").read_text(encoding="utf-8")


def make_zip(path: Path, files: dict[str, str] | None = None) -> Path:
    """The publisher's layout: a month folder, and a street CSV (with a BOM) per force."""
    if files is None:
        files = {
            "2026-09/2026-09-nb-alpha-street.csv": sample("older"),
            "2026-10/2026-10-nb-alpha-street.csv": sample("alpha"),
            "2026-10/2026-10-nb-beta-street.csv": sample("beta"),
        }
    with zipfile.ZipFile(path, "w") as archive:
        for name, text in files.items():
            archive.writestr(name, b"\xef\xbb\xbf" + text.encode("utf-8"))
        # Files the adapter must ignore.
        archive.writestr("2026-10/2026-10-nb-alpha-outcomes.csv", b"not read")
        archive.writestr("2026-10/2026-10-nb-alpha-stop-and-search.csv", b"not read")
    return path


def tidy_rows(raw: Path) -> list[tuple[str | None, ...]]:
    return list(source.ADAPTER.tidy(raw).rows)


def test_tidy_good_sample_expected_rows(tmp_path: Path) -> None:
    result = source.ADAPTER.tidy(make_zip(tmp_path / "raw"))
    assert tuple(result.columns) == ("force", "month", "crime_type", "longitude", "latitude")
    assert sorted(result.rows, key=lambda r: (r[0] or "", r[3] or "")) == [
        ("nb-alpha", "2026-10", "Anti-social behaviour", None, None),
        ("nb-alpha", "2026-10", "Burglary", "-1.500001", "52.000002"),
        ("nb-alpha", "2026-10", "Shoplifting", "-1.500500", "52.000100"),
        ("nb-beta", "2026-10", "Burglary", "0.250000", "53.500000"),
        ("nb-beta", "2026-10", "Vehicle crime", "0.250100", "53.500100"),
    ]


def test_tidy_publisher_month_becomes_publisher_date(tmp_path: Path) -> None:
    result = source.ADAPTER.tidy(make_zip(tmp_path / "raw"))
    assert result.publisher_date == date(2026, 10, 1)


def test_tidy_forces_are_those_with_a_street_file_in_the_newest_month(tmp_path: Path) -> None:
    files = {
        "2026-09/2026-09-nb-alpha-street.csv": sample("older"),
        "2026-09/2026-09-nb-beta-street.csv": sample("older"),
        "2026-10/2026-10-nb-alpha-street.csv": sample("alpha"),
    }
    rows = tidy_rows(make_zip(tmp_path / "raw", files))
    # nb-beta supplied September but not October, so it is not among October's forces.
    assert {row[0] for row in rows} == {"nb-alpha"}


def test_tidy_renamed_column_fails_naming_it(tmp_path: Path) -> None:
    renamed = sample("alpha").replace("Crime type", "Offence type")
    files = {"2026-10/2026-10-nb-alpha-street.csv": renamed}
    with pytest.raises(TidyError) as raised:
        source.ADAPTER.tidy(make_zip(tmp_path / "raw", files))
    assert "Crime type" in str(raised.value)
    assert "SYN-A1" not in str(raised.value)


def test_tidy_missing_value_stays_none(tmp_path: Path) -> None:
    rows = tidy_rows(make_zip(tmp_path / "raw"))
    nowhere = next(row for row in rows if row[2] == "Anti-social behaviour")
    assert nowhere[3] is None
    assert nowhere[4] is None


def test_tidy_missing_crime_type_stays_none(tmp_path: Path) -> None:
    blank = sample("alpha").replace("Shoplifting", "")
    files = {"2026-10/2026-10-nb-alpha-street.csv": blank}
    rows = tidy_rows(make_zip(tmp_path / "raw", files))
    assert [row[2] for row in rows] == ["Burglary", None, "Anti-social behaviour"]


def test_tidy_keeps_no_name_id_or_street(tmp_path: Path) -> None:
    rows = tidy_rows(make_zip(tmp_path / "raw"))
    flat = " ".join(str(cell) for row in rows for cell in row)
    for dropped in ("SYN-", "Example", "Synthetic", "E019"):
        assert dropped not in flat


def test_tidy_text_in_a_point_fails_without_the_value(tmp_path: Path) -> None:
    broken = sample("alpha").replace("-1.500001", "SECRET")
    files = {"2026-10/2026-10-nb-alpha-street.csv": broken}
    with pytest.raises(TidyError) as raised:
        tidy_rows(make_zip(tmp_path / "raw", files))
    assert "SECRET" not in str(raised.value)
    assert "longitude" in str(raised.value)


def test_tidy_month_cell_not_the_folders_fails(tmp_path: Path) -> None:
    wrong = sample("alpha").replace("2026-10", "2026-08")
    files = {"2026-10/2026-10-nb-alpha-street.csv": wrong}
    with pytest.raises(TidyError) as raised:
        tidy_rows(make_zip(tmp_path / "raw", files))
    assert "month" in str(raised.value)


def test_tidy_street_file_without_crimes_fails(tmp_path: Path) -> None:
    header_only = sample("alpha").split("\n")[0] + "\n"
    files = {"2026-10/2026-10-nb-alpha-street.csv": header_only}
    with pytest.raises(TidyError) as raised:
        tidy_rows(make_zip(tmp_path / "raw", files))
    assert "no crimes" in str(raised.value)


def test_tidy_zero_byte_street_file_fails(tmp_path: Path) -> None:
    path = tmp_path / "raw"
    with zipfile.ZipFile(path, "w") as archive:
        archive.writestr("2026-10/2026-10-nb-alpha-street.csv", b"")
    with pytest.raises(TidyError) as raised:
        source.ADAPTER.tidy(path)
    assert "empty" in str(raised.value)


def test_tidy_odd_member_names_ignored(tmp_path: Path) -> None:
    # Only `<month>/<month>-<force>-street.csv` counts: a street file in the wrong folder, one
    # with a path before the month, an upper-case force and a newer folder holding only another
    # kind of file are all ignored, so the newest month is still 2026-10 with the two forces.
    files = {
        "2026-10/2026-10-nb-alpha-street.csv": sample("alpha"),
        "2026-10/2026-10-nb-beta-street.csv": sample("beta"),
        "2026-10/2026-09-nb-gamma-street.csv": sample("older"),
        "../2026-12/2026-12-nb-gamma-street.csv": sample("alpha"),
        "x/2026-12/2026-12-nb-gamma-street.csv": sample("alpha"),
        "2026-12/2026-12-NB-GAMMA-street.csv": sample("alpha"),
        "2026-11/2026-11-nb-alpha-outcomes.csv": sample("alpha"),
    }
    result = source.ADAPTER.tidy(make_zip(tmp_path / "raw", files))
    assert result.publisher_date == date(2026, 10, 1)
    assert {row[0] for row in result.rows} == {"nb-alpha", "nb-beta"}


def test_tidy_invalid_newest_month_fails(tmp_path: Path) -> None:
    files = {
        "2026-10/2026-10-nb-alpha-street.csv": sample("alpha"),
        "2026-13/2026-13-nb-alpha-street.csv": sample("alpha"),
    }
    with pytest.raises(TidyError) as raised:
        source.ADAPTER.tidy(make_zip(tmp_path / "raw", files))
    assert "not a valid month" in str(raised.value)


def test_tidy_force_twice_in_the_newest_month_fails(tmp_path: Path) -> None:
    path = tmp_path / "raw"
    name = "2026-10/2026-10-nb-alpha-street.csv"
    with zipfile.ZipFile(path, "w") as archive:
        archive.writestr(name, sample("alpha").encode("utf-8"))
        with pytest.warns(UserWarning, match="Duplicate name"):
            archive.writestr(name, sample("alpha").encode("utf-8"))
    with pytest.raises(TidyError) as raised:
        source.ADAPTER.tidy(path)
    assert "two street files" in str(raised.value)


def test_tidy_no_street_files_fails(tmp_path: Path) -> None:
    path = tmp_path / "raw"
    with zipfile.ZipFile(path, "w") as archive:
        archive.writestr("readme.txt", b"no data")
    with pytest.raises(TidyError):
        source.ADAPTER.tidy(path)


def test_tidy_not_a_zip_fails(tmp_path: Path) -> None:
    path = tmp_path / "raw"
    path.write_bytes(b"<html>an error page</html>")
    with pytest.raises(TidyError):
        source.ADAPTER.tidy(path)


def test_tidy_damaged_member_fails_as_tidy_error(tmp_path: Path) -> None:
    # Stored, not compressed, so one byte of the last row can be changed in place. Many rows
    # come first, so the header read does not reach the end: the CRC mismatch shows only while
    # the rows stream.
    lines = sample("beta").split("\n")
    text = "\n".join([lines[0], *[lines[1]] * 5000, lines[2]]) + "\n"
    path = tmp_path / "raw"
    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_STORED) as archive:
        archive.writestr("2026-10/2026-10-nb-beta-street.csv", text.encode("utf-8"))
    data = path.read_bytes()
    assert data.count(b"SYN-B2") == 1
    path.write_bytes(data.replace(b"SYN-B2", b"SYN-B3"))
    with pytest.raises(TidyError):
        tidy_rows(path)


def test_tidy_member_larger_than_allowed_fails(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(source, "_MAX_MEMBER_BYTES", 10)
    with pytest.raises(TidyError) as raised:
        source.ADAPTER.tidy(make_zip(tmp_path / "raw"))
    assert "larger" in str(raised.value)


def test_tidy_member_that_grows_past_the_limit_while_read_fails(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # The declared size is checked first; the bytes actually read are counted as well, so a
    # member whose header understates its size still stops. The header line is 125 bytes: allow
    # that, but not the rows.
    path = make_zip(tmp_path / "raw")
    header_size = len(sample("alpha").split("\n")[0]) + 4
    monkeypatch.setattr(source, "_MAX_MEMBER_BYTES", header_size)
    monkeypatch.setattr(source, "_check_declared_size", lambda info: None)
    with pytest.raises(TidyError) as raised:
        tidy_rows(path)
    assert "larger" in str(raised.value)


# -- fetch --------------------------------------------------------------------------------------


def test_fetch_any_failure_is_fetch_error(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    def fail(*_: object, **__: object) -> None:
        raise urllib.error.URLError("https://example.invalid/secret-path")

    monkeypatch.setattr(urllib.request, "urlopen", fail)
    with pytest.raises(FetchError) as raised:
        source.ADAPTER.fetch(tmp_path / "raw")
    assert "example.invalid" not in str(raised.value)


class Response(io.BytesIO):
    """Stands in for `urlopen`'s response: the body and the address it finally came from."""

    def __init__(self, body: bytes, url: str = source.DOWNLOAD_URL) -> None:
        super().__init__(body)
        self.url = url

    def geturl(self) -> str:
        return self.url

    def __enter__(self) -> Response:
        return self

    def __exit__(self, *_: object) -> None:
        self.close()


def test_fetch_writes_the_response_to_the_file(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(urllib.request, "urlopen", lambda *a, **k: Response(b"zip bytes"))
    dest = tmp_path / "raw"
    source.ADAPTER.fetch(dest)
    assert dest.read_bytes() == b"zip bytes"


def test_fetch_larger_than_allowed_fails(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(source, "_MAX_DOWNLOAD_BYTES", 4)
    monkeypatch.setattr(urllib.request, "urlopen", lambda *a, **k: Response(b"zip bytes"))
    with pytest.raises(FetchError) as raised:
        source.ADAPTER.fetch(tmp_path / "raw")
    assert "larger" in str(raised.value)


def test_fetch_redirect_off_https_fails(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    downgraded = Response(b"zip bytes", url="http://example.invalid/secret-path")
    monkeypatch.setattr(urllib.request, "urlopen", lambda *a, **k: downgraded)
    with pytest.raises(FetchError) as raised:
        source.ADAPTER.fetch(tmp_path / "raw")
    assert "example.invalid" not in str(raised.value)


def test_fetch_http_exception_is_fetch_error(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    import http.client

    def fail(*_: object, **__: object) -> None:
        raise http.client.IncompleteRead(b"x")

    monkeypatch.setattr(urllib.request, "urlopen", fail)
    with pytest.raises(FetchError):
        source.ADAPTER.fetch(tmp_path / "raw")


# -- the register record and the loader -----------------------------------------------------------


def register_record() -> SourceRecord:
    return load_register(REGISTER)[source.SOURCE_ID]


def test_register_table_schema_names_match_the_adapter_columns() -> None:
    fields = register_record().fields
    assert fields is not None
    assert [f.name for f in fields] == list(source.COLUMNS)
    required = {f.name for f in fields if f.required}
    assert required == {"force", "month", "crime_type"}
    assert register_record().cadence == "monthly"
    # About 1.7 GB a month: the raw file is kept only until its edition is live.
    assert register_record().big_source is True


class ZipAdapter:
    """The real adapter's `tidy`, with `fetch` copying a prepared ZIP instead of downloading."""

    def __init__(self, zipped: Path) -> None:
        self.zipped = zipped

    def fetch(self, dest: Path) -> None:
        dest.write_bytes(self.zipped.read_bytes())

    def tidy(self, raw: Path) -> Any:
        return source.ADAPTER.tidy(raw)


@pytest.fixture
def store(tmp_path: Path) -> LocalRawStore:
    return LocalRawStore(tmp_path / "raw-store")


def test_run_source_good_sample_goes_live_with_register_checks(
    conn: Conn, store: LocalRawStore, tmp_path: Path
) -> None:
    outcome = run_source(
        conn, store, register_record(), ZipAdapter(make_zip(tmp_path / "good.zip")), NOW
    )
    assert outcome == "live"
    count = conn.execute("SELECT count(*) FROM area.police_uk_crime_current").fetchone()
    assert count == (5,)
    forces = conn.execute(
        "SELECT DISTINCT force FROM area.police_uk_crime_current ORDER BY 1"
    ).fetchall()
    assert forces == [("nb-alpha",), ("nb-beta",)]
    edition = conn.execute(
        "SELECT publisher_date FROM area.editions WHERE source = %s AND status = 'live'",
        (source.SOURCE_ID,),
    ).fetchone()
    assert edition == (date(2026, 10, 1),)


def test_run_source_unknown_crime_type_fails_the_checks(
    conn: Conn, store: LocalRawStore, tmp_path: Path
) -> None:
    odd = sample("beta").replace("Vehicle crime", "Made-up category")
    files = {"2026-10/2026-10-nb-beta-street.csv": odd}
    zipped = make_zip(tmp_path / "odd.zip", files)
    outcome = run_source(conn, store, register_record(), ZipAdapter(zipped), NOW)
    assert outcome == "failed"
    failure = conn.execute(
        "SELECT last_failure FROM area.source_state WHERE source = %s", (source.SOURCE_ID,)
    ).fetchone()
    assert failure == ("checks-failed",)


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


def test_police_fetch_closed_early_without_incomplete_read_is_fetch_error(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Real HTTPResponse: 10 bytes sent, 20 declared; read() ends cleanly, no IncompleteRead.
    monkeypatch.setattr(urllib.request, "urlopen", lambda *a, **k: _RealResponse(20, b"0123456789"))
    with pytest.raises(FetchError) as raised:
        source.ADAPTER.fetch(tmp_path / "raw")
    assert "example.invalid" not in str(raised.value)


def test_police_fetch_matching_declared_length_is_kept(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(urllib.request, "urlopen", lambda *a, **k: _RealResponse(10, b"0123456789"))
    source.ADAPTER.fetch(tmp_path / "raw")
    assert (tmp_path / "raw").read_bytes() == b"0123456789"


def test_police_fetch_without_declared_length_is_kept(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(
        urllib.request, "urlopen", lambda *a, **k: _RealResponse(None, b"0123456789")
    )
    source.ADAPTER.fetch(tmp_path / "raw")
    assert (tmp_path / "raw").read_bytes() == b"0123456789"
