"""The Environment Agency flood-risk-by-postcode adapter (plan Task 6, ticket B2-7a).

The sample is synthetic (tests/samples/README.md): it has the publisher's header and column order,
made-up postcodes, and the publisher's ZIP layout is built here. No real content is stored.

Worked by hand from `ea_flood_risk_postcode_synthetic.csv`:

* NB1 4XY: 23 properties, 21 residential, 2 non-residential. Very low 4 (all residential), low 13
  (11 residential, 2 non-residential), medium 6 (all residential), high 0. 4 + 13 + 6 = 23.
* NB1 4X*: a starred postcode kept as published: 5 properties, none in any category.
* NB2 1AA: 10 properties; the residential count in the high category is an empty cell, so `None`.
"""

import http.client
import io
import urllib.error
import urllib.request
import zipfile
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import psycopg
import pytest
from vestagraph_pipeline.raw_store import LocalRawStore
from vestagraph_pipeline.register import SourceRecord, load_register
from vestagraph_pipeline.run import FetchError, TidyError, run_source
from vestagraph_pipeline.sources import ea_flood_risk_postcode as source

SAMPLE = Path(__file__).parent / "samples" / "ea_flood_risk_postcode_synthetic.csv"
REGISTER = Path(__file__).parents[2] / "fixtures" / "reference" / "source-register.json"
INNER = "RoFRS_Postcodes_in_Areas_at_Risk/DATA/RoFRS_PostcodesAtRisk.csv"
NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
Conn = psycopg.Connection[Any]


def make_zip(path: Path, csv_text: str, *, bom: bool = True) -> Path:
    """The publisher's layout: the CSV (with a byte-order mark) under DATA/, and a PDF beside it."""
    data = csv_text.encode("utf-8")
    if bom:
        data = b"\xef\xbb\xbf" + data
    with zipfile.ZipFile(path, "w") as archive:
        archive.writestr(INNER, data)
        archive.writestr("RoFRS_Postcodes_in_Areas_at_Risk/SUPPORTING_DOCUMENTS/guide.pdf", b"%PDF")
    return path


def sample_text() -> str:
    return SAMPLE.read_text(encoding="utf-8").replace("\n", "\r\n")


def rows_of(raw: Path) -> tuple[tuple[str, ...], list[tuple[str | None, ...]]]:
    result = source.ADAPTER.tidy(raw)
    return tuple(result.columns), list(result.rows)


def column(columns: tuple[str, ...], name: str) -> int:
    return columns.index(name)


def test_tidy_good_sample_expected_rows(tmp_path: Path) -> None:
    columns, rows = rows_of(make_zip(tmp_path / "raw", sample_text()))
    assert len(rows) == 3
    by_postcode = {row[0]: row for row in rows}
    assert set(by_postcode) == {"NB1 4XY", "NB1 4X*", "NB2 1AA"}
    first = by_postcode["NB1 4XY"]

    def got(name: str) -> str | None:
        return first[column(columns, name)]

    assert got("cntpc") == "23"
    assert (got("res_cntpc"), got("nrp_cntpc"), got("unc_cntpc")) == ("21", "2", "0")
    assert (got("res_cnt_verylow"), got("tot_cnt_verylow")) == ("4", "4")
    assert (got("res_cnt_low"), got("nrp_cnt_low"), got("tot_cnt_low")) == ("11", "2", "13")
    assert (got("res_cnt_medium"), got("tot_cnt_medium")) == ("6", "6")
    assert got("tot_cnt_high") == "0"
    starred = by_postcode["NB1 4X*"]
    assert starred[column(columns, "cntpc")] == "5"
    assert starred[column(columns, "tot_cnt_high")] == "0"


def test_tidy_good_sample_columns_and_date(tmp_path: Path) -> None:
    result = source.ADAPTER.tidy(make_zip(tmp_path / "raw", sample_text()))
    assert result.columns[0] == "postcode"
    assert len(result.columns) == 21
    assert "sortoff" not in result.columns
    # The file carries no date, so none is invented.
    assert result.publisher_date is None


def test_tidy_renamed_column_fails_naming_it(tmp_path: Path) -> None:
    renamed = sample_text().replace("TOT_CNT_High", "TOTAL_CNT_High")
    with pytest.raises(TidyError) as raised:
        source.ADAPTER.tidy(make_zip(tmp_path / "raw", renamed))
    assert "TOT_CNT_High" in str(raised.value)
    assert "NB1 4XY" not in str(raised.value)


def test_tidy_missing_value_stays_none(tmp_path: Path) -> None:
    columns, rows = rows_of(make_zip(tmp_path / "raw", sample_text()))
    third = next(row for row in rows if row[0] == "NB2 1AA")
    assert third[column(columns, "res_cnt_high")] is None
    # The cells beside it are real zeros and ones, not blanks.
    assert third[column(columns, "nrp_cnt_high")] == "1"
    assert third[column(columns, "unc_cnt_high")] == "0"


def test_tidy_missing_postcode_stays_none(tmp_path: Path) -> None:
    blank = sample_text().replace("NB2 1AA", "")
    _, rows = rows_of(make_zip(tmp_path / "raw", blank))
    assert [row[0] for row in rows] == ["NB1 4XY", "NB1 4X*", None]


def test_tidy_text_in_a_count_fails_without_the_value(tmp_path: Path) -> None:
    broken = sample_text().replace(",23,21,2,0,", ",23,SECRET,2,0,")
    with pytest.raises(TidyError) as raised:
        rows_of(make_zip(tmp_path / "raw", broken))
    assert "SECRET" not in str(raised.value)
    assert "res_cntpc" in str(raised.value)


def test_tidy_file_without_a_csv_fails(tmp_path: Path) -> None:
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


def test_tidy_header_only_gives_no_rows(tmp_path: Path) -> None:
    header_only = sample_text().split("\r\n")[0] + "\r\n"
    _, rows = rows_of(make_zip(tmp_path / "raw", header_only))
    assert rows == []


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
    # 9 bytes against a limit of 4: refused once the running total passes the limit.
    monkeypatch.setattr(source, "_MAX_DOWNLOAD_BYTES", 4)
    monkeypatch.setattr(urllib.request, "urlopen", lambda *a, **k: Response(b"zip bytes"))
    with pytest.raises(FetchError) as raised:
        source.ADAPTER.fetch(tmp_path / "raw")
    assert "larger" in str(raised.value)


def test_fetch_redirect_off_https_fails(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    downgraded = Response(b"zip bytes", url="http://example.invalid/secret-path")
    monkeypatch.setattr(urllib.request, "urlopen", lambda *a, **k: downgraded)
    dest = tmp_path / "raw"
    with pytest.raises(FetchError) as raised:
        source.ADAPTER.fetch(dest)
    assert "example.invalid" not in str(raised.value)
    assert dest.read_bytes() == b""


def test_tidy_damaged_member_fails_as_tidy_error(tmp_path: Path) -> None:
    # Stored, not compressed, so one byte of the last row can be changed in place. Many rows
    # come first, so the header read does not reach the end: the CRC mismatch shows only while
    # the rows stream.
    lines = sample_text().split("\r\n")
    padding = "\r\n".join([lines[1]] * 5000)
    text = "\r\n".join([lines[0], padding, lines[3]]) + "\r\n"
    path = tmp_path / "raw"
    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_STORED) as archive:
        archive.writestr(INNER, text.encode("utf-8"))
    data = path.read_bytes()
    assert data.count(b"NB2 1AA") == 1
    path.write_bytes(data.replace(b"NB2 1AA", b"NB2 1AB"))
    with pytest.raises(TidyError):
        rows_of(path)


def test_tidy_csv_larger_than_allowed_fails(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(source, "_MAX_CSV_BYTES", 10)
    with pytest.raises(TidyError) as raised:
        source.ADAPTER.tidy(make_zip(tmp_path / "raw", sample_text()))
    assert "larger" in str(raised.value)


def test_tidy_two_csv_files_fails(tmp_path: Path) -> None:
    path = make_zip(tmp_path / "raw", sample_text())
    with zipfile.ZipFile(path, "a") as archive:
        archive.writestr("other.csv", b"a,b\r\n")
    with pytest.raises(TidyError) as raised:
        source.ADAPTER.tidy(path)
    assert "2 CSV files" in str(raised.value)


# -- the register record and the loader -----------------------------------------------------------


def register_record() -> SourceRecord:
    return load_register(REGISTER)[source.SOURCE_ID]


def test_register_table_schema_names_match_the_adapter_columns() -> None:
    fields = register_record().fields
    assert fields is not None
    assert [f.name for f in fields] == [ours for _, ours in source.COLUMNS]
    assert all(f.required for f in fields)
    assert all(f.minimum == 0 for f in fields if f.type == "integer")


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
    rows_without_blank = "\r\n".join(sample_text().split("\r\n")[:3]) + "\r\n"
    zipped = make_zip(tmp_path / "good.zip", rows_without_blank)
    outcome = run_source(conn, store, register_record(), ZipAdapter(zipped), NOW)
    assert outcome == "live"
    count = conn.execute("SELECT count(*) FROM area.ea_flood_risk_postcode_current").fetchone()
    assert count == (2,)


def test_run_source_missing_count_fails_the_checks(
    conn: Conn, store: LocalRawStore, tmp_path: Path
) -> None:
    zipped = make_zip(tmp_path / "blank.zip", sample_text())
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


def test_ea_flood_fetch_closed_early_without_incomplete_read_is_fetch_error(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Real HTTPResponse: 10 bytes sent, 20 declared; read() ends cleanly, no IncompleteRead.
    monkeypatch.setattr(urllib.request, "urlopen", lambda *a, **k: _RealResponse(20, b"0123456789"))
    with pytest.raises(FetchError) as raised:
        source.ADAPTER.fetch(tmp_path / "raw")
    assert "example.invalid" not in str(raised.value)


def test_ea_flood_fetch_matching_declared_length_is_kept(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(urllib.request, "urlopen", lambda *a, **k: _RealResponse(10, b"0123456789"))
    source.ADAPTER.fetch(tmp_path / "raw")
    assert (tmp_path / "raw").read_bytes() == b"0123456789"


def test_ea_flood_fetch_without_declared_length_is_kept(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(
        urllib.request, "urlopen", lambda *a, **k: _RealResponse(None, b"0123456789")
    )
    source.ADAPTER.fetch(tmp_path / "raw")
    assert (tmp_path / "raw").read_bytes() == b"0123456789"
