"""The ONS Price Index of Private Rents adapter (issue #526, Task 7).

Samples are synthetic: the publisher's header text and layout (title rows, header on row 3), made-up
values. The page the links come from is faked with a small HTML string.
"""

from __future__ import annotations

import calendar
import zipfile
from datetime import date
from pathlib import Path

import pytest
from sheet_support import Cell, write_xlsx
from vestagraph_pipeline.run import FetchError, TidyError
from vestagraph_pipeline.sources import ons_private_rents as source

PATH = "/economy/inflationandpriceindices/datasets/priceindexofprivaterentsukmonthlypricestatistics"


def link(day_month_year: str, name: str = "file.xlsx", prefix: str = "/file?uri=") -> str:
    return f'<a class="btn" href="{prefix}{PATH}/{day_month_year}/{name}">Download</a>'


def test_newest_edition_link_picks_latest_date() -> None:
    html = (
        link("21october2026", "a.xlsx")
        + link("18november2026", "priceindexofprivaterents10.xlsx")
        + link("16september2026", "c.xlsx")
        + f'<a href="{PATH}/undated.xlsx">no date</a>'
        + link("19december2026", "notes.pdf")
    )
    assert source.newest_edition_link(html) == (
        f"https://www.ons.gov.uk/file?uri={PATH}/18november2026/priceindexofprivaterents10.xlsx"
    )


def test_newest_edition_link_other_dataset_path_is_ignored() -> None:
    other = (
        '<a href="/file?uri=/economy/inflationandpriceindices/datasets/otherdataset/'
        '19december2026/x.xlsx">x</a>'
    )
    html = link("18november2026", "a.xlsx") + other
    assert "/18november2026/" in source.newest_edition_link(html)
    with pytest.raises(FetchError):
        source.newest_edition_link(other)


@pytest.mark.parametrize(
    "href",
    [
        f"/file?uri=/economy/other/datasets/x/19december2026/a.xlsx&note={PATH}/",
        f"/file?uri=/economy/other/datasets/x/19december2026/a.xlsx#{PATH}/",
        f"/file?uri={PATH}/../../other/19december2026/a.xlsx",
        f"/file?uri={PATH}/%2e%2e/other/19december2026/a.xlsx",
        f"/file?uri=/economy/other/19december2026/a.xlsx&uri={PATH}/18november2026/b.xlsx",
        f"{PATH}x/19december2026/a.xlsx",
    ],
)
def test_newest_edition_link_path_check_bypasses_are_refused(href: str) -> None:
    good = link("18november2026", "a.xlsx")
    assert "/18november2026/a.xlsx" in source.newest_edition_link(good + f'<a href="{href}">x</a>')
    with pytest.raises(FetchError):
        source.newest_edition_link(f'<a href="{href}">x</a>')


def test_newest_edition_link_direct_link_under_dataset_path_is_accepted() -> None:
    html = f'<a href="{PATH}/18november2026/a.xlsx">x</a>'
    assert source.newest_edition_link(html) == f"https://www.ons.gov.uk{PATH}/18november2026/a.xlsx"


def test_newest_edition_link_dates_compare_as_dates_not_text() -> None:
    html = link("9december2026", "a.xlsx") + link("18november2026", "b.xlsx")
    assert "/9december2026/" in source.newest_edition_link(html)


def test_newest_edition_link_absolute_ons_link_is_kept() -> None:
    html = link("18november2026", "a.xlsx", prefix="https://www.ons.gov.uk")
    assert source.newest_edition_link(html) == f"https://www.ons.gov.uk{PATH}/18november2026/a.xlsx"


def test_newest_edition_link_no_dated_xlsx_fails() -> None:
    with pytest.raises(FetchError):
        source.newest_edition_link(f'<a href="{PATH}/x.xlsx">x</a><a href="/y.pdf">y</a>')


def test_newest_edition_link_other_host_fails() -> None:
    html = link("18november2026", "a.xlsx", prefix="https://example.com")
    with pytest.raises(FetchError):
        source.newest_edition_link(html)


def test_newest_edition_link_http_fails() -> None:
    html = link("18november2026", "a.xlsx", prefix="http://www.ons.gov.uk")
    with pytest.raises(FetchError):
        source.newest_edition_link(html)


def test_release_date_ignores_locale_month_names(monkeypatch: pytest.MonkeyPatch) -> None:
    german = ["", "Januar", "Februar", "März", "April", "Mai", "Juni"]
    german += ["Juli", "August", "September", "Oktober", "November", "Dezember"]
    monkeypatch.setattr(calendar, "month_name", german)
    url = "https://x/file?uri=/a/18march2026/b.xlsx"
    assert source.release_date(url) == date(2026, 3, 18)


def test_release_date_reads_path_date() -> None:
    assert source.release_date("https://www.ons.gov.uk/x/18november2026/a.xlsx") == date(
        2026, 11, 18
    )


def header() -> list[str]:
    return [name for name, _ in source.COLUMNS]


def row(period: object, code: object = "E06000001", n: int = 36, **_: object) -> list[object]:
    cells: list[object] = [period, code, "Hartlepool", "North East"]
    cells.extend(["[x]" if i % 4 in (1, 2) else 100.5 + i for i in range(n)])
    return cells


def write(tmp_path: Path, *rows: list[object]) -> Path:
    sheet: list[list[Cell]] = [["Title"], ["About"], [*header()], *rows]  # type: ignore[list-item]
    return write_xlsx(tmp_path / "raw.xlsx", "Table 1", sheet)


def test_header_has_forty_columns_in_snake_case() -> None:
    names = [ours for _, ours in source.COLUMNS]
    assert len(names) == 40
    assert names[:4] == ["time_period", "area_code", "area_name", "region_or_country_name"]
    assert "annual_change_four_or_more_bed" in names
    assert names[-1] == "rental_price_flat_maisonette"


def test_tidy_good_sample_expected_rows(tmp_path: Path) -> None:
    # Worked by hand. Each of the nine groups (all homes, then the eight breakdowns) has four
    # cells: Index, Monthly change, Annual change, Rental price. In the sample every group is
    # (index, "[x]", "[z]", rent) except the second row's first group, which has a monthly
    # change of 0.5. Time periods: 2026-10-01 and 2026-09-01 give "2026-10" and "2026-09"; the
    # Northern Ireland row has area code "[z]", kept as None. Values stay as calamine's text:
    # 81.25 -> "81.25", 900.0 -> "900" (a whole float has no ".0").
    first = [81.25, "[x]", "[z]", 900.0] + [90.5, "[x]", "[z]", 800.0] * 8
    second = [82.5, 0.5, "[z]", 910.0] + [91.5, "[x]", "[z]", 810.0] * 8
    sheet = write(
        tmp_path,
        ["2026-10-01", "E06000001", "Hartlepool", "North East", *first],
        ["2026-09-01", "[z]", "Antrim", "[z]", *second],
    )
    result = source.ADAPTER.tidy(sheet)
    assert len(result.columns) == 40
    assert result.publisher_date is None  # no cover sheet in this workbook
    assert list(result.rows) == [
        ("2026-10", "E06000001", "Hartlepool", "North East", "81.25", None, None, "900")
        + ("90.5", None, None, "800") * 8,
        ("2026-09", None, "Antrim", None, "82.5", "0.5", None, "910")
        + ("91.5", None, None, "810") * 8,
    ]


def test_tidy_missing_value_stays_none(tmp_path: Path) -> None:
    cells = ["[x]", "[z]", None, 7.5] * 9
    out = list(
        source.ADAPTER.tidy(
            write(tmp_path, ["2026-10-01", "E06000001", "Hartlepool", "North East", *cells])
        ).rows
    )
    assert out[0][4:8] == (None, None, None, "7.5")
    assert out[0][4:].count(None) == 27


def test_tidy_renamed_column_fails_naming_it(tmp_path: Path) -> None:
    renamed = [("Area" if name == "Area code" else name) for name in header()]
    path = write_xlsx(
        tmp_path / "raw.xlsx", "Table 1", [["Title"], ["About"], renamed, [None] * 40]
    )
    with pytest.raises(TidyError, match=r"Table 1.*Area code"):
        source.ADAPTER.tidy(path)


def test_tidy_excel_serial_becomes_month(tmp_path: Path) -> None:
    rows = [r for p in (46296, 42005, 61, 59, 1) for r in [row(p)]]
    out = list(source.ADAPTER.tidy(write(tmp_path, *rows)).rows)
    assert [r[0] for r in out] == ["2026-10", "2015-01", "1900-03", "1900-02", "1900-01"]


def test_tidy_serial_60_is_not_a_real_day_and_fails(tmp_path: Path) -> None:
    with pytest.raises(TidyError, match=r"row 4, column time_period"):
        list(source.ADAPTER.tidy(write(tmp_path, row(60))).rows)


def test_tidy_iso_time_period_keeps_year_and_month(tmp_path: Path) -> None:
    out = list(source.ADAPTER.tidy(write(tmp_path, row("2015-02-01"))).rows)
    assert out[0][0] == "2015-02"


def test_tidy_z_area_code_is_none(tmp_path: Path) -> None:
    out = list(source.ADAPTER.tidy(write(tmp_path, row(46296, code="[z]"))).rows)
    assert len(out) == 1
    assert out[0][1] is None


def test_tidy_bad_time_period_names_row_and_column(tmp_path: Path) -> None:
    with pytest.raises(TidyError, match=r"row 4, column time_period"):
        list(source.ADAPTER.tidy(write(tmp_path, row("October 2026"))).rows)


def test_tidy_bad_value_names_place_not_value(tmp_path: Path) -> None:
    bad = row(46296)
    bad[4] = "secret-text"
    with pytest.raises(TidyError, match=r"Table 1.*row 4.*column index") as info:
        list(source.ADAPTER.tidy(write(tmp_path, bad)).rows)
    assert "secret-text" not in str(info.value)


def test_tidy_missing_sheet_fails(tmp_path: Path) -> None:
    path = write_xlsx(tmp_path / "raw.xlsx", "Other", [header()])
    with pytest.raises(TidyError):
        source.ADAPTER.tidy(path)


def test_tidy_blank_rows_are_skipped(tmp_path: Path) -> None:
    out = list(source.ADAPTER.tidy(write(tmp_path, row(46296), [None] * 40)).rows)
    assert len(out) == 1


def test_fetch_downloads_newest_edition(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    calls: dict[str, object] = {}

    def fake_text(url: str, *, max_bytes: int, timeout: float) -> str:
        calls["page"] = (url, max_bytes, timeout)
        return link("21october2026", "a.xlsx") + link("18november2026", "b.xlsx")

    def fake_download(url: str, dest: Path, *, max_bytes: int, timeout: float) -> None:
        calls["file"] = (url, max_bytes, timeout)
        dest.write_bytes(b"x")

    monkeypatch.setattr(source, "fetch_text", fake_text)
    monkeypatch.setattr(source, "download_https", fake_download)
    dest = tmp_path / "raw"
    source.ADAPTER.fetch(dest)
    assert calls["page"] == (source.PAGE_URL, 2 * 1024 * 1024, 300)
    file_call = calls["file"]
    assert isinstance(file_call, tuple)
    file_url, cap, timeout = file_call
    assert file_url.endswith("/18november2026/b.xlsx")
    assert (cap, timeout) == (100 * 1024 * 1024, 300)


def with_cover(path: Path, text: str | None) -> Path:
    """Add a `Cover sheet` (one inline-string cell, or empty) before `Table 1` in a workbook."""
    with zipfile.ZipFile(path) as archive:
        parts = {name: archive.read(name) for name in archive.namelist()}
    cell = f'<c r="A1" t="inlineStr"><is><t>{text}</t></is></c>' if text else ""
    parts["xl/worksheets/sheet2.xml"] = (
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        f'<sheetData><row r="1">{cell}</row></sheetData></worksheet>'
    ).encode()
    workbook = (
        parts["xl/workbook.xml"]
        .decode()
        .replace("<sheets>", '<sheets><sheet name="Cover sheet" sheetId="2" r:id="rId2"/>')
    )
    parts["xl/workbook.xml"] = workbook.encode()
    parts["xl/_rels/workbook.xml.rels"] = (
        parts["xl/_rels/workbook.xml.rels"]
        .decode()
        .replace(
            "</Relationships>",
            '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/'
            'relationships/worksheet" Target="worksheets/sheet2.xml"/></Relationships>',
        )
        .encode()
    )
    parts["[Content_Types].xml"] = (
        parts["[Content_Types].xml"]
        .decode()
        .replace(
            "</Types>",
            '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.'
            'openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
        )
        .encode()
    )
    with zipfile.ZipFile(path, "w") as archive:
        for name, data in parts.items():
            archive.writestr(name, data)
    return path


def test_tidy_publisher_date_from_cover_sheet(tmp_path: Path) -> None:
    path = with_cover(
        write(tmp_path, row(46296)),
        "This dataset was originally published at 9:30am on 18 November 2026.",
    )
    assert source.ADAPTER.tidy(path).publisher_date == date(2026, 11, 18)


@pytest.mark.parametrize(
    "text",
    [
        None,
        "No date here",
        "published at 9:30am on 31 Febtober 2026",
        "published at 9:30am on 31 February 2026",
    ],
)
def test_tidy_no_cover_date_is_none(tmp_path: Path, text: str | None) -> None:
    path = with_cover(write(tmp_path, row(46296)), text)
    result = source.ADAPTER.tidy(path)
    assert result.publisher_date is None
    assert len(list(result.rows)) == 1
