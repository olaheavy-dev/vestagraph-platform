"""The ONS Postcode Directory adapter (register id `ons-postcode-directory`, plan Task 7).

`fetch` downloads one file over HTTPS (a CSV, or the publisher's zip, from which only the
directory's own `ONSPD_MMM_YYYY_UK.csv` is read); `tidy` streams it into the columns the area
check needs. Field names are the User Guide's (February 2025, as the real-data
design cites them), matched without regard to case; re-read the guide for each edition loaded.

Northern Ireland rows (`CTRY` N92000002) are not loaded: they have their own licence (decisions
0061 and 0070). A Channel Islands or Isle of Man row keeps only its postcode and country code
(the plan: "loaded with their country code and no other fields").

No error message here holds a URL or a value (a `FetchError`'s is fixed and a `TidyError` names
a column, never a cell). An error's `__context__` may hold the underlying one, which can repeat
the address, so callers must not log it.

Size caps (register line BE-53): a download over `MAX_DOWNLOAD_BYTES` is a `FetchError`, and a zip
member over `MAX_UNCOMPRESSED_BYTES` (declared, or counted while read) is a `TidyError`, so a
broken or hostile file fails fast instead of filling the disk.
"""

import csv
import http.client
import io
import re
import urllib.error
import urllib.request
import zipfile
from collections.abc import Iterator
from datetime import date
from pathlib import Path
from typing import IO, Any

from vestagraph_pipeline.run import FetchError, TidyError, TidyResult

COLUMNS = (
    "pcds",
    "dointr",
    "doterm",
    "oseast1m",
    "osnrth1m",
    "osgrdind",
    "ctry",
    "oslaua",
    "lsoa01",
    "lsoa11",
    "lsoa21",
    "pfa",
)
_NORTHERN_IRELAND = "N92000002"
_CROWN_DEPENDENCIES = frozenset({"L93000001", "M83000003"})
_TIMEOUT_SECONDS = 120
MAX_DOWNLOAD_BYTES = 4 * 1024**3
MAX_UNCOMPRESSED_BYTES = 8 * 1024**3
_CHUNK = 1024 * 1024
# The directory's own file (User Guide, Annex B: "ONSPD_MMM_YYYY_UK"). The download also holds
# the same rows split by postcode area (`..._UK_AB.csv`) and name lookups in `Documents/`, so
# only this one member is read.
_MAIN_MEMBER = re.compile(r"(?:.*/)?ONSPD_[A-Z]{3}_[0-9]{4}_UK\.csv", re.IGNORECASE)


class OnsPostcodeDirectory:
    def __init__(self, url: str, publisher_date: date | None = None) -> None:
        self._url = url
        self._publisher_date = publisher_date

    def fetch(self, dest: Path) -> None:
        if not self._url.startswith("https://"):
            raise FetchError("the download address must be HTTPS")
        try:
            # Scheme checked above; the address comes from the server's own configuration.
            with (
                urllib.request.urlopen(self._url, timeout=_TIMEOUT_SECONDS) as response,  # noqa: S310
                dest.open("wb") as out,
            ):
                # urllib follows a redirect to plain HTTP; nothing read that way is kept.
                if not response.geturl().startswith("https://"):
                    raise FetchError("the download address must be HTTPS")
                copied = 0
                while chunk := response.read(_CHUNK):
                    copied += len(chunk)
                    if copied > MAX_DOWNLOAD_BYTES:
                        raise FetchError("the download is larger than the allowed size")
                    out.write(chunk)
                declared = getattr(response, "headers", None)
                declared = declared.get("Content-Length") if declared is not None else None
                # A closed-early download can read as a clean EOF, not IncompleteRead.
                if declared is not None and declared.isdigit() and copied != int(declared):
                    raise FetchError("the download is shorter than its declared length")
        except urllib.error.URLError, OSError, ValueError, http.client.HTTPException:
            raise FetchError("download failed") from None

    def tidy(self, raw: Path) -> TidyResult:
        return TidyResult(columns=COLUMNS, rows=_rows(raw), publisher_date=self._publisher_date)


def _readers(raw: Path) -> Iterator[csv.DictReader[str]]:
    """One reader: the raw CSV file itself, or the directory's own CSV inside a zip."""
    if zipfile.is_zipfile(raw):
        with zipfile.ZipFile(raw) as archive:
            names = [name for name in archive.namelist() if _MAIN_MEMBER.fullmatch(name)]
            if len(names) != 1:
                raise TidyError("the zip does not hold exactly one directory file")
            if _declared_size(archive.getinfo(names[0])) > MAX_UNCOMPRESSED_BYTES:
                raise TidyError("the directory file is larger than the allowed size")
            with archive.open(names[0]) as member:
                counted = io.BufferedReader(_CappedReader(member))
                yield _dict_reader(io.TextIOWrapper(counted, encoding="utf-8-sig", newline=""))
    else:
        with raw.open(encoding="utf-8-sig", newline="") as handle:
            yield _dict_reader(handle)


def _declared_size(info: zipfile.ZipInfo) -> int:
    return info.file_size


class _CappedReader(io.RawIOBase):
    """Passes bytes through and fails once more than `MAX_UNCOMPRESSED_BYTES` have been read."""

    def __init__(self, source: IO[bytes]) -> None:
        self._source = source
        self._count = 0

    def readable(self) -> bool:
        return True

    def readinto(self, buffer: Any) -> int:
        size = self._source.readinto(buffer)  # type: ignore[attr-defined]
        self._count += size
        if self._count > MAX_UNCOMPRESSED_BYTES:
            raise TidyError("the directory file is larger than the allowed size")
        return int(size)


def _dict_reader(handle: io.TextIOBase) -> csv.DictReader[str]:
    reader = csv.DictReader(handle)
    reader.fieldnames = [name.strip().lower() for name in reader.fieldnames or []]
    missing = [name for name in COLUMNS if name not in reader.fieldnames]
    if missing:
        # A column name is public (the guide's), so naming it is safe.
        raise TidyError(f"missing column {missing[0]}")
    return reader


def _rows(raw: Path) -> Iterator[tuple[str | None, ...]]:
    try:
        for reader in _readers(raw):
            for record in reader:
                country = (record["ctry"] or "").strip()
                if country == _NORTHERN_IRELAND:
                    continue
                if country in _CROWN_DEPENDENCIES:
                    kept = {"pcds", "ctry"}
                    yield tuple(_cell(record[c]) if c in kept else None for c in COLUMNS)
                else:
                    yield tuple(_cell(record[c]) for c in COLUMNS)
    except csv.Error, zipfile.BadZipFile, UnicodeDecodeError:
        raise TidyError("the file is not a readable directory file") from None


def _cell(value: str | None) -> str | None:
    """A blank cell is NULL, never zero or an empty string (rule 7)."""
    if value is None:
        return None
    value = value.strip()
    return value or None
