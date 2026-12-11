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
import io
import re
import zipfile
from collections.abc import Iterator
from datetime import date
from pathlib import Path
from typing import IO, Any

from vestagraph_pipeline.column_types import check_value
from vestagraph_pipeline.download import download_https
from vestagraph_pipeline.run import TidyError, TidyResult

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
# Column types (decision BE-54). The easting, northing and grid-quality marker are whole numbers
# (the guide's metres and a 1 to 9 code), so `integer`. `dointr` and `doterm` are `YYYYMM` codes,
# not ISO dates, and the lookup compares them as text, so they stay `text`; so do the codes.
COLUMN_TYPES = {"oseast1m": "integer", "osnrth1m": "integer", "osgrdind": "integer"}
_NORTHERN_IRELAND = "N92000002"
_CROWN_DEPENDENCIES = frozenset({"L93000001", "M83000003"})
_TIMEOUT_SECONDS = 120
MAX_DOWNLOAD_BYTES = 4 * 1024**3
MAX_UNCOMPRESSED_BYTES = 8 * 1024**3
# The directory's own file (User Guide, Annex B: "ONSPD_MMM_YYYY_UK"). The download also holds
# the same rows split by postcode area (`..._UK_AB.csv`) and name lookups in `Documents/`, so
# only this one member is read.
_MAIN_MEMBER = re.compile(r"(?:.*/)?ONSPD_[A-Z]{3}_[0-9]{4}_UK\.csv", re.IGNORECASE)


class OnsPostcodeDirectory:
    def __init__(self, url: str, publisher_date: date | None = None) -> None:
        self._url = url
        self._publisher_date = publisher_date

    def fetch(self, dest: Path) -> None:
        # The cap is read at call time, so it stays one module constant.
        download_https(self._url, dest, max_bytes=MAX_DOWNLOAD_BYTES, timeout=_TIMEOUT_SECONDS)

    def tidy(self, raw: Path) -> TidyResult:
        return TidyResult(
            columns=COLUMNS,
            rows=_rows(raw),
            publisher_date=self._publisher_date,
            column_types=COLUMN_TYPES,
            unique_columns=("pcds",),
        )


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
                    cells = tuple(_cell(record[c]) for c in COLUMNS)
                    _check_integers(cells, reader.line_num)
                    yield cells
    except csv.Error, zipfile.BadZipFile, UnicodeDecodeError:
        raise TidyError("the file is not a readable directory file") from None


def _check_integers(cells: tuple[str | None, ...], line: int) -> None:
    """A grid value that is not a whole number fails here, naming the column and never the value.

    The database would refuse it too, but only as an unnamed `load-error` after the whole file.
    """
    for name in COLUMN_TYPES:
        cell = cells[COLUMNS.index(name)]
        if cell is not None and not check_value("integer", cell):
            raise TidyError(f"line {line}, column {name}: not a whole number")


def _cell(value: str | None) -> str | None:
    """A blank cell is NULL, never zero or an empty string (rule 7)."""
    if value is None:
        return None
    value = value.strip()
    return value or None
