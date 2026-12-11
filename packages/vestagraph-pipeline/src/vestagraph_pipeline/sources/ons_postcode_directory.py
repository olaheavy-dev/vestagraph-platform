"""The ONS Postcode Directory adapter (register id `ons-postcode-directory`, plan Task 7).

`fetch` downloads one file over HTTPS (a CSV, or the publisher's zip, from which only the
directory's own `ONSPD_MMM_YYYY_UK.csv` is read); `tidy` streams it into the columns the area
check needs. With no address from the caller, `fetch` finds the newest edition itself from the
ONS Open Geography Portal's own listing (`newest_onspd_download`).

What the November 2026 edition looked like (User Guide and zip, read on 11 Dec 2026, #537):

* the zip holds `Data/ONSPD_NOV_2026_UK.csv` (2,731,804 rows, 55 columns), the same rows as
  `Data/ONSPD_NOV_2026_UK.txt`, the same rows split by postcode area in `Data/multi_csv/`,
  name lookups in `Documents/` and the guide in `User Guide/`; there is no licence file in it
  (the guide's section 3 holds the licence terms);
* the header is lower case and the grid and code columns have new names (`east1m`, `north1m`,
  `gridind`, `ctry26cd`, `lad26cd`, `pfa23cd`; `lsoa01cd`, `lsoa11cd`, `lsoa21cd`), with the year
  of the geography in some of them, so each column is found by a pattern (`_SOURCE_HEADERS`),
  and the February 2025 names (`oseast1m` and so on) are still accepted. Our column names
  (`oseast1m` and so on) stay what the database holds.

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
import json
import re
import zipfile
from collections.abc import Iterator
from datetime import date
from pathlib import Path
from typing import IO, Any
from urllib.parse import urlencode

from vestagraph_pipeline.column_types import check_value
from vestagraph_pipeline.download import download_https, fetch_text
from vestagraph_pipeline.run import FetchError, TidyError, TidyResult

SOURCE_ID = "ons-postcode-directory"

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

# Indexes made with every edition (R6 review I2): the crime search selects the postcodes in an
# easting band.
INDEX_COLUMNS: tuple[str, ...] = ("oseast1m",)
# Which header in the publisher's file feeds each of our columns (matched on the lower-cased
# header). The November 2026 names come first; the February 2025 names are still accepted.
_SOURCE_HEADERS = {
    "pcds": r"pcds",
    "dointr": r"dointr",
    "doterm": r"doterm",
    "oseast1m": r"east1m|oseast1m",
    "osnrth1m": r"north1m|osnrth1m",
    "osgrdind": r"gridind|osgrdind",
    "ctry": r"ctry[0-9]{2}cd|ctry",
    "oslaua": r"lad[0-9]{2}cd|oslaua",
    "lsoa01": r"lsoa01cd|lsoa01",
    "lsoa11": r"lsoa11cd|lsoa11",
    "lsoa21": r"lsoa21cd|lsoa21",
    "pfa": r"pfa[0-9]{2}cd|pfa",
}
_NORTHERN_IRELAND = "N92000002"
_CROWN_DEPENDENCIES = frozenset({"L93000001", "M83000003"})
_TIMEOUT_SECONDS = 120
MAX_DOWNLOAD_BYTES = 4 * 1024**3
MAX_UNCOMPRESSED_BYTES = 8 * 1024**3
# The directory's own file (User Guide, Annex B: "ONSPD_MMM_YYYY_UK"). The download also holds
# the same rows split by postcode area (`..._UK_AB.csv`) and name lookups in `Documents/`, so
# only this one member is read.
_MAIN_MEMBER = re.compile(r"(?:.*/)?ONSPD_[A-Z]{3}_[0-9]{4}_UK\.csv", re.IGNORECASE)


# The portal's own search (the ONS Open Geography Portal is built on ArcGIS, so its listing is
# the ArcGIS item search for the ONS Geography account). Each edition is one item: owner
# `ONSGeography_data`, type "CSV Collection", tag `PRD_ONSPD`, name `ONSPD_<MMM>_<YYYY>[_UK].zip`;
# the item's `/data` address redirects to the zip, on the same host over https.
_PORTAL_HOST = "www.arcgis.com"
_OWNER = "ONSGeography_data"
_TAG = "PRD_ONSPD"
_ITEM_TYPE = "CSV Collection"
_LISTING_QUERY = f'tags:"{_TAG}" AND owner:"{_OWNER}" AND type:"{_ITEM_TYPE}"'
_LISTING_MAX_BYTES = 8 * 1024 * 1024
_LISTING_TIMEOUT_SECONDS = 60
_EDITION_NAME = re.compile(r"ONSPD_([A-Z]{3})_([0-9]{4})(?:_UK)?\.zip")
_ITEM_ID = re.compile(r"[0-9a-f]{32}")
_MONTHS = {
    month: number
    for number, month in enumerate(
        ("JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"), 1
    )
}


def newest_download_from_listing(listing: str) -> str:
    """The download address of the newest edition in the portal's listing (JSON text).

    Only items of the ONS Geography account, of the right type and tag, with an edition name and
    an id of 32 hex digits count. The newest is by the edition in the name (year, then month), not
    by the dates the portal stores. Zero such items, or two items for the newest edition, is a
    `FetchError`: the file to load is then not certain.
    """
    try:
        results = json.loads(listing)["results"]
        if not isinstance(results, list):
            raise TypeError
    except ValueError, KeyError, TypeError:
        raise FetchError("the portal's listing is not readable") from None
    found: list[tuple[tuple[int, int], str]] = []
    for item in results:
        if not isinstance(item, dict) or item.get("owner") != _OWNER:
            continue
        tags = item.get("tags")
        if item.get("type") != _ITEM_TYPE or not isinstance(tags, list) or _TAG not in tags:
            continue
        name, item_id = item.get("name"), item.get("id")
        edition = _EDITION_NAME.fullmatch(name) if isinstance(name, str) else None
        if edition is None or edition.group(1) not in _MONTHS:
            continue
        if not isinstance(item_id, str) or not _ITEM_ID.fullmatch(item_id):
            continue
        found.append(((int(edition.group(2)), _MONTHS[edition.group(1)]), item_id))
    if not found:
        raise FetchError("no postcode directory edition in the portal's listing")
    newest = max(edition for edition, _ in found)
    ids = {item_id for edition, item_id in found if edition == newest}
    if len(ids) != 1:
        raise FetchError("more than one item for the newest postcode directory edition")
    return f"https://{_PORTAL_HOST}/sharing/rest/content/items/{ids.pop()}/data"


def newest_onspd_download() -> str:
    """The download address of the newest edition, from the portal's own listing (https only)."""
    query = urlencode(
        {"q": _LISTING_QUERY, "sortField": "created", "sortOrder": "desc", "num": 100, "f": "json"}
    )
    listing = fetch_text(
        f"https://{_PORTAL_HOST}/sharing/rest/search?{query}",
        max_bytes=_LISTING_MAX_BYTES,
        timeout=_LISTING_TIMEOUT_SECONDS,
    )
    return newest_download_from_listing(listing)


class OnsPostcodeDirectory:
    def __init__(self, url: str | None = None, publisher_date: date | None = None) -> None:
        """`url` is for tests and by-hand runs; with none, `fetch` finds the newest edition."""
        self._url = url
        self._publisher_date = publisher_date

    def fetch(self, dest: Path) -> None:
        url = self._url if self._url is not None else newest_onspd_download()
        # The cap is read at call time, so it stays one module constant.
        download_https(url, dest, max_bytes=MAX_DOWNLOAD_BYTES, timeout=_TIMEOUT_SECONDS)

    def tidy(self, raw: Path) -> TidyResult:
        return TidyResult(
            columns=COLUMNS,
            rows=_rows(raw),
            publisher_date=self._publisher_date,
            column_types=COLUMN_TYPES,
            index_columns=INDEX_COLUMNS,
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
    headers = [name.strip().lower() for name in reader.fieldnames or []]
    renamed = list(headers)
    for ours in COLUMNS:
        pattern = re.compile(_SOURCE_HEADERS[ours])
        hits = [index for index, name in enumerate(headers) if pattern.fullmatch(name)]
        # A column name is public (the guide's), so naming it is safe.
        if not hits:
            raise TidyError(f"missing column {ours}")
        if len(hits) > 1:
            raise TidyError(f"ambiguous column {ours}")
        renamed[hits[0]] = ours
    reader.fieldnames = renamed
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


ADAPTER = OnsPostcodeDirectory()
