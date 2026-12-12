# ruff: noqa: E501 (long XML namespace strings; test-only)
"""The DfT transport connectivity adapter (issue #526, plan Task 3).

Samples are synthetic: a small two-sheet .ods (`Metadata` and `LSOA`) built here, never copied
from the publisher. The network is never used: `current_attachment` and `download_https` are
replaced.

Worked by hand from `sample_rows()` (every sheet value is a made-up number):

* The sheet has 35 score columns (the brief said 36: that counted the code too). E01000001 has 99.03, 76.71 and 92.88 in the first three score columns, 10.5 in the next 31
  and a whole number, 100.0, in the last ("Overall"): the whole number is read as "100", the
  others keep the publisher's digits ("99.03", "10.5").
* E01000002 has 0.0 in the first column (a real zero, read as "0") and a blank in the second
  (None, never zero); every other score is 20.25.
* The two title rows above the header and the blank trailing header cell are not data.
"""

import re
import zipfile
from datetime import date
from pathlib import Path
from typing import Any
from xml.sax.saxutils import escape

import pytest
from vestagraph_pipeline.download import FetchNotFound
from vestagraph_pipeline.govuk import Attachment
from vestagraph_pipeline.run import FetchError, TidyError
from vestagraph_pipeline.sources import dft_connectivity as source

Cell = str | int | float | date | None

MODES = ("walking", "cycling", "public transport", "driving", "overall")
PURPOSES = ("Education", "Healthcare", "Leisure and Community", "Shopping", "Residential")
# The publisher's 35 score headers, typed out here independently of the adapter's constants.
SCORE_HEADERS: list[str] = []
for _mode in MODES:
    _first = "Business" if _mode == "public transport" else "Employment"
    SCORE_HEADERS += [f"{_first} ({_mode})"]
    SCORE_HEADERS += [f"{purpose} ({_mode})" for purpose in PURPOSES]
    if _mode != "overall":
        SCORE_HEADERS += [f"Overall ({_mode})"]
SCORE_HEADERS.append("Overall")
HEADER: list[Cell] = ["LSOA21CD", *SCORE_HEADERS, None]


def data_row(code: str, scores: list[Cell]) -> list[Cell]:
    return [code, *scores, None]


def sample_rows() -> list[list[Cell]]:
    first: list[Cell] = [99.03, 76.71, 92.88, *([10.5] * 31), 100.0]
    second: list[Cell] = [0.0, None, *([20.25] * 33)]
    return [
        ["Connectivity scores: made-up title"],
        ["Source: made up"],
        HEADER,
        data_row("E01000001", first),
        data_row("W01000002", second),
    ]


def metadata_rows(version_date: Cell = "21/08/2025") -> list[list[Cell]]:
    return [
        ["Field", "Value"],
        ["title", "Made-up statistics"],
        ["version_date", version_date],
        ["time period", "Q4 (October to December 2024)"],
        ["license", "TBA"],
    ]


def _cell_xml(value: Cell) -> str:
    if value is None:
        return "<table:table-cell/>"
    if isinstance(value, date):
        return (
            f'<table:table-cell office:value-type="date" office:date-value="{value.isoformat()}">'
            f"<text:p>{value.isoformat()}</text:p></table:table-cell>"
        )
    if isinstance(value, str):
        return (
            '<table:table-cell office:value-type="string">'
            f"<text:p>{escape(value)}</text:p></table:table-cell>"
        )
    return (
        f'<table:table-cell office:value-type="float" office:value="{value!r}">'
        f"<text:p>{value!r}</text:p></table:table-cell>"
    )


def write_book(path: Path, sheets: dict[str, list[list[Cell]]]) -> Path:
    tables = "".join(
        f'<table:table table:name="{escape(name)}">'
        + "".join(
            f"<table:table-row>{''.join(_cell_xml(c) for c in row)}</table:table-row>"
            for row in rows
        )
        + "</table:table>"
        for name, rows in sheets.items()
    )
    content = (
        '<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"'
        ' xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0"'
        ' xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" office:version="1.2">'
        f"<office:body><office:spreadsheet>{tables}</office:spreadsheet></office:body>"
        "</office:document-content>"
    )
    manifest = (
        '<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0"'
        ' manifest:version="1.2">'
        '<manifest:file-entry manifest:full-path="/"'
        ' manifest:media-type="application/vnd.oasis.opendocument.spreadsheet"/>'
        '<manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>'
        "</manifest:manifest>"
    )
    with zipfile.ZipFile(path, "w") as archive:
        archive.writestr(
            "mimetype", "application/vnd.oasis.opendocument.spreadsheet", zipfile.ZIP_STORED
        )
        archive.writestr("META-INF/manifest.xml", manifest, zipfile.ZIP_DEFLATED)
        archive.writestr("content.xml", content, zipfile.ZIP_DEFLATED)
    return path


def make_ods(
    path: Path,
    rows: list[list[Cell]] | None = None,
    metadata: list[list[Cell]] | None = None,
) -> Path:
    return write_book(
        path,
        {
            "Metadata": metadata_rows() if metadata is None else metadata,
            "LSOA": sample_rows() if rows is None else rows,
        },
    )


def tidied(raw: Path) -> tuple[tuple[str, ...], list[tuple[str | None, ...]]]:
    result = source.ADAPTER.tidy(raw)
    return tuple(result.columns), list(result.rows)


def test_tidy_good_sample_expected_rows(tmp_path: Path) -> None:
    columns, rows = tidied(make_ods(tmp_path / "raw.ods"))
    assert columns == (
        "lsoa21_code",
        "employment_walking",
        "education_walking",
        "healthcare_walking",
        "leisure_and_community_walking",
        "shopping_walking",
        "residential_walking",
        "overall_walking",
        "employment_cycling",
        "education_cycling",
        "healthcare_cycling",
        "leisure_and_community_cycling",
        "shopping_cycling",
        "residential_cycling",
        "overall_cycling",
        "business_public_transport",
        "education_public_transport",
        "healthcare_public_transport",
        "leisure_and_community_public_transport",
        "shopping_public_transport",
        "residential_public_transport",
        "overall_public_transport",
        "employment_driving",
        "education_driving",
        "healthcare_driving",
        "leisure_and_community_driving",
        "shopping_driving",
        "residential_driving",
        "overall_driving",
        "employment_overall",
        "education_overall",
        "healthcare_overall",
        "leisure_and_community_overall",
        "shopping_overall",
        "residential_overall",
        "overall",
        "time_period",
        "version_date",
    )
    tail = ("Q4 (October to December 2024)", "2025-08-21")
    assert rows == [
        ("E01000001", "99.03", "76.71", "92.88", *("10.5",) * 31, "100", *tail),
        ("W01000002", "0", None, *("20.25",) * 33, *tail),
    ]


def test_tidy_renamed_column_fails_naming_it(tmp_path: Path) -> None:
    rows = sample_rows()
    rows[2] = [("Business (walking)" if c == "Employment (walking)" else c) for c in HEADER]
    with pytest.raises(TidyError) as error:
        tidied(make_ods(tmp_path / "raw.ods", rows))
    assert "Employment (walking)" in str(error.value)
    assert "LSOA" in str(error.value)


def test_tidy_missing_value_stays_none(tmp_path: Path) -> None:
    rows = sample_rows()
    rows[3][3] = None  # E01000001, healthcare (walking)
    _, tidy_rows = tidied(make_ods(tmp_path / "raw.ods", rows))
    assert tidy_rows[0][3] is None
    assert tidy_rows[1][2] is None
    assert "0" not in (tidy_rows[0][3], tidy_rows[1][2])


def test_tidy_publisher_date_from_metadata(tmp_path: Path) -> None:
    raw = make_ods(tmp_path / "raw.ods")
    assert source.ADAPTER.tidy(raw).publisher_date == date(2025, 8, 21)
    # The real file holds a date-typed cell; calamine reads it as a date.
    typed = make_ods(tmp_path / "typed.ods", metadata=metadata_rows(date(2025, 8, 21)))
    assert source.ADAPTER.tidy(typed).publisher_date == date(2025, 8, 21)


@pytest.mark.parametrize("value", [None, "sometime in 2025", "31/02/2025", "2025-13-01"])
def test_tidy_bad_or_missing_version_date_is_none(tmp_path: Path, value: Cell) -> None:
    result = source.ADAPTER.tidy(make_ods(tmp_path / "raw.ods", metadata=metadata_rows(value)))
    assert result.publisher_date is None
    assert len(list(result.rows)) == 2  # the tidy itself does not fail


def test_tidy_no_metadata_sheet_is_none(tmp_path: Path) -> None:
    raw = write_book(tmp_path / "raw.ods", {"LSOA": sample_rows()})
    result = source.ADAPTER.tidy(raw)
    assert result.publisher_date is None
    rows = list(result.rows)
    assert rows[0][-2:] == (None, None)


def test_tidy_non_numeric_score_fails(tmp_path: Path) -> None:
    rows = sample_rows()
    rows[4][5] = "[x]"  # W01000002, shopping (walking)
    with pytest.raises(TidyError) as error:
        tidied(make_ods(tmp_path / "raw.ods", rows))
    message = str(error.value)
    assert "LSOA" in message
    assert "row 5" in message
    assert "shopping_walking" in message
    assert "[x]" not in message
    assert "W01000002" not in message


def test_tidy_missing_sheet_fails(tmp_path: Path) -> None:
    raw = write_book(tmp_path / "raw.ods", {"Metadata": metadata_rows(), "Other": sample_rows()})
    with pytest.raises(TidyError, match="LSOA"):
        tidied(raw)


def test_tidy_blank_code_fails(tmp_path: Path) -> None:
    rows = sample_rows()
    rows[3][0] = None
    with pytest.raises(TidyError, match="row 4"):
        tidied(make_ods(tmp_path / "raw.ods", rows))


def test_tidy_blank_rows_are_skipped(tmp_path: Path) -> None:
    rows = sample_rows()
    rows.insert(4, [None] * len(HEADER))
    _, tidy_rows = tidied(make_ods(tmp_path / "raw.ods", rows))
    assert [row[0] for row in tidy_rows] == ["E01000001", "W01000002"]


def test_columns_are_snake_case_of_the_published_headers() -> None:
    headers = [theirs for theirs, _ in source.COLUMNS]
    assert headers == ["LSOA21CD", *SCORE_HEADERS]
    assert len(source.COLUMNS) == 36
    assert [ours for _, ours in source.COLUMNS][:2] == ["lsoa21_code", "employment_walking"]
    assert len({ours for _, ours in source.COLUMNS}) == 36


# -- fetch -----------------------------------------------------------------------------------


class Recorder:
    def __init__(self) -> None:
        self.years: list[int] = [2025]
        self.pages: list[str] = []
        self.patterns: list[re.Pattern[str]] = []
        self.downloads: list[tuple[str, dict[str, Any]]] = []

    def attachments(self, page: str, *, title_pattern: re.Pattern[str]) -> list[Attachment]:
        self.pages.append(page)
        self.patterns.append(title_pattern)
        return [
            Attachment(
                url=f"https://assets.publishing.service.gov.uk/media/abc/c{year}.ods",
                title=f"Connectivity metrics {year}",
                public_updated_at="2025-09-29T09:30:00+00:00",
            )
            for year in self.years
        ]

    def download(self, url: str, dest: Path, **limits: Any) -> None:
        self.downloads.append((url, limits))


def test_fetch_downloads_the_ods_attachment(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    recorder = Recorder()
    monkeypatch.setattr(source, "attachments", recorder.attachments)
    monkeypatch.setattr(source, "download_https", recorder.download)
    source.ADAPTER.fetch(tmp_path / "raw.ods")
    assert recorder.pages == ["government/publications/transport-connectivity-metric"]
    assert recorder.patterns[0].search("Connectivity metrics 2025")
    assert not recorder.patterns[0].search("Transport connectivity metric")
    assert recorder.downloads == [
        (
            "https://assets.publishing.service.gov.uk/media/abc/c2025.ods",
            {"max_bytes": 200 * 1024 * 1024, "timeout": 600},
        )
    ]


def test_fetch_several_years_picks_the_newest(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    recorder = Recorder()
    recorder.years = [2024, 2026, 2025]
    monkeypatch.setattr(source, "attachments", recorder.attachments)
    monkeypatch.setattr(source, "download_https", recorder.download)
    source.ADAPTER.fetch(tmp_path / "raw.ods")
    assert [url for url, _ in recorder.downloads] == [
        "https://assets.publishing.service.gov.uk/media/abc/c2026.ods"
    ]


@pytest.mark.parametrize("years", [[], [2026, 2026]])
def test_fetch_none_or_tied_years_fails(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, years: list[int]
) -> None:
    recorder = Recorder()
    recorder.years = years
    monkeypatch.setattr(source, "attachments", recorder.attachments)
    monkeypatch.setattr(source, "download_https", recorder.download)
    with pytest.raises(FetchError):
        source.ADAPTER.fetch(tmp_path / "raw.ods")
    assert recorder.downloads == []


def test_fetch_title_without_a_year_fails(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    def undated(page: str, *, title_pattern: re.Pattern[str]) -> list[Attachment]:
        return [
            Attachment(
                url="https://assets.publishing.service.gov.uk/media/abc/c.ods",
                title="Connectivity metrics",
                public_updated_at="2025-09-29T09:30:00+00:00",
            )
        ]

    monkeypatch.setattr(source, "attachments", undated)
    with pytest.raises(FetchError):
        source.ADAPTER.fetch(tmp_path / "raw.ods")


def test_fetch_page_failure_passes_through(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    def missing(page: str, *, title_pattern: re.Pattern[str]) -> list[Attachment]:
        raise FetchNotFound("not found")

    monkeypatch.setattr(source, "attachments", missing)
    with pytest.raises(FetchError):
        source.ADAPTER.fetch(tmp_path / "raw.ods")


def test_tidy_exponent_score_kept_as_text(tmp_path: Path) -> None:
    rows = sample_rows()
    rows[3][2] = "1e-05"  # a text cell, the form calamine gives for a very small float
    _, tidy_rows = tidied(make_ods(tmp_path / "raw.ods", rows))
    assert tidy_rows[0][2] == "1e-05"


def test_tidy_renamed_metadata_header_gives_no_date_but_keeps_rows(tmp_path: Path) -> None:
    metadata = metadata_rows()
    metadata[0] = ["Name", "Value"]
    result = source.ADAPTER.tidy(make_ods(tmp_path / "raw.ods", metadata=metadata))
    assert result.publisher_date is None
    assert [row[-2:] for row in result.rows] == [(None, None)] * 2


def test_tidy_score_error_raised_while_rows_are_consumed(tmp_path: Path) -> None:
    rows = sample_rows()
    rows[4][5] = "[x]"
    result = source.ADAPTER.tidy(make_ods(tmp_path / "raw.ods", rows))  # rows are lazy
    with pytest.raises(TidyError, match="row 5"):
        list(result.rows)


def test_tidy_header_error_raised_by_tidy_itself(tmp_path: Path) -> None:
    rows = sample_rows()
    rows[2] = [c for c in HEADER if c != "Overall"]
    with pytest.raises(TidyError, match="Overall"):
        source.ADAPTER.tidy(make_ods(tmp_path / "raw.ods", rows))
