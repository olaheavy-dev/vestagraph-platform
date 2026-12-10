"""Police recorded crime, the street-level files of data.police.uk.

Register id `police-uk-crime` (decisions 0061 and 0070, plan Task 6, design "Crime: forces
missing a month"). Licence: Open Government Licence, as the register record states.

What the publisher's download is (read on 9 Dec 2026 from https://data.police.uk/data/,
https://data.police.uk/about/ and https://data.police.uk/data/archive/, and from the central
directory of `archive/2026-10.zip`, read by ranged requests without downloading it; no crime
content is stored here):

* `https://data.police.uk/data/archive/latest.zip` answers `302` to
  `https://policeuk-data.s3.amazonaws.com/archive/<year>-<month>.zip`, one ZIP of about 1.7 GB
  that holds the last 36 months (the October 2026 file: November 2023 to October 2026);
* inside, one folder per month, `<year>-<month>/`, and in it, for each force that supplied the
  month, `<year>-<month>-<force>-street.csv` (plus `-outcomes.csv` and `-stop-and-search.csv`,
  which are not read). `<force>` is the force's id on police.uk (`avon-and-somerset`,
  `metropolitan`, `northern-ireland`, `btp`, ...);
* the street files have the header `Crime ID,Month,Reported by,Falls within,Longitude,Latitude,
  Location,LSOA code,LSOA name,Crime type,Last outcome category,Context` (UTF-8 with a byte-order
  mark). A crime with no location has empty `Longitude` and `Latitude` and the text
  `No Location` in `Location`.

How "this force supplied this month" is read: **from the archive's own member names.** A force
that did not supply the month has no `-street.csv` file in that month's folder (the October 2026
folder has 41 street files and none for Greater Manchester, Nottinghamshire, South Wales or the
British Transport Police). The changelog's prose is not parsed. So every row carries its `force`,
and the forces of an edition are `SELECT DISTINCT force` over the edition. A street file with no
crime in it would hide its force from that query, so it is refused (`TidyError`) rather than
accepted: the smallest street file in 36 months was 27 KB, so an empty one means a broken file.
Open check kept for the read ticket: whether a file can be present for a force that only sent
part of its month; the publisher says nothing about it.

Kept per crime: the force, the month, the crime type and the published point (`longitude`,
`latitude`, as the publisher's text). Dropped on purpose: the crime id, the street name, the
LSOA, the outcome and the context, which the area check does not use (privacy: locations, never
names). A crime with no location keeps `None` for both, never zero (rule 7); co-ordinates
the publisher zeroed are kept as published, and the read path leaves them out of counts.

The edition's `publisher_date` is the first day of the newest month folder (for example
2026-10-01). The data lags about two months, so freshness still counts from the fetch.

Tidy keeps each fact as published: it never counts, rounds or fills in (rule 2).
"""

import csv
import http.client
import io
import re
import urllib.error
import urllib.request
import zipfile
import zlib
from collections.abc import Generator, Iterator
from datetime import date
from pathlib import Path
from typing import IO

from vestagraph_pipeline.run import FetchError, TidyError, TidyResult

SOURCE_ID = "police-uk-crime"

# HTTPS only, checked again before the request and after redirects. The page redirects to
# the publisher's S3 bucket, which is also https.
DOWNLOAD_URL = "https://data.police.uk/data/archive/latest.zip"
_TIMEOUT_SECONDS = 120
# The October 2026 archive was 1.7 GB (36 months). These limits leave room to grow and stop a
# wrong or hostile response from filling the disk.
_MAX_DOWNLOAD_BYTES = 6 * 1024**3
# The largest force-month (the Metropolitan Police) was about 12 MB in October 2026.
_MAX_MEMBER_BYTES = 512 * 1024 * 1024
_CHUNK = 1024 * 1024

# (header in the publisher's file, our column name). `force` and `month` come first: the force
# from the file name, the month from the `Month` cell.
_HEADERS: tuple[tuple[str, str], ...] = (
    ("Month", "month"),
    ("Crime type", "crime_type"),
    ("Longitude", "longitude"),
    ("Latitude", "latitude"),
)
COLUMNS: tuple[str, ...] = ("force", *(ours for _, ours in _HEADERS))

_MEMBER = re.compile(r"(?P<month>[0-9]{4}-[0-9]{2})/(?P=month)-(?P<force>[a-z0-9-]+)-street\.csv")
_MONTH = re.compile(r"[0-9]{4}-(0[1-9]|1[0-2])")
_NUMBER = re.compile(r"-?[0-9]+(\.[0-9]+)?")

_ZIP_READ_ERRORS = (zipfile.BadZipFile, zlib.error, EOFError)
_ZIP_OPEN_ERRORS = (*_ZIP_READ_ERRORS, RuntimeError, NotImplementedError)


class _Counted(io.RawIOBase):
    """Reads from a ZIP member and stops with a `TidyError` once it has given too many bytes."""

    def __init__(self, inner: IO[bytes]) -> None:
        self._inner = inner
        self._total = 0

    def readable(self) -> bool:
        return True

    def readinto(self, buffer: bytearray | memoryview) -> int:  # type: ignore[override]
        count = self._inner.readinto(buffer)  # type: ignore[attr-defined]
        self._total += count
        if self._total > _MAX_MEMBER_BYTES:
            raise TidyError("a CSV is larger than allowed")
        return int(count)

    def close(self) -> None:
        self._inner.close()
        super().close()


def _check_declared_size(info: zipfile.ZipInfo) -> None:
    if info.file_size > _MAX_MEMBER_BYTES:
        raise TidyError("a CSV is larger than allowed")


def _reader(archive: zipfile.ZipFile, info: zipfile.ZipInfo) -> Generator[list[str]]:
    with archive.open(info) as binary:
        buffered = io.BufferedReader(_Counted(binary))
        text = io.TextIOWrapper(buffered, encoding="utf-8-sig", newline="")
        yield from csv.reader(text)


class PoliceUkCrimeAdapter:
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
        """Find the newest month and check every force's header now; stream the rows later."""
        try:
            with zipfile.ZipFile(raw) as archive:
                month, members = self._newest_month(archive)
                plan = [(force, info, self._positions(archive, info)) for force, info in members]
        except _ZIP_OPEN_ERRORS:
            raise TidyError("the file is not a readable ZIP") from None
        year, number = (int(part) for part in month.split("-"))
        return TidyResult(
            columns=COLUMNS,
            rows=self._rows(raw, month, [(f, i.filename, p) for f, i, p in plan]),
            publisher_date=date(year, number, 1),
        )

    # -- internals ---------------------------------------------------------------------------

    @staticmethod
    def _newest_month(archive: zipfile.ZipFile) -> tuple[str, list[tuple[str, zipfile.ZipInfo]]]:
        by_month: dict[str, list[tuple[str, zipfile.ZipInfo]]] = {}
        for info in archive.infolist():
            found = _MEMBER.fullmatch(info.filename)
            if found is not None and not info.is_dir():
                by_month.setdefault(found["month"], []).append((found["force"], info))
        if not by_month:
            raise TidyError("the ZIP holds no street crime files")
        month = max(by_month)
        if not _MONTH.fullmatch(month):
            raise TidyError("a month folder is not a valid month")
        members = by_month[month]
        forces = [force for force, _ in members]
        if len(set(forces)) != len(forces):
            raise TidyError("a force has two street files in the newest month")
        return month, members

    @staticmethod
    def _positions(archive: zipfile.ZipFile, info: zipfile.ZipInfo) -> list[int]:
        _check_declared_size(info)
        lines = _reader(archive, info)
        try:
            header = next(lines, None)
        except (*_ZIP_OPEN_ERRORS, UnicodeDecodeError, csv.Error):
            raise TidyError("a street file could not be read") from None
        finally:
            lines.close()
        if header is None:
            raise TidyError("a street file is empty")
        names = [name.strip() for name in header]
        missing = [theirs for theirs, _ in _HEADERS if theirs not in names]
        if missing:
            raise TidyError("column missing from a street file: " + ", ".join(missing))
        if len(set(names)) != len(names):
            raise TidyError("a street file header repeats a column name")
        return [names.index(theirs) for theirs, _ in _HEADERS]

    def _rows(
        self, raw: Path, month: str, plan: list[tuple[str, str, list[int]]]
    ) -> Iterator[tuple[str | None, ...]]:
        try:
            with zipfile.ZipFile(raw) as archive:
                for force, name, positions in plan:
                    count = 0
                    lines = _reader(archive, archive.getinfo(name))
                    try:
                        next(lines)
                        for number, line in enumerate(lines, start=2):
                            yield self._row(force, month, line, positions, number)
                            count += 1
                    finally:
                        lines.close()
                    if count == 0:
                        # Without a row the force could not be told from one that did not
                        # supply the month.
                        raise TidyError("a street file has no crimes in it")
        except (*_ZIP_READ_ERRORS, UnicodeDecodeError, csv.Error):
            # A damaged member is found only while it is read (for example a CRC mismatch at
            # its end), so it is a tidy failure here too, never an unexpected error.
            raise TidyError("a street file could not be read") from None

    @staticmethod
    def _row(
        force: str, month: str, line: list[str], positions: list[int], number: int
    ) -> tuple[str | None, ...]:
        if not line:
            raise TidyError(f"line {number} is empty")
        if len(line) <= max(positions):
            raise TidyError(f"line {number} has too few cells")
        cells = [line[p].strip() for p in positions]
        if cells[0] != month:
            raise TidyError(f"line {number}, column month: not the month of the folder")
        out: list[str | None] = [force, cells[0], cells[1] or None]
        for ours, cell in zip(("longitude", "latitude"), cells[2:], strict=True):
            if cell == "":
                out.append(None)
            elif _NUMBER.fullmatch(cell):
                out.append(cell)
            else:
                # The cell's text is a value, so only its place is named.
                raise TidyError(f"line {number}, column {ours}: not a number")
        return tuple(out)


ADAPTER = PoliceUkCrimeAdapter()
