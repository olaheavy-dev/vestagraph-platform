"""ONS "Price Index of Private Rents, UK: monthly price statistics" (issue #526, Task 7).

Register id `ons-private-rents`. What the publisher's file is (read from the dataset page and the
18 Nov 2026 edition on 11 Dec 2026):

* the dataset page lists every edition; each `.xlsx` link has the release date in its path
  (`/18november2026/`) and an irregular file name, so the newest edition is chosen by date;
* sheet `Table 1`, header on row 3, 40 columns: `Time period`, `Area code`, `Area name`,
  `Region or country name`, then `Index`, `Monthly change`, `Annual change` and `Rental price`
  for all homes and for eight breakdowns (one, two, three and four or more bed; detached,
  semidetached, terraced; flat maisonette), the breakdown named at the end of the header;
* about 19 MB; the cover says "official statistics in development".

Assumptions (points a contract test must keep watching):

1. `Time period` arrives as a date (calamine reads the Excel date) or as an Excel serial number;
   both become an ISO month (`2026-10`). That is a calendar conversion, not a figure.
2. `[x]` and `[z]` (publisher markers for unavailable and not applicable) become `None`, never
   zero (rule 7). `[z]` in `Area code` (Northern Ireland rows) and in `Region or country name`
   (the United Kingdom row) also becomes `None`; the row is kept.
3. Every row is kept; England first is applied by the read path later.
4. `publisher_date` is read by `tidy` from the file itself: the `Cover sheet` says "originally
   published at 9:30am on 18 November 2026". If that sentence is missing or the date is
   impossible, it is `None` (tidy does not fail for it), so tidy works on a stored raw file with
   no fetch. The newest month in the data is about two months earlier; freshness counts from
   the fetch.
5. The link form on the page is `/file?uri=<path>/<date>/<name>.xlsx`, relative to
   `https://www.ons.gov.uk`.

Values are kept as the text calamine gives (no rounding, no sums: rule 2).
"""

import re
from collections.abc import Iterator
from datetime import date, timedelta
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import SplitResult, parse_qsl, urljoin, urlsplit

from vestagraph_pipeline.dates import MONTHS
from vestagraph_pipeline.download import download_https, fetch_text
from vestagraph_pipeline.run import FetchError, TidyError, TidyResult
from vestagraph_pipeline.spreadsheet import read_sheet, sheet_rows

SOURCE_ID = "ons-private-rents"

HOST = "www.ons.gov.uk"
PAGE_URL = (
    f"https://{HOST}/economy/inflationandpriceindices/datasets/"
    "priceindexofprivaterentsukmonthlypricestatistics"
)
SHEET = "Table 1"
_DATASET_PATH = (
    "/economy/inflationandpriceindices/datasets/priceindexofprivaterentsukmonthlypricestatistics"
)
_PAGE_MAX_BYTES = 2 * 1024 * 1024
_FILE_MAX_BYTES = 100 * 1024 * 1024
_TIMEOUT_SECONDS = 300

_BREAKDOWNS = (
    "one bed",
    "two bed",
    "three bed",
    "four or more bed",
    "detached",
    "semidetached",
    "terraced",
    "flat maisonette",
)
_MEASURES = ("Index", "Monthly change", "Annual change", "Rental price")

TIME_HEADER = "Time period"
_ID_HEADERS = ("Area code", "Area name", "Region or country name")
_MEASURE_HEADERS: tuple[str, ...] = (
    *_MEASURES,
    *(f"{measure} {breakdown}" for breakdown in _BREAKDOWNS for measure in _MEASURES),
)


def _snake(header: str) -> str:
    return header.lower().replace(" ", "_")


# (header in the publisher's file, our column name): 40 pairs.
COLUMNS: tuple[tuple[str, str], ...] = tuple(
    (header, _snake(header)) for header in (TIME_HEADER, *_ID_HEADERS, *_MEASURE_HEADERS)
)

# Column types (decision BE-54): the index, the changes and the rental prices (columns 5 onwards)
# are published decimals, so `numeric` (exact). `time_period` is the text `YYYY-MM` (no date type
# fits a month), and the area code, area name and region stay text.
COLUMN_TYPES = {ours: "numeric" for _, ours in COLUMNS[4:]}

# Indexes made with every edition (R6 review I2): the read path looks a council up and reads the
# newest month.
INDEX_COLUMNS: tuple[str, ...] = ("area_code", "time_period")

_MARKERS = frozenset({"[x]", "[z]"})
_DECIMAL = re.compile(r"-?[0-9]+(\.[0-9]+)?(e-?[0-9]+)?", re.IGNORECASE)
_ISO_DATE = re.compile(r"([0-9]{4})-([0-9]{2})-[0-9]{2}(T.*)?")
_SERIAL = re.compile(r"[0-9]+")
_RELEASE_IN_PATH = re.compile(r"/([0-9]{1,2})([a-z]+)([0-9]{4})/")


def release_date(url: str) -> date | None:
    """The release date in a link's path (`/18november2026/`), or None if there is none."""
    parts = urlsplit(url)
    # The ONS file link keeps the real path in its `uri` query value.
    for text in (parts.path, parts.query):
        for found in _RELEASE_IN_PATH.finditer(text):
            month = MONTHS.get(found.group(2))
            if month is None:
                continue
            try:
                return date(int(found.group(3)), month, int(found.group(1)))
            except ValueError:
                continue
    return None


class _Hrefs(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.hrefs: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "a":
            self.hrefs.extend(value for name, value in attrs if name == "href" and value)


def _in_dataset(parts: SplitResult) -> bool:
    """True if the link's own file path is under this dataset's path.

    For `/file?uri=<path>` only the single `uri` value is checked (no fragment, no other `uri`);
    for a direct link only the URL path. The dataset path must be a prefix on a segment boundary;
    `.` and `..` segments and percent-encoding are refused.
    """
    if parts.fragment:
        return False
    if parts.path.lower() == "/file":
        values = [value for name, value in parse_qsl(parts.query) if name == "uri"]
        if len(values) != 1 or "%" in parts.query:
            return False
        target = values[0]
    else:
        if "%" in parts.path:
            return False
        target = parts.path
    target = target.lower()
    if any(segment in (".", "..") for segment in target.split("/")):
        return False
    return target.startswith(_DATASET_PATH + "/")


def newest_edition_link(html: str) -> str:
    """The `.xlsx` link with the latest release date in its path, as an https ONS address."""
    parser = _Hrefs()
    parser.feed(html)
    parser.close()
    best: tuple[date, str] | None = None
    for href in parser.hrefs:
        absolute = urljoin(f"https://{HOST}/", href.strip())
        parts = urlsplit(absolute)
        if not (parts.path.lower().endswith(".xlsx") or parts.query.lower().endswith(".xlsx")):
            continue
        if not _in_dataset(parts):
            continue  # another dataset's file linked from the same page
        released = release_date(absolute)
        if released is not None and (best is None or released > best[0]):
            best = (released, absolute)
    if best is None:
        raise FetchError("no dated .xlsx link on the dataset page")
    parts = urlsplit(best[1])
    if parts.scheme != "https" or parts.hostname != HOST:
        raise FetchError("the newest edition link is not on the ONS site over https")
    return best[1]


def _month(cell: str) -> str | None:
    """ISO month from ISO date text or an Excel serial (1900 date system), else None."""
    iso = _ISO_DATE.fullmatch(cell)
    if iso:
        return f"{iso.group(1)}-{iso.group(2)}"
    if not _SERIAL.fullmatch(cell):
        return None
    serial = int(cell)
    if 1 <= serial <= 59:
        day = date(1899, 12, 31) + timedelta(days=serial)
    elif serial >= 61:
        # Excel counts a 29 Feb 1900 that did not exist (serial 60): from 61 on, day 0 is
        # 30 Dec 1899.
        day = date(1899, 12, 30) + timedelta(days=serial)
    else:
        return None
    return f"{day.year:04d}-{day.month:02d}"


_COVER_DATE = re.compile(
    r"published at [0-9]{1,2}[:.][0-9]{2} ?[ap]m on ([0-9]{1,2}) ([A-Za-z]+) ([0-9]{4})",
    re.IGNORECASE,
)


def _cover_date(raw: Path) -> date | None:
    """The date in the `Cover sheet`'s "published at <time> on <day> <Month> <year>", or None.

    A missing sheet, a missing sentence or an impossible date gives None; it never fails tidy.
    """
    try:
        rows = sheet_rows(raw, "Cover sheet")
    except TidyError:
        return None
    for row in rows:
        for cell in row:
            found = _COVER_DATE.search(str(cell))
            month = MONTHS.get(found.group(2).lower()) if found else None
            if found and month:
                try:
                    return date(int(found.group(3)), month, int(found.group(1)))
                except ValueError:
                    return None
    return None


class OnsPrivateRentsAdapter:
    def fetch(self, dest: Path) -> None:
        page = fetch_text(PAGE_URL, max_bytes=_PAGE_MAX_BYTES, timeout=_TIMEOUT_SECONDS)
        url = newest_edition_link(page)
        download_https(url, dest, max_bytes=_FILE_MAX_BYTES, timeout=_TIMEOUT_SECONDS)

    def tidy(self, raw: Path) -> TidyResult:
        sheet = read_sheet(raw, SHEET, [theirs for theirs, _ in COLUMNS])
        columns = tuple(ours for _, ours in COLUMNS)
        return TidyResult(
            columns=columns,
            rows=self._rows(sheet.rows),
            publisher_date=_cover_date(raw),
            column_types=COLUMN_TYPES,
            index_columns=INDEX_COLUMNS,
        )

    @staticmethod
    def _rows(
        rows: Iterator[tuple[int, tuple[str | None, ...]]],
    ) -> Iterator[tuple[str | None, ...]]:
        names = [ours for _, ours in COLUMNS]
        for number, cells in rows:
            if all(cell is None for cell in cells):
                continue
            out: list[str | None] = []
            for index, (name, cell) in enumerate(zip(names, cells, strict=True)):
                where = f"sheet {SHEET}, row {number}, column {name}"
                if index == 0:
                    month = _month(cell) if cell is not None else None
                    if month is None:
                        raise TidyError(f"{where}: not a month")
                    out.append(month)
                elif cell is None or cell in _MARKERS:
                    out.append(None)
                elif index in (1, 2, 3) or _DECIMAL.fullmatch(cell):
                    out.append(cell)
                else:
                    # The cell's text is a value, so only its place is named.
                    raise TidyError(f"{where}: not a number")
            yield tuple(out)


ADAPTER = OnsPrivateRentsAdapter()
