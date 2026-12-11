"""The ONS house price to earnings ratio adapter (ticket B2-8, plan Task 6, issue #526).

The sample is synthetic, made by `sheet_support`: sheet `5c` with the publisher's header on row 2
(a title above it), made-up council codes, and three year columns. No real content is stored.

Worked by hand from `sample_rows()`:

* Years 2023, 2024 and 2025 are the three four-digit headers; `5-Year Average` is not a year.
* Council E06000001 has ratios 7.5, 7.25 and 8, so three rows. Council E06000002 has `[x]` in
  2023, so that row's ratio is `None` (never zero); its other two years are kept.
* A fully blank row is skipped. Welsh council W06000001 is kept (England first is applied later).
* 3 councils x 3 years = 9 rows.
"""

import io
import urllib.request
from pathlib import Path

import pytest
from sheet_support import Rows, write_xlsx
from vestagraph_pipeline.run import FetchError, TidyError
from vestagraph_pipeline.sources import ons_affordability as source

HEADER = [
    "Country/Region code",
    "Country/Region name",
    "Local authority code",
    "Local authority name",
]


def sample_rows() -> Rows:
    return [
        ["Table 5c: made-up title"],
        [*HEADER, 2023.0, 2024.0, 2025.0, "5-Year Average"],
        ["E12000001", "North East", "E06000001", "Hartlepool", 7.5, 7.25, 8.0, 7.6],
        [
            "E12000001",
            "North East",
            "E06000002",
            "Middlesbrough",
            "[x]",
            5.02,
            5.0199999999999996,
            5,
        ],
        [None, None, None, None, None, None, None, None],
        ["W92000004", "Wales", "W06000001", "Isle of Anglesey", 6.1, 6.2, 6.3, 6.2],
    ]


def tidy(tmp_path: Path, rows: Rows, sheet: str = "5c") -> list[tuple[str | None, ...]]:
    result = source.ADAPTER.tidy(write_xlsx(tmp_path / "raw", sheet, rows))
    assert result.columns == (
        "country_region_code",
        "country_region_name",
        "local_authority_code",
        "local_authority_name",
        "year",
        "ratio",
    )
    assert result.publisher_date is None
    return list(result.rows)


def test_tidy_every_year_column_becomes_a_row(tmp_path: Path) -> None:
    rows = tidy(tmp_path, sample_rows())
    assert len(rows) == 9
    assert {r[4] for r in rows} == {"2023", "2024", "2025"}
    assert rows[0] == ("E12000001", "North East", "E06000001", "Hartlepool", "2023", "7.5")
    assert rows[2][5] == "8"


def test_tidy_suppressed_ratio_is_none_not_zero(tmp_path: Path) -> None:
    rows = tidy(tmp_path, sample_rows())
    assert rows[3][3:] == ("Middlesbrough", "2023", None)
    assert rows[4][5] == "5.02"
    assert rows[5][5] == "5.02"  # same double as 5.0199999999999996


def test_tidy_welsh_council_is_kept_and_blank_row_skipped(tmp_path: Path) -> None:
    rows = tidy(tmp_path, sample_rows())
    assert [r[2] for r in rows].count("W06000001") == 3
    assert len(rows) == 9


def test_tidy_unreadable_ratio_names_place_not_value(tmp_path: Path) -> None:
    bad = [*sample_rows()]
    bad[2] = ["E12000001", "North East", "E06000001", "Hartlepool", "secret", 7.25, 8.0, 7.6]
    with pytest.raises(TidyError) as raised:
        tidy(tmp_path, bad)
    message = str(raised.value)
    assert "5c" in message
    assert "row 3" in message
    assert "2023" in message
    assert "secret" not in message


def test_tidy_no_year_column_fails(tmp_path: Path) -> None:
    rows: Rows = [[*HEADER, "5-Year Average"], ["E1", "N", "E06", "Name", 7.0]]
    with pytest.raises(TidyError):
        tidy(tmp_path, rows)


def test_tidy_missing_sheet_fails(tmp_path: Path) -> None:
    with pytest.raises(TidyError):
        tidy(tmp_path, sample_rows(), sheet="other")


class Response(io.BytesIO):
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
    monkeypatch.setattr(urllib.request, "urlopen", lambda *a, **k: Response(b"xlsx bytes"))
    dest = tmp_path / "raw"
    source.ADAPTER.fetch(dest)
    assert dest.read_bytes() == b"xlsx bytes"


def test_fetch_larger_than_allowed_fails(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(source, "_MAX_DOWNLOAD_BYTES", 4)
    monkeypatch.setattr(urllib.request, "urlopen", lambda *a, **k: Response(b"xlsx bytes"))
    with pytest.raises(FetchError):
        source.ADAPTER.fetch(tmp_path / "raw")


def test_tidy_good_sample_expected_rows(tmp_path: Path) -> None:
    # Worked by hand from sample_rows(): three councils (the blank row is skipped) times the
    # years 2023, 2024, 2025 = 9 rows, in sheet order, council by council, year by year.
    # Hartlepool: 7.5, 7.25, 8.0 (a whole float is written "8"). Middlesbrough: [x] -> None,
    # 5.02, 5.02. Isle of Anglesey: 6.1, 6.2, 6.3. The "5-Year Average" column is dropped.
    north_east = ("E12000001", "North East")
    wales = ("W92000004", "Wales")
    assert tidy(tmp_path, sample_rows()) == [
        (*north_east, "E06000001", "Hartlepool", "2023", "7.5"),
        (*north_east, "E06000001", "Hartlepool", "2024", "7.25"),
        (*north_east, "E06000001", "Hartlepool", "2025", "8"),
        (*north_east, "E06000002", "Middlesbrough", "2023", None),
        (*north_east, "E06000002", "Middlesbrough", "2024", "5.02"),
        (*north_east, "E06000002", "Middlesbrough", "2025", "5.02"),
        (*wales, "W06000001", "Isle of Anglesey", "2023", "6.1"),
        (*wales, "W06000001", "Isle of Anglesey", "2024", "6.2"),
        (*wales, "W06000001", "Isle of Anglesey", "2025", "6.3"),
    ]


def test_tidy_renamed_column_fails_naming_it(tmp_path: Path) -> None:
    renamed = [*sample_rows()]
    renamed[1] = [
        "Country/Region code",
        "Country/Region name",
        "LA code",
        "Local authority name",
        2023.0,
        2024.0,
        2025.0,
        "5-Year Average",
    ]
    with pytest.raises(TidyError) as raised:
        tidy(tmp_path, renamed)
    assert "Local authority code" in str(raised.value)
    assert "5c" in str(raised.value)


def test_tidy_missing_value_stays_none(tmp_path: Path) -> None:
    missing = [*sample_rows()]
    missing[2] = ["E12000001", "North East", "E06000001", "Hartlepool", "[x]", None, 8.0, 7.6]
    ratios = [r[5] for r in tidy(tmp_path, missing)[:3]]
    assert ratios == [None, None, "8"]
