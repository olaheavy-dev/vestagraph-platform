"""The MHCLG council tax levels adapter (issue #526, plan Task 5).

Samples are synthetic: built here with `sheet_support`, never copied from the publisher. The
network is never used: `current_attachment` and `download_https` are replaced.

Worked by hand from `sample_rows()`:

* E0000001 (made-up authority "Testshire"): band A "1,000.00" (text, with a comma) is kept as
  "1000.00" (commas removed, nothing else changed); band B 1100.5 (a number) is "1100.5"; the
  whole numbers 1200.0 to 1700.0 are read as "1200" to "1700".
* E0000002 has `[x]` in band C and `[z]` in band D: both are None, never zero.
* The blank row and the footnote row (text in the first column only) are not data.
"""

import re
import zipfile
from datetime import date
from pathlib import Path
from typing import Any

import pytest
from sheet_support import Cell, write_ods
from vestagraph_pipeline.download import FetchNotFound
from vestagraph_pipeline.govuk import Attachment
from vestagraph_pipeline.run import FetchError, TidyError
from vestagraph_pipeline.sources import mhclg_council_tax as source

SHEET = "Table_9"
HEADER: list[Cell] = [
    "E Code",
    "ONS Code",
    "Authority",
    "Region",
    "Class",
    "Area",
    *(f"Band {letter}" for letter in "ABCDEFGH"),
    "Notes",
]


def data_row(
    ecode: str, ons: str | None, name: str, bands: list[Cell], notes: Cell = None
) -> list[Cell]:
    return [ecode, ons, name, "Test Region", "SD", "Area", *bands, notes]


def sample_rows() -> list[list[Cell]]:
    full: list[Cell] = ["1,000.00", 1100.5, 1200.0, 1300.0, 1400.0, 1500.0, 1600.0, 1700.0]
    suppressed: list[Cell] = [1.0, 2.0, "[x]", "[z]", 5.0, 6.0, 7.0, 8.0]
    return [
        ["Table 9: made-up title"],
        [],
        HEADER,
        data_row("E0000001", "E07000001", "Testshire", full, "[note ad]"),
        data_row("E0000002", "E07000002", "Otherton", suppressed),
        [None] * len(HEADER),
        ["Source: made up"],
    ]


COVER_TITLE = "Council Tax levels: Tables 1 - 9 for 2026-27"


def make_ods(
    path: Path, rows: list[list[Cell]] | None = None, cover: list[list[Cell]] | None = None
) -> Path:
    """The sample sheet plus a `Cover` sheet (by default only the publisher-style title line)."""
    write_ods(path, SHEET, sample_rows() if rows is None else rows)
    return _add_cover(path, [[COVER_TITLE]] if cover is None else cover)


def tidied(raw: Path) -> tuple[tuple[str, ...], list[tuple[str | None, ...]]]:
    result = source.ADAPTER.tidy(raw)
    return tuple(result.columns), list(result.rows)


def test_tidy_good_sample_expected_rows(tmp_path: Path) -> None:
    columns, rows = tidied(make_ods(tmp_path / "raw.ods"))
    assert columns == (
        "ecode",
        "ons_code",
        "authority",
        *(f"band_{letter}" for letter in "abcdefgh"),
        "notes",
        "tax_year",
    )
    assert rows == [
        (
            "E0000001",
            "E07000001",
            "Testshire",
            "1000.00",
            "1100.5",
            "1200",
            "1300",
            "1400",
            "1500",
            "1600",
            "1700",
            "[note ad]",
            "2026-27",
        ),
        (
            "E0000002",
            "E07000002",
            "Otherton",
            "1",
            "2",
            None,
            None,
            "5",
            "6",
            "7",
            "8",
            None,
            "2026-27",
        ),
    ]


def test_tidy_suppressed_marker_is_none(tmp_path: Path) -> None:
    _, rows = tidied(make_ods(tmp_path / "raw.ods"))
    assert rows[1][5] is None
    assert rows[1][6] is None


def test_tidy_footnote_in_value_fails(tmp_path: Path) -> None:
    rows = sample_rows()
    rows[3][6] = "1,471.70[note x]"
    with pytest.raises(TidyError) as error:
        tidied(make_ods(tmp_path / "raw.ods", rows))
    message = str(error.value)
    assert "Table_9" in message
    assert "row 4" in message
    assert "band_a" in message
    assert "1,471" not in message


def test_tidy_missing_sheet_fails(tmp_path: Path) -> None:
    raw = write_ods(tmp_path / "raw.ods", "Other", sample_rows())
    with pytest.raises(TidyError, match="Table_9"):
        tidied(raw)


def test_tidy_renamed_column_fails_naming_it(tmp_path: Path) -> None:
    rows = sample_rows()
    rows[2] = [("Band D (£)" if cell == "Band D" else cell) for cell in HEADER]
    with pytest.raises(TidyError) as error:
        tidied(make_ods(tmp_path / "raw.ods", rows))
    assert "Band D" in str(error.value)
    assert "Table_9" in str(error.value)


def test_tidy_missing_value_stays_none(tmp_path: Path) -> None:
    rows = sample_rows()
    # Otherton: band A blank, band C "[x]", band D "[z]" (band B stays 2).
    rows[4][6] = None
    _, tidy_rows = tidied(make_ods(tmp_path / "raw.ods", rows))
    otherton = tidy_rows[1]
    assert otherton[3:7] == (None, "2", None, None)
    assert "0" not in otherton[3:7]


def test_tidy_authority_without_ons_code_fails(tmp_path: Path) -> None:
    rows = sample_rows()
    rows.insert(5, data_row("E0000003", None, "Nameless", [None] * 8))
    with pytest.raises(TidyError, match="row 6"):
        tidied(make_ods(tmp_path / "raw.ods", rows))


def test_tidy_value_without_ons_code_fails(tmp_path: Path) -> None:
    rows = sample_rows()
    rows.insert(5, data_row("E0000003", None, "Lost", [1.0] * 8))
    with pytest.raises(TidyError, match="row 6"):
        tidied(make_ods(tmp_path / "raw.ods", rows))


# -- fetch -----------------------------------------------------------------------------------


def attachment(tag: str) -> Attachment:
    return Attachment(
        url=f"https://assets.publishing.service.gov.uk/media/{tag}/tables.ods",
        title="Council Tax levels: Tables 1 to 9",
        public_updated_at="2026-03-25T09:30:00+00:00",
    )


class Recorder:
    def __init__(self, missing: set[str], other_error: set[str] | None = None) -> None:
        self.pages: list[str] = []
        self.downloads: list[str] = []
        self.patterns: list[re.Pattern[str]] = []
        self._missing = missing
        self._other_error = other_error or set()

    def current_attachment(self, page: str, *, title_pattern: re.Pattern[str]) -> Attachment:
        self.pages.append(page)
        self.patterns.append(title_pattern)
        if any(year in page for year in self._missing):
            raise FetchNotFound("not found")
        if any(year in page for year in self._other_error):
            raise FetchError("boom")
        return attachment(page[-12:])

    def download(self, url: str, dest: Path, **_: Any) -> None:
        self.downloads.append(url)


def run_fetch(
    monkeypatch: pytest.MonkeyPatch, recorder: Recorder, today: date, tmp_path: Path
) -> source.MhclgCouncilTaxAdapter:
    monkeypatch.setattr(source, "current_attachment", recorder.current_attachment)
    monkeypatch.setattr(source, "download_https", recorder.download)
    adapter = source.MhclgCouncilTaxAdapter(today=today)
    adapter.fetch(tmp_path / "raw.ods")
    return adapter


PAGE = "government/statistics/council-tax-levels-set-by-local-authorities-in-england-"


def test_fetch_newer_tax_year_page_preferred(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    recorder = Recorder(missing=set())
    run_fetch(monkeypatch, recorder, date(2026, 12, 11), tmp_path)
    assert recorder.pages == [PAGE + "2027-to-2028"]
    assert recorder.downloads == [attachment("2027-to-2028").url]
    assert recorder.patterns[0].search("Council Tax levels: Tables 1 to 9")
    assert not recorder.patterns[0].search("Council Tax levels: Table 10 Local Authority")


def test_fetch_newer_missing_falls_back_to_current(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    recorder = Recorder(missing={"2027-to-2028"})
    run_fetch(monkeypatch, recorder, date(2026, 12, 11), tmp_path)
    assert recorder.pages == [PAGE + "2027-to-2028", PAGE + "2026-to-2027"]
    assert recorder.downloads == [attachment("2026-to-2027").url]


def test_fetch_before_april_current_year_started_last_year(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    recorder = Recorder(missing={"2026-to-2027"})
    run_fetch(monkeypatch, recorder, date(2026, 3, 31), tmp_path)
    assert recorder.pages == [PAGE + "2026-to-2027", PAGE + "2025-to-2026"]


def test_fetch_newer_other_error_fails(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    recorder = Recorder(missing=set(), other_error={"2027-to-2028"})
    with pytest.raises(FetchError):
        run_fetch(monkeypatch, recorder, date(2026, 12, 11), tmp_path)
    assert recorder.pages == [PAGE + "2027-to-2028"]
    assert recorder.downloads == []


def test_fetch_current_missing_fails(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    recorder = Recorder(missing={"2027-to-2028", "2026-to-2027"})
    with pytest.raises(FetchNotFound):
        run_fetch(monkeypatch, recorder, date(2026, 12, 11), tmp_path)
    assert recorder.downloads == []


# -- publisher date from the workbook's Cover sheet --------------------------------------------


def _add_cover(path: Path, cover: list[list[Cell]]) -> Path:
    """Add a `Cover` sheet to the one-sheet file."""
    cover_xml = "".join(
        "<table:table-row>"
        + "".join(
            '<table:table-cell office:value-type="string">'
            f"<text:p>{cell}</text:p></table:table-cell>"
            for cell in row
            if cell is not None
        )
        + "</table:table-row>"
        for row in cover
    )
    table = f'<table:table table:name="Cover">{cover_xml}</table:table>'
    with zipfile.ZipFile(path) as archive:
        parts = {name: archive.read(name) for name in archive.namelist()}
    content = (
        parts["content.xml"]
        .decode()
        .replace("</office:spreadsheet>", table + "</office:spreadsheet>")
    )
    parts["content.xml"] = content.encode()
    with zipfile.ZipFile(path, "w") as archive:
        archive.writestr("mimetype", parts.pop("mimetype"), zipfile.ZIP_STORED)
        for name, data in parts.items():
            archive.writestr(name, data, zipfile.ZIP_DEFLATED)
    return path


def test_tidy_publisher_date_from_cover_sheet(tmp_path: Path) -> None:
    raw = make_ods(
        tmp_path / "raw.ods",
        cover=[
            ["Council Tax levels: Tables 1 - 9 for 2026-27"],
            [
                "Published by the Ministry of Housing, Communities and Local Government "
                "(MHCLG) on 25 March 2026"
            ],
            ["Data from this workbook is in the release published on 26 March 2026."],
        ],
    )
    assert source.MhclgCouncilTaxAdapter().tidy(raw).publisher_date == date(2026, 3, 25)


@pytest.mark.parametrize(
    "cover",
    [
        [["Council Tax levels"]],
        [["Published sometime in March 2026"]],
        [["Published 31 February 2026"]],
    ],
)
def test_tidy_no_cover_date_is_none(tmp_path: Path, cover: list[list[Cell]]) -> None:
    raw = make_ods(tmp_path / "raw.ods", cover=[[COVER_TITLE], *cover])
    assert source.MhclgCouncilTaxAdapter().tidy(raw).publisher_date is None


@pytest.mark.parametrize("cell", ["14,71.70", "1,47,1.70", "1,4711.70", ",471.70", "1,471,.70"])
def test_tidy_misplaced_thousands_comma_fails(tmp_path: Path, cell: str) -> None:
    rows = sample_rows()
    rows[3][6] = cell
    with pytest.raises(TidyError) as error:
        tidied(make_ods(tmp_path / "raw.ods", rows))
    assert "band_a" in str(error.value)
    assert cell not in str(error.value)


def test_tidy_valid_thousands_comma_is_removed(tmp_path: Path) -> None:
    rows = sample_rows()
    rows[3][6] = "1,471.70"
    _, tidy_rows = tidied(make_ods(tmp_path / "raw.ods", rows))
    assert "1471.70" in tidy_rows[0]


# -- the tax year from the Cover sheet's title line --------------------------------------------


def test_council_tax_tidy_reads_tax_year(tmp_path: Path) -> None:
    """The Cover sheet's first line, "Council Tax levels: Tables 1 - 9 for 2026-27" (read on the
    real file on 12 Dec 2026), names the year: every row carries it as the publisher writes it."""
    raw = make_ods(tmp_path / "raw.ods", cover=[["Council Tax levels: Tables 1 - 9 for 2027-28"]])
    result = source.ADAPTER.tidy(raw)
    assert result.columns[-1] == "tax_year"
    assert {row[-1] for row in result.rows} == {"2027-28"}


@pytest.mark.parametrize(
    "cover",
    [
        None,  # no Cover sheet at all
        [["Council Tax levels: Tables 1 - 9"]],  # no year
        [["Published by MHCLG on 25 March 2026"]],  # a date is never turned into a year
        [["Council Tax levels: Tables 1 - 9 for 2026-28"]],  # the two years do not follow
        [["Council Tax levels: Tables 1 - 9 for 2026-27x"]],
        [["Council Tax levels: Tables 1 - 9 for 2025-27"]],  # not consecutive years
        # a bad title is not rescued by a good line further down the sheet
        [["Council Tax levels: Tables 1 - 9 for 2026-28"], [COVER_TITLE]],
        # the real two-line cover (title, then the date line) with a bad year in the title
        [
            ["Council Tax levels: Tables 1 - 9 for 2025-27"],
            [
                "Published by the Ministry of Housing, Communities and Local Government "
                "(MHCLG) on 25 March 2026"
            ],
        ],
    ],
)
def test_council_tax_tidy_year_unreadable_fails(
    tmp_path: Path, cover: list[list[Cell]] | None
) -> None:
    raw = (
        write_ods(tmp_path / "raw.ods", SHEET, sample_rows())
        if cover is None
        else make_ods(tmp_path / "raw.ods", cover=cover)
    )
    with pytest.raises(TidyError, match="tax year"):
        source.ADAPTER.tidy(raw)
