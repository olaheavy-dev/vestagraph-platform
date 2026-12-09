"""Environment Agency "Risk of Flooding from Rivers and Sea, Postcodes in Areas at Risk".

Register id `ea-flood-risk-postcode` (decisions 0061 and 0070, plan Task 6). Licence: Open
Government Licence v3.0, as the register record states; the record has no attribution wording yet.

What the publisher's download is (read from the data.gov.uk page and from the file's own
`RoFRS Product Description.pdf` on 9 Dec 2026):

* one ZIP, `RoFRS_Postcodes_in_Areas_at_Risk.zip`, holding `DATA/RoFRS_PostcodesAtRisk.csv`
  (UTF-8 with a byte-order mark, comma separated) and a product description PDF;
* one row per postcode; `PC` is the postcode, `cntpc` the number of properties in it, and
  `RES`, `NRP` and `UNC` mean residential, non-residential and unclassified;
* for each of the four likelihood categories (`VeryLow`, `Low`, `Medium`, `High`) the counts
  `RES_CNT_<band>`, `NRP_CNT_<band>`, `UNC_CNT_<band>` and `TOT_CNT_<band>`;
* the four trailing columns `SORTOFF`, `DISTRICT`, `SECTOR` and `UNIT` repeat parts of the
  postcode and are not kept.

Assumptions (the repository's research names no column, so these come from the download itself
and are the points a nightly contract test must keep watching; see the pull request):

1. The download address below is the one the data.gov.uk page links to. Its `fileDataSetId` may
   change when the publisher replaces the dataset; a change shows as a fetch failure, which the
   freshness check turns into an alert.
2. The product description names the totals `TOTAL_CNT_<band>`, but the file's header says
   `TOT_CNT_<band>`. The header is what is read, because it is what the file contains.
3. Some postcodes end in `*` (for example `PR2 5P*`) and have no property in any category. The
   publisher does not explain the star. They are kept exactly as published, so they never join
   to a real postcode, and nothing here treats a postcode that is not in the file as having no
   properties at risk.
4. The file carries no date. The publisher's page shows a revision date, but the file does not,
   so `publisher_date` is `None` and freshness counts from the fetch.

Tidy keeps each fact as published: it never adds up, rounds or fills in a count (rule 2), and a
cell with no value stays `None`, never zero (rule 7). Every column is stored as text by the
edition loader; the register's Table Schema holds the integer and minimum checks.
"""

import csv
import http.client
import io
import re
import urllib.error
import urllib.request
import zipfile
import zlib
from collections.abc import Iterator
from pathlib import Path

from vestagraph_pipeline.run import FetchError, TidyError, TidyResult

SOURCE_ID = "ea-flood-risk-postcode"

# Assumption 1. HTTPS only, checked again before the request.
DOWNLOAD_URL = (
    "https://environment.data.gov.uk/api/file/download"
    "?fileDataSetId=97781741-2982-4802-af2e-313fe3fd8f7e"
    "&fileName=RoFRS_Postcodes_in_Areas_at_Risk.zip"
)
_TIMEOUT_SECONDS = 120
# The download was 4.8 MB (17 MB unpacked) on 9 Dec 2026: these limits leave room to grow and stop
# a wrong or hostile response from filling the disk or memory.
_MAX_DOWNLOAD_BYTES = 200 * 1024 * 1024
_MAX_CSV_BYTES = 1024 * 1024 * 1024
_CHUNK = 1024 * 1024

_BANDS = ("VeryLow", "Low", "Medium", "High")
_KINDS = ("RES", "NRP", "UNC", "TOT")

# (header in the publisher's file, our column name). The postcode comes first; every other
# column is the publisher's header in lower case.
POSTCODE_HEADER = "PC"
_COUNT_HEADERS: tuple[str, ...] = (
    "cntpc",
    "RES_cntpc",
    "NRP_cntpc",
    "UNC_cntpc",
    *(f"{kind}_CNT_{band}" for band in _BANDS for kind in _KINDS),
)
COLUMNS: tuple[tuple[str, str], ...] = (
    (POSTCODE_HEADER, "postcode"),
    *((header, header.lower()) for header in _COUNT_HEADERS),
)
COUNT_COLUMNS: tuple[str, ...] = tuple(ours for _, ours in COLUMNS[1:])

_WHOLE_NUMBER = re.compile(r"[0-9]+")

# What a damaged or truncated ZIP member raises while it is read, and, when it is opened, what an
# encrypted member or an unsupported compression method raises as well.
_ZIP_READ_ERRORS = (zipfile.BadZipFile, zlib.error, EOFError)
_ZIP_OPEN_ERRORS = (*_ZIP_READ_ERRORS, RuntimeError, NotImplementedError)


class EaFloodRiskPostcodeAdapter:
    def fetch(self, dest: Path) -> None:
        """Download the ZIP to `dest`. Any failure is a `FetchError` with no address in it."""
        if not DOWNLOAD_URL.startswith("https://"):
            raise FetchError("the download address is not https")
        request = urllib.request.Request(  # https only, checked above
            DOWNLOAD_URL, headers={"User-Agent": "vestagraph-pipeline"}
        )
        try:
            with (
                urllib.request.urlopen(request, timeout=_TIMEOUT_SECONDS) as response,  # noqa: S310
                dest.open("wb") as out,
            ):
                # A redirect must not take the download off https.
                if not response.geturl().startswith("https://"):
                    raise FetchError("the download was redirected away from https")
                size = 0
                while chunk := response.read(_CHUNK):
                    size += len(chunk)
                    if size > _MAX_DOWNLOAD_BYTES:
                        raise FetchError("the download is larger than allowed")
                    out.write(chunk)
                declared = getattr(response, "headers", None)
                declared = declared.get("Content-Length") if declared is not None else None
                # A closed-early download can read as a clean EOF, not IncompleteRead.
                if declared is not None and declared.isdigit() and size != int(declared):
                    raise FetchError("the download is shorter than its declared length")
        except urllib.error.URLError, http.client.HTTPException, OSError, ValueError:
            raise FetchError("the download failed") from None

    def tidy(self, raw: Path) -> TidyResult:
        """Check the header now (so a renamed column fails here) and stream the rows later."""
        positions = self._positions(raw)
        columns = tuple(ours for _, ours in COLUMNS)
        return TidyResult(columns=columns, rows=self._rows(raw, positions), publisher_date=None)

    # -- internals ---------------------------------------------------------------------------

    @staticmethod
    def _open_csv(archive: zipfile.ZipFile) -> zipfile.ZipInfo:
        members = [
            info
            for info in archive.infolist()
            if not info.is_dir() and info.filename.lower().endswith(".csv")
        ]
        if len(members) != 1:
            raise TidyError(f"the ZIP holds {len(members)} CSV files, expected 1")
        member = members[0]
        if member.file_size > _MAX_CSV_BYTES:
            raise TidyError("the CSV is larger than allowed")
        return member

    def _positions(self, raw: Path) -> list[int]:
        try:
            with zipfile.ZipFile(raw) as archive:
                member = self._open_csv(archive)
                with archive.open(member) as binary:
                    text = io.TextIOWrapper(binary, encoding="utf-8-sig", newline="")
                    header = next(csv.reader(text), None)
        except (*_ZIP_OPEN_ERRORS, UnicodeDecodeError, csv.Error):
            raise TidyError("the file is not a readable ZIP with a CSV") from None
        if header is None:
            raise TidyError("the CSV is empty")
        names = [name.strip() for name in header]
        missing = [theirs for theirs, _ in COLUMNS if theirs not in names]
        if missing:
            raise TidyError("column missing from the CSV: " + ", ".join(missing))
        if len(set(names)) != len(names):
            raise TidyError("the CSV header repeats a column name")
        return [names.index(theirs) for theirs, _ in COLUMNS]

    def _rows(self, raw: Path, positions: list[int]) -> Iterator[tuple[str | None, ...]]:
        try:
            with zipfile.ZipFile(raw) as archive:
                member = self._open_csv(archive)
                with archive.open(member) as binary:
                    text = io.TextIOWrapper(binary, encoding="utf-8-sig", newline="")
                    reader = csv.reader(text)
                    next(reader)
                    for number, line in enumerate(reader, start=2):
                        yield self._row(line, positions, number)
        except (*_ZIP_READ_ERRORS, UnicodeDecodeError, csv.Error):
            # A damaged member is found only while it is read (for example a CRC mismatch at
            # its end), so it is a tidy failure here too, never an unexpected error.
            raise TidyError("the CSV could not be read") from None

    @staticmethod
    def _row(line: list[str], positions: list[int], number: int) -> tuple[str | None, ...]:
        if not line:
            raise TidyError(f"line {number} is empty")
        if len(line) <= max(positions):
            raise TidyError(f"line {number} has too few cells")
        cells = [line[p].strip() for p in positions]
        out: list[str | None] = [cells[0] or None]
        for (_, ours), cell in zip(COLUMNS[1:], cells[1:], strict=True):
            if cell == "":
                out.append(None)
            elif _WHOLE_NUMBER.fullmatch(cell):
                out.append(cell)
            else:
                # The cell's text is a value, so only its place is named.
                raise TidyError(f"line {number}, column {ours}: not a whole number")
        return tuple(out)


ADAPTER = EaFloodRiskPostcodeAdapter()
