"""DfT "Transport connectivity metric" (connectivity scores by LSOA).

Register id `dft-connectivity` (decision 0061, plan Task 3, issue #526). The register record
holds the licence (Open Government Licence v3.0 on the publication page; the file's own metadata
says "license: TBA").

What the publisher's file is (read from the GOV.UK Content API answer and the real file on
11 Dec 2026):

* the publication page `government/publications/transport-connectivity-metric` has one
  attachment titled "Connectivity metrics 2025" (`connectivity_metrics_2025.ods`, 68 MB, about
  1 GB of XML unpacked), with the sheets `Metadata`, `OA`, `LSOA`, `LAD` and `RGN`;
* the sheet `LSOA` has a title row, a source row, then the header on row 3: `LSOA21CD`, then 35
  score columns (0 to 100) for five modes (walking, cycling, public transport, driving, overall),
  then one row per LSOA (35,672 rows, England and Wales). No blank score was seen;
* the header texts differ between modes (the public transport "employment" column says
  "Business", and the last column is just "Overall"). They are pinned below as published;
* `Metadata` is a two-column list (`Field`, `Value`). `version_date` is 21/08/2025 (a date cell)
  and `time period` is "Q4 (October to December 2024)". The `LAD` sheet is keyed by 2022 council
  names, not codes, so it is not used.

Memory measurement (11 Dec 2026, step 1 of the plan; the sandbox has no `/usr/bin/time`, so the
peak is `ru_maxrss` of the child processes, read by a small wrapper):

* `uv run --locked python -I m1.py connectivity_metrics_2025.ods`, which opens the file with
  python-calamine and iterates every row of the `LSOA` sheet only: peak 597.8 to 597.9 MB (three
  runs), finishing in about 12 seconds.
* Controller ruling: above 600 MB the sheet is streamed instead; at or below it calamine is kept.
  The measured peak is just under the limit, so `tidy` reads the sheet with
  `spreadsheet.read_sheet` (calamine). The margin is only about 2 MB: see the task report.
* Rows are yielded one at a time, not kept as a list. A bad score therefore raises `TidyError`
  while the rows are consumed, not inside `tidy()` itself. That is safe: `run.py` runs `tidy`
  and `load_candidate` in one `try/except TidyError`, and `load_candidate` writes in one
  transaction, so nothing is left behind. Header problems (a missing sheet or column) still
  fail inside `tidy()`. A first full tidy that kept a list peaked at 674 MB; the streaming
  version, consumed fully on the real file, peaked at 634 MB (two runs, same wrapper).

Assumptions (the points a contract test must keep watching):

0. If the page later carries several "Connectivity metrics <year>" files, fetch takes the one
   with the highest year in its title. A tie, or a title without exactly one year, is a
   `FetchError` (fail closed).

1. A score cell is a decimal number (an exponent such as `1e-05`, which calamine writes for a
   very small float, is accepted). Tidy keeps the text as calamine gives it (no rounding, no
   padding), so `99.03` stays "99.03" and a whole number `100.0` is "100" (rule 2: nothing is
   calculated here); the database stores it as the exact `numeric` value (`1e-05` is read back
   as `0.00001`). A blank cell is `None`, never zero (rule 7). Anything else fails the tidy,
   naming only the sheet, row and column.
2. Every row with an LSOA code is kept as published (England first is applied later). A fully
   blank row is skipped; a row with scores but no code fails (no silent loss).
3. Column names are the snake case of the publisher's headers: letters and digits lower-cased,
   every other run of characters becomes one underscore ("Employment (walking)" becomes
   `employment_walking`). Header cells that are empty (the real header row may have a trailing
   one) are ignored because columns are picked by name.
4. `time_period` and `version_date` come from the `Metadata` sheet and are copied onto every
   row. `time_period` is the published text. `version_date` is the ISO date when the cell is a
   date or `dd/mm/yyyy` text, else the published text. A missing sheet, field or value gives
   `None`. So does a `Metadata` sheet whose `Field`/`Value` header was renamed: this is chosen
   on purpose (the dates are labelling, and the scores are still checked column by column), and
   it is covered by a test.
5. `publisher_date` comes only from the raw file: the `Metadata` `version_date` as a date. If it
   is absent or not a real date it is `None` (the tidy does not fail for it) and freshness counts
   from the fetch.
"""

import re
from collections.abc import Iterator
from datetime import date
from pathlib import Path

from vestagraph_pipeline.download import download_https
from vestagraph_pipeline.govuk import Attachment, attachments
from vestagraph_pipeline.run import FetchError, TidyError, TidyResult
from vestagraph_pipeline.spreadsheet import read_sheet

SOURCE_ID = "dft-connectivity"

_PAGE = "government/publications/transport-connectivity-metric"
_TITLE = re.compile(r"Connectivity metrics")
SHEET = "LSOA"
_METADATA = "Metadata"
_TIMEOUT_SECONDS = 600
# The .ods was 68 MB on 11 Dec 2026.
_MAX_DOWNLOAD_BYTES = 200 * 1024 * 1024

CODE_HEADER = "LSOA21CD"
# The 35 score headers, exactly as the publisher spells them (they differ between modes).
SCORE_HEADERS: tuple[str, ...] = (
    "Employment (walking)",
    "Education (walking)",
    "Healthcare (walking)",
    "Leisure and Community (walking)",
    "Shopping (walking)",
    "Residential (walking)",
    "Overall (walking)",
    "Employment (cycling)",
    "Education (cycling)",
    "Healthcare (cycling)",
    "Leisure and Community (cycling)",
    "Shopping (cycling)",
    "Residential (cycling)",
    "Overall (cycling)",
    "Business (public transport)",
    "Education (public transport)",
    "Healthcare (public transport)",
    "Leisure and Community (public transport)",
    "Shopping (public transport)",
    "Residential (public transport)",
    "Overall (public transport)",
    "Employment (driving)",
    "Education (driving)",
    "Healthcare (driving)",
    "Leisure and Community (driving)",
    "Shopping (driving)",
    "Residential (driving)",
    "Overall (driving)",
    "Employment (overall)",
    "Education (overall)",
    "Healthcare (overall)",
    "Leisure and Community (overall)",
    "Shopping (overall)",
    "Residential (overall)",
    "Overall",
)


def _snake(header: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", header.lower()).strip("_")


# (header in the publisher's file, our column name)
COLUMNS: tuple[tuple[str, str], ...] = (
    (CODE_HEADER, "lsoa21_code"),
    *((header, _snake(header)) for header in SCORE_HEADERS),
)
_EXTRA = ("time_period", "version_date")
# Column types (decision BE-54). Every score is a published decimal, so `numeric` (exact; the
# publisher's text, `1e-05` included, is stored as it is read). The LSOA code and `time_period`
# are text. `version_date` stays `text` although it is usually an ISO date: assumption 4 keeps
# the published text when the cell is not a date, and a `date` column would then fail the load.
COLUMN_TYPES = {ours: "numeric" for _, ours in COLUMNS[1:]}

# Indexes made with every edition (R6 review I2): the read path looks a neighbourhood up by its
# code.
INDEX_COLUMNS: tuple[str, ...] = ("lsoa21_code",)

_DECIMAL = re.compile(r"[0-9]+(\.[0-9]+)?([eE][-+]?[0-9]+)?")
_YEAR = re.compile(r"\b(20[0-9]{2})\b")
_ISO_DATE = re.compile(r"([0-9]{4})-([0-9]{2})-([0-9]{2})(T00:00:00)?")
_UK_DATE = re.compile(r"([0-9]{1,2})/([0-9]{1,2})/([0-9]{4})")


class DftConnectivityAdapter:
    def fetch(self, dest: Path) -> None:
        """Download the ODS attachment. Failures are `FetchError`."""
        found = _newest(attachments(_PAGE, title_pattern=_TITLE))
        download_https(found.url, dest, max_bytes=_MAX_DOWNLOAD_BYTES, timeout=_TIMEOUT_SECONDS)

    def tidy(self, raw: Path) -> TidyResult:
        """Read the sheet and check every score now, so a bad cell fails here."""
        meta = _metadata(raw)  # first, so the small sheet is gone before the big one is held
        sheet = read_sheet(raw, SHEET, [theirs for theirs, _ in COLUMNS])
        published = _parse_date(meta.get("version_date"))
        tail = (
            meta.get("time_period"),
            published.isoformat() if published else meta.get("version_date"),
        )
        columns = (*(ours for _, ours in COLUMNS), *_EXTRA)
        return TidyResult(
            columns=columns,
            rows=_rows(sheet.rows, tail),
            publisher_date=published,
            column_types=COLUMN_TYPES,
            index_columns=INDEX_COLUMNS,
        )


def _newest(found: list[Attachment]) -> Attachment:
    """The attachment with the highest year in its title; none, no year or a tie is `FetchError`."""
    dated: list[tuple[int, Attachment]] = []
    for item in found:
        years = _YEAR.findall(item.title)
        if len(years) != 1:
            raise FetchError("a connectivity attachment title does not carry exactly one year")
        dated.append((int(years[0]), item))
    if not dated:
        raise FetchError("no connectivity attachment found")
    dated.sort(key=lambda pair: pair[0])
    if len(dated) > 1 and dated[-1][0] == dated[-2][0]:
        raise FetchError("two connectivity attachments carry the newest year")
    return dated[-1][1]


def _rows(
    source: Iterator[tuple[int, tuple[str | None, ...]]], tail: tuple[str | None, str | None]
) -> Iterator[tuple[str | None, ...]]:
    for number, cells in source:
        if all(cell is None for cell in cells):
            continue
        if cells[0] is None:
            raise TidyError(f"sheet {SHEET}, row {number}: scores but no LSOA code")
        scores = [_score(cell, number, COLUMNS[i + 1][1]) for i, cell in enumerate(cells[1:])]
        yield (cells[0], *scores, *tail)


def _score(cell: str | None, row: int, column: str) -> str | None:
    if cell is None:
        return None
    if not _DECIMAL.fullmatch(cell):
        # The cell's text is a value, so only its place is named.
        raise TidyError(f"sheet {SHEET}, row {row}, column {column}: not a plain number")
    return cell


def _metadata(raw: Path) -> dict[str, str]:
    """The `Metadata` sheet's `Field`/`Value` pairs; empty if the sheet is missing."""
    try:
        sheet = read_sheet(raw, _METADATA, ["Field", "Value"])
    except TidyError:
        return {}
    out: dict[str, str] = {}
    for _, (field, value) in sheet.rows:
        if field is not None and value is not None:
            out.setdefault(field.lower().replace(" ", "_"), value)
    return out


def _parse_date(text: str | None) -> date | None:
    if text is None:
        return None
    try:
        if found := _ISO_DATE.fullmatch(text):
            return date(int(found[1]), int(found[2]), int(found[3]))
        if found := _UK_DATE.fullmatch(text):
            return date(int(found[3]), int(found[2]), int(found[1]))
    except ValueError:
        return None
    return None


ADAPTER = DftConnectivityAdapter()
