"""MHCLG "Council Tax levels set by local authorities in England".

Register id `mhclg-council-tax` (decision 0061, plan Task 5, issue #526). Licence: Open
Government Licence v3.0, as the register record states.

What the publisher's file is (read from the GOV.UK Content API answer on 11 Dec 2026):

* each tax year is a new GOV.UK page,
  `government/statistics/council-tax-levels-set-by-local-authorities-in-england-<start>-to-<end>`
  (for example `2026-to-2027`), with an attachment titled "... Tables 1 to 9" (an .ods file);
* the sheet `Table_9` has the header row `E Code`, `ONS Code`, `Authority`, `Region`, `Class`,
  `Area`, `Band A` to `Band H` and `Notes`, then one row per charging authority;
* money is the council tax charge for each valuation band, in pounds, shown as `1,471.70`;
  `[x]` and `[z]` are the publisher's markers for a value that is not available or not
  applicable (defined in the file's Notes sheet).

Assumptions (the points a contract test must keep watching):

1. "Next" and "current" tax years come from the date. The tax year starts on 1 April. `fetch`
   asks the Content API for the page of the year that starts on the next 1 April first, because
   the publisher may release it before it starts, and uses it if it exists. Only an HTTP 404 on
   that newer page falls back to the current year's page; any other failure is a failure.
2. A money cell is either a number or text with thousands commas (`1,471.70`). Commas are
   removed and the rest must be a plain decimal; the text is kept as it is (no rounding, no
   padding), so `1471.7` stays `1471.7` (rule 2: nothing is calculated here).
3. `[x]` and `[z]` become `None`, never zero (rule 7). Any other text in a money cell (for
   example a value with a footnote marker, `1,471.70[note x]`) fails the tidy, naming only the
   sheet, row and column. The `Notes` column is kept as text, markers included.
4. Every row under the header with an ONS code is kept as published (England first is applied
   later). A fully blank row, or a row with no ONS code and no money value (a footnote line), is
   skipped; a row with an authority name or money but no ONS code fails (no silent loss).
5. `publisher_date` comes only from the raw file: the `Cover` sheet has a line, read on
   the real file on 11 Dec 2026: `Published by the Ministry of Housing, Communities and Local
   Government (MHCLG) on 25 March 2026`. It is matched strictly (that whole line, with day,
   English month name and four-digit year). If the sheet or the line is missing or is not a real
   date, `publisher_date` is `None` (the tidy does not fail for it) and freshness counts from
   the fetch.
"""

import re
from collections.abc import Iterator
from datetime import UTC, date, datetime
from pathlib import Path

from vestagraph_pipeline.dates import MONTHS
from vestagraph_pipeline.download import FetchNotFound, download_https
from vestagraph_pipeline.govuk import current_attachment
from vestagraph_pipeline.run import TidyError, TidyResult
from vestagraph_pipeline.spreadsheet import read_sheet, sheet_rows

SOURCE_ID = "mhclg-council-tax"

_PAGE_TEMPLATE = (
    "government/statistics/council-tax-levels-set-by-local-authorities-in-england-{start}-to-{end}"
)
# "Tables 1 to 9" (the research title); the dash forms are allowed in case the wording changes.
_TITLE = re.compile(r"Tables? 1.?(to|-|\u2013).?9")
SHEET = "Table_9"
_TIMEOUT_SECONDS = 120
# The .ods was well under 1 MB on 11 Dec 2026.
_MAX_DOWNLOAD_BYTES = 50 * 1024 * 1024

_BANDS = "abcdefgh"
# (header in the publisher's file, our column name)
COLUMNS: tuple[tuple[str, str], ...] = (
    ("E Code", "ecode"),
    ("ONS Code", "ons_code"),
    ("Authority", "authority"),
    *((f"Band {letter.upper()}", f"band_{letter}") for letter in _BANDS),
    ("Notes", "notes"),
)
# Column types (decision BE-54): each band charge is money in pounds as published (`1471.7`), so
# `numeric` (exact, never binary). Codes, names and notes stay text.
COLUMN_TYPES = {f"band_{letter}": "numeric" for letter in _BANDS}

# Indexes made with every edition (R6 review I2): the read path looks a council up by its code.
INDEX_COLUMNS: tuple[str, ...] = ("ons_code",)
_BAND_START = 3
_BAND_END = _BAND_START + len(_BANDS)
_ONS = 1

# Thousands commas only between groups of exactly three digits ("1,471.70", never "14,71.70").
_GROUPED = re.compile(r"[0-9]{1,3}(,[0-9]{3})+(\.[0-9]+)?|[0-9]+(\.[0-9]+)?")
_MARKERS = frozenset({"[x]", "[z]"})


def _tax_year_start(today: date) -> int:
    """The calendar year of the 1 April that began the tax year `today` is in."""
    return today.year if (today.month, today.day) >= (4, 1) else today.year - 1


def _page(start: int) -> str:
    return _PAGE_TEMPLATE.format(start=start, end=start + 1)


class MhclgCouncilTaxAdapter:
    def __init__(self, today: date | None = None) -> None:
        self._today = today

    def fetch(self, dest: Path) -> None:
        """Download the newest published "Tables 1 to 9" file. Failures are `FetchError`."""
        current = _tax_year_start(self._today or datetime.now(UTC).date())
        try:
            found = current_attachment(_page(current + 1), title_pattern=_TITLE)
        except FetchNotFound:
            found = current_attachment(_page(current), title_pattern=_TITLE)
        download_https(found.url, dest, max_bytes=_MAX_DOWNLOAD_BYTES, timeout=_TIMEOUT_SECONDS)

    def tidy(self, raw: Path) -> TidyResult:
        """Read the sheet and check every money cell now, so a bad cell fails here."""
        sheet = read_sheet(raw, SHEET, [theirs for theirs, _ in COLUMNS])
        rows = _rows(sheet.rows)
        columns = tuple(ours for _, ours in COLUMNS)
        return TidyResult(
            columns=columns,
            rows=iter(rows),
            publisher_date=_cover_date(raw),
            column_types=COLUMN_TYPES,
            index_columns=INDEX_COLUMNS,
        )


def _rows(
    source: Iterator[tuple[int, tuple[str | None, ...]]],
) -> list[tuple[str | None, ...]]:
    out: list[tuple[str | None, ...]] = []
    for number, cells in source:
        if all(cell is None for cell in cells):
            continue
        bands = cells[_BAND_START:_BAND_END]
        if cells[_ONS] is None:
            if cells[2] is not None or any(band is not None for band in bands):
                raise TidyError(f"sheet {SHEET}, row {number}: authority or money but no ONS code")
            continue
        money = [_money(cell, number, COLUMNS[_BAND_START + i][1]) for i, cell in enumerate(bands)]
        out.append((*cells[:_BAND_START], *money, *cells[_BAND_END:]))
    return out


_PUBLISHED = re.compile(
    r"Published by the Ministry of Housing, Communities and Local Government \(MHCLG\) "
    r"on ([0-9]{1,2}) ([A-Z][a-z]+) ([0-9]{4})"
)


def _cover_date(raw: Path) -> date | None:
    """The date on the `Cover` sheet's "Published by ... on <date>" line, or None (assumption 5)."""
    try:
        rows = sheet_rows(raw, "Cover")
    except TidyError:
        return None
    for row in rows:
        for cell in row:
            found = _PUBLISHED.fullmatch(cell.strip()) if isinstance(cell, str) else None
            month = MONTHS.get(found[2].lower()) if found else None
            if found and month:
                try:
                    return date(int(found[3]), month, int(found[1]))
                except ValueError:
                    return None
    return None


def _money(cell: str | None, row: int, column: str) -> str | None:
    if cell is None or cell in _MARKERS:
        return None
    if not _GROUPED.fullmatch(cell):
        # The cell's text is a value, so only its place is named.
        raise TidyError(f"sheet {SHEET}, row {row}, column {column}: not a plain amount")
    return cell.replace(",", "")


ADAPTER = MhclgCouncilTaxAdapter()
