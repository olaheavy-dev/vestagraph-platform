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
   skipped; a row with money but no ONS code fails rather than losing data.
5. `publisher_date` is the date part of the attachment's `public_updated_at`. `fetch` learns it
   and `tidy` runs on the same adapter object straight after (see `run_source`), so the adapter
   remembers it; a `tidy` with no earlier `fetch` has no date and reports `None`.
"""

import re
from collections.abc import Iterator
from datetime import UTC, date, datetime
from pathlib import Path

from vestagraph_pipeline.download import FetchNotFound, download_https
from vestagraph_pipeline.govuk import current_attachment
from vestagraph_pipeline.run import FetchError, TidyError, TidyResult
from vestagraph_pipeline.spreadsheet import read_sheet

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
_BAND_START = 3
_BAND_END = _BAND_START + len(_BANDS)
_ONS = 1

_DECIMAL = re.compile(r"[0-9]+(\.[0-9]+)?")
_MARKERS = frozenset({"[x]", "[z]"})


def _tax_year_start(today: date) -> int:
    """The calendar year of the 1 April that began the tax year `today` is in."""
    return today.year if (today.month, today.day) >= (4, 1) else today.year - 1


def _page(start: int) -> str:
    return _PAGE_TEMPLATE.format(start=start, end=start + 1)


class MhclgCouncilTaxAdapter:
    def __init__(self, today: date | None = None) -> None:
        self._today = today
        self._publisher_date: date | None = None

    def fetch(self, dest: Path) -> None:
        """Download the newest published "Tables 1 to 9" file. Failures are `FetchError`."""
        current = _tax_year_start(self._today or datetime.now(UTC).date())
        try:
            found = current_attachment(_page(current + 1), title_pattern=_TITLE)
        except FetchNotFound:
            found = current_attachment(_page(current), title_pattern=_TITLE)
        try:
            self._publisher_date = date.fromisoformat(found.public_updated_at[:10])
        except ValueError:
            raise FetchError("the GOV.UK page has no usable update date") from None
        download_https(found.url, dest, max_bytes=_MAX_DOWNLOAD_BYTES, timeout=_TIMEOUT_SECONDS)

    def tidy(self, raw: Path) -> TidyResult:
        """Read the sheet and check every money cell now, so a bad cell fails here."""
        sheet = read_sheet(raw, SHEET, [theirs for theirs, _ in COLUMNS])
        rows = _rows(sheet.rows)
        columns = tuple(ours for _, ours in COLUMNS)
        return TidyResult(columns=columns, rows=iter(rows), publisher_date=self._publisher_date)


def _rows(
    source: Iterator[tuple[int, tuple[str | None, ...]]],
) -> list[tuple[str | None, ...]]:
    out: list[tuple[str | None, ...]] = []
    for number, cells in source:
        if all(cell is None for cell in cells):
            continue
        bands = cells[_BAND_START:_BAND_END]
        if cells[_ONS] is None:
            if any(band is not None for band in bands):
                raise TidyError(f"sheet {SHEET}, row {number}: money but no ONS code")
            continue
        money = [_money(cell, number, COLUMNS[_BAND_START + i][1]) for i, cell in enumerate(bands)]
        out.append((*cells[:_BAND_START], *money, *cells[_BAND_END:]))
    return out


def _money(cell: str | None, row: int, column: str) -> str | None:
    if cell is None or cell in _MARKERS:
        return None
    text = cell.replace(",", "")
    if not _DECIMAL.fullmatch(text):
        # The cell's text is a value, so only its place is named.
        raise TidyError(f"sheet {SHEET}, row {row}, column {column}: not a plain amount")
    return text


ADAPTER = MhclgCouncilTaxAdapter()
