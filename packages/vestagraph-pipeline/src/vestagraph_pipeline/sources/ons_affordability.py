"""ONS "House price to workplace-based earnings ratio" (lower quartile and median).

Register id `ons-affordability` (ticket B2-8, plan Task 6, issue #526). Sheet `5c` of the
publisher's workbook is read (chosen by exact name, never by position).

What the file is: one .xlsx at a stable address that always serves the current release. Sheet
`5c` has a title above the header row, which holds `Country/Region code`, `Country/Region name`,
`Local authority code`, `Local authority name`, then one column per year (`1997` to the latest)
and `5-Year Average`. England and Wales councils are both present and both kept (the read path
applies England first).

Assumptions:

1. Every header cell that is exactly four digits (text, or the whole-number float calamine
   returns for a number cell) is a year. `5-Year Average` is a calculated figure the read path
   does not show, so it is not kept (rule 2). At least one year column must exist.
2. A ratio is a decimal number kept as the reader's text (not rounded). `[x]` means no data and
   becomes `None`, never zero (rule 7). Any other text fails, naming sheet, row and column only.
3. The publisher greys and bolds ratios built from annualised weekly earnings. That is cell
   formatting only; it is lost on reading and not recorded in the data.
4. `publisher_date` is `None`: the release date is on the publisher's page only, and the file's
   internal modified date is not a publisher's date. Freshness counts from the fetch.
5. The download address is the publisher's stable "current" file.

Output: one row per council and year. Fully blank rows are skipped.
"""

import re
from collections.abc import Iterator
from pathlib import Path
from typing import Any

from vestagraph_pipeline.download import download_https
from vestagraph_pipeline.run import TidyError, TidyResult
from vestagraph_pipeline.spreadsheet import SheetRows, cell_text, read_sheet, sheet_rows

SOURCE_ID = "ons-affordability"

DOWNLOAD_URL = (
    "https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/housing/datasets/"
    "ratioofhousepricetoworkplacebasedearningslowerquartileandmedian/current/"
    "aff1ratioofhousepricetoworkplacebasedearnings.xlsx"
)
_TIMEOUT_SECONDS = 120
_MAX_DOWNLOAD_BYTES = 20 * 1024 * 1024  # the file was 514 KB
SHEET = "5c"

_FIXED = (
    "Country/Region code",
    "Country/Region name",
    "Local authority code",
    "Local authority name",
)
COLUMNS = (
    "country_region_code",
    "country_region_name",
    "local_authority_code",
    "local_authority_name",
    "year",
    "ratio",
)
# Column types (decision BE-54): the year is four digits (`integer`) and the ratio a published
# decimal (`numeric`, exact). Codes and names stay text.
COLUMN_TYPES = {"year": "integer", "ratio": "numeric"}

# Indexes made with every edition (R6 review I2): the read path looks a council up and reads the
# newest year.
INDEX_COLUMNS: tuple[str, ...] = ("local_authority_code", "year")
_YEAR = re.compile(r"[0-9]{4}")
_RATIO = re.compile(r"[0-9]+(\.[0-9]+)?")
_NO_DATA = "[x]"


class OnsAffordabilityAdapter:
    def fetch(self, dest: Path) -> None:
        """Download the workbook to `dest`. Any failure is a `FetchError`."""
        download_https(DOWNLOAD_URL, dest, max_bytes=_MAX_DOWNLOAD_BYTES, timeout=_TIMEOUT_SECONDS)

    def tidy(self, raw: Path) -> TidyResult:
        # read_sheet finds the header row and the four fixed columns; the year columns vary, so
        # the whole sheet is read here too, by the same 1-based row numbers.
        fixed = read_sheet(raw, SHEET, _FIXED)
        sheet_rows = _all_rows(raw)
        header = [cell_text(cell) for cell in sheet_rows[fixed.header_row - 1]]
        years = [(i, t) for i, t in enumerate(header) if t is not None and _YEAR.fullmatch(t)]
        if not years:
            raise TidyError(f"sheet {SHEET!r}: no year column in the header row")
        return TidyResult(
            columns=COLUMNS,
            rows=_rows(fixed, sheet_rows, years),
            publisher_date=None,
            column_types=COLUMN_TYPES,
            index_columns=INDEX_COLUMNS,
        )


def _rows(
    fixed: SheetRows, sheet_rows: list[list[Any]], years: list[tuple[int, str]]
) -> Iterator[tuple[str | None, ...]]:
    for number, cells in fixed.rows:
        full = sheet_rows[number - 1]
        year_cells = [cell_text(full[i]) if i < len(full) else None for i, _ in years]
        if all(c is None for c in cells) and all(c is None for c in year_cells):
            continue
        for (_, year), cell in zip(years, year_cells, strict=True):
            if cell is None or cell == _NO_DATA:
                ratio = None
            elif _RATIO.fullmatch(cell):
                ratio = cell
            else:
                raise TidyError(f"sheet {SHEET!r}, row {number}, column {year}: not a ratio")
            yield (*cells, year, ratio)


def _all_rows(raw: Path) -> list[list[Any]]:
    return sheet_rows(raw, SHEET)


ADAPTER = OnsAffordabilityAdapter()
