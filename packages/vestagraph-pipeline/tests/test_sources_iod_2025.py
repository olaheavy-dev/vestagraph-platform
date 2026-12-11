"""The English Indices of Deprivation 2025 adapter (plan Task 4, ticket B2-8).

The sample is synthetic (tests/samples/README.md): it has the publisher's File 7 header and column
order and made-up codes and values. No real content is stored.

Worked by hand from the sample built below:

* `E01999991` (Testville 001A, council `E09999991`): IMD score 12.345, rank 20000, decile 6; income
  score 0.05, rank 18000, decile 5. The rank and decile are whole numbers kept as text.
* `E01999992`: a negative score (`-1.5`, the health score) is a real score, kept as published.
* `E01999993`: its crime score cell is empty, so the value is `None`, never zero.
"""

from __future__ import annotations

import csv
import io
import re
from pathlib import Path
from typing import Any

import pytest
from vestagraph_pipeline.download import FetchNotFound
from vestagraph_pipeline.govuk import Attachment
from vestagraph_pipeline.run import FetchError, TidyError
from vestagraph_pipeline.sources import iod_2025 as source

HEADERS = [header for header, _ in source.COLUMNS]
FILE_URL = "https://assets.publishing.service.gov.uk/media/x/File_7_synthetic.csv"


def make_row(code: str, **overrides: str) -> dict[str, str]:
    """A full synthetic row, keyed by our column names: every cell filled, then overridden."""
    row: dict[str, str] = {}
    for _, ours in source.COLUMNS:
        if ours == "lsoa_code":
            row[ours] = code
        elif ours == "lsoa_name":
            row[ours] = "Testville 001A"
        elif ours == "council_code":
            row[ours] = "E09999991"
        elif ours == "council_name":
            row[ours] = "Testville"
        elif ours.endswith("_score"):
            row[ours] = "1.25"
        elif ours.endswith("_rank"):
            row[ours] = "1000"
        elif ours.endswith("_decile"):
            row[ours] = "3"
        else:
            row[ours] = "500"
    row.update(overrides)
    return row


def write_csv(
    path: Path,
    rows: list[dict[str, str]],
    *,
    headers: list[str] | None = None,
    bom: bool = True,
) -> Path:
    shown = headers if headers is not None else HEADERS
    buffer = io.StringIO(newline="")
    writer = csv.writer(buffer, lineterminator="\r\n")
    writer.writerow(shown)
    ours_names = [ours for _, ours in source.COLUMNS]
    for row in rows:
        writer.writerow([row[name] for name in ours_names])
    data = buffer.getvalue().encode("utf-8")
    path.write_bytes((b"\xef\xbb\xbf" if bom else b"") + data)
    return path


def good_rows() -> list[dict[str, str]]:
    return [
        make_row(
            "E01999991",
            imd_score="12.345",
            imd_rank="20000",
            imd_decile="6",
            income_score="0.05",
            income_rank="18000",
            income_decile="5",
        ),
        make_row("E01999992", health_score="-1.5"),
        make_row("E01999993", crime_score=""),
    ]


def rows_of(raw: Path) -> tuple[tuple[str, ...], list[tuple[str | None, ...]]]:
    result = source.ADAPTER.tidy(raw)
    return tuple(result.columns), list(result.rows)


def test_tidy_good_sample_expected_rows(tmp_path: Path) -> None:
    columns, rows = rows_of(write_csv(tmp_path / "raw", good_rows()))
    assert len(rows) == 3
    first = dict(zip(columns, rows[0], strict=True))
    assert first["lsoa_code"] == "E01999991"
    assert first["council_code"] == "E09999991"
    assert (first["imd_score"], first["imd_rank"], first["imd_decile"]) == ("12.345", "20000", "6")
    assert (first["income_score"], first["income_rank"], first["income_decile"]) == (
        "0.05",
        "18000",
        "5",
    )
    second = dict(zip(columns, rows[1], strict=True))
    assert second["health_score"] == "-1.5"


def test_tidy_good_sample_columns_and_unset_date(tmp_path: Path) -> None:
    result = source.ADAPTER.tidy(write_csv(tmp_path / "raw", good_rows()))
    assert result.columns[:4] == ("lsoa_code", "lsoa_name", "council_code", "council_name")
    assert {"imd_score", "imd_rank", "imd_decile", "idaopi_decile"} <= set(result.columns)
    assert len(result.columns) == len(HEADERS) == 56
    # No fetch has happened, so there is no attachment date to report; none is invented.
    assert result.publisher_date is None


def test_tidy_missing_value_stays_none(tmp_path: Path) -> None:
    columns, rows = rows_of(write_csv(tmp_path / "raw", good_rows()))
    third = dict(zip(columns, rows[2], strict=True))
    assert third["crime_score"] is None
    assert third["crime_rank"] == "1000"


def test_tidy_renamed_column_fails_naming_it(tmp_path: Path) -> None:
    renamed = [h.replace("Crime Score", "Crime Index") for h in HEADERS]
    with pytest.raises(TidyError) as raised:
        source.ADAPTER.tidy(write_csv(tmp_path / "raw", good_rows(), headers=renamed))
    assert "Crime Score" in str(raised.value)
    assert "E01999991" not in str(raised.value)


def test_tidy_rank_not_whole_number_fails(tmp_path: Path) -> None:
    rows = good_rows()
    rows[1]["imd_rank"] = "SECRET"
    with pytest.raises(TidyError) as raised:
        rows_of(write_csv(tmp_path / "raw", rows))
    message = str(raised.value)
    assert "SECRET" not in message
    assert "row 3" in message
    assert "imd_rank" in message


def test_tidy_decimal_decile_fails(tmp_path: Path) -> None:
    rows = good_rows()
    rows[0]["crime_decile"] = "3.5"
    with pytest.raises(TidyError) as raised:
        rows_of(write_csv(tmp_path / "raw", rows))
    assert "crime_decile" in str(raised.value)
    assert "3.5" not in str(raised.value)


def test_tidy_score_not_a_number_fails(tmp_path: Path) -> None:
    rows = good_rows()
    rows[0]["imd_score"] = "1e5"
    with pytest.raises(TidyError) as raised:
        rows_of(write_csv(tmp_path / "raw", rows))
    assert "imd_score" in str(raised.value)
    assert "1e5" not in str(raised.value)


def test_tidy_population_not_whole_number_fails(tmp_path: Path) -> None:
    rows = good_rows()
    rows[0]["total_population_mid_2022"] = "12.5"
    with pytest.raises(TidyError) as raised:
        rows_of(write_csv(tmp_path / "raw", rows))
    assert "total_population_mid_2022" in str(raised.value)


def test_tidy_short_line_fails_naming_the_row(tmp_path: Path) -> None:
    path = write_csv(tmp_path / "raw", good_rows())
    lines = path.read_bytes().split(b"\r\n")
    lines[2] = b"E01999992,Testville 001A"
    path.write_bytes(b"\r\n".join(lines))
    with pytest.raises(TidyError) as raised:
        rows_of(path)
    assert "row 3" in str(raised.value)


def test_tidy_not_utf8_fails(tmp_path: Path) -> None:
    path = tmp_path / "raw"
    path.write_bytes(b"\xff\xfe\x00bad")
    with pytest.raises(TidyError):
        rows_of(path)


def test_tidy_empty_file_fails(tmp_path: Path) -> None:
    path = tmp_path / "raw"
    path.write_bytes(b"")
    with pytest.raises(TidyError):
        source.ADAPTER.tidy(path)


def test_tidy_header_only_gives_no_rows(tmp_path: Path) -> None:
    _, rows = rows_of(write_csv(tmp_path / "raw", []))
    assert rows == []


def fake_lookup(monkeypatch: pytest.MonkeyPatch) -> list[Any]:
    seen: list[Any] = []

    def lookup(page_path: str, *, title_pattern: re.Pattern[str]) -> Attachment:
        seen.append((page_path, title_pattern))
        return Attachment(
            url=FILE_URL, title="File 7: all ranks", public_updated_at="2025-11-17T09:20:39+00:00"
        )

    monkeypatch.setattr(source, "current_attachment", lookup)
    return seen


def test_fetch_downloads_file_7_and_reports_no_publisher_date(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    seen = fake_lookup(monkeypatch)
    calls: list[tuple[str, Path, int]] = []

    def download(url: str, dest: Path, *, max_bytes: int, timeout: float) -> None:
        calls.append((url, dest, max_bytes))
        write_csv(dest, good_rows())

    monkeypatch.setattr(source, "download_https", download)
    adapter = source.IodAdapter()
    dest = tmp_path / "raw"
    adapter.fetch(dest)
    page_path, pattern = seen[0]
    assert page_path == "government/statistics/english-indices-of-deprivation-2025"
    assert pattern.search("File 7: All ranks")
    assert not pattern.search("File 17: other")
    assert not pattern.search("File 1: Index of Multiple Deprivation")
    assert calls == [(FILE_URL, dest, source._MAX_DOWNLOAD_BYTES)]
    # The file has no date, so none is taken from the page either.
    assert adapter.tidy(dest).publisher_date is None


def test_fetch_lookup_failure_passes_through(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    def lookup(page_path: str, *, title_pattern: re.Pattern[str]) -> Attachment:
        raise FetchNotFound("the download was not found")

    monkeypatch.setattr(source, "current_attachment", lookup)
    with pytest.raises(FetchError):
        source.IodAdapter().fetch(tmp_path / "raw")
