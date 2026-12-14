"""NaPTAN, the national list of public transport stops in Great Britain (DfT).

Register id `naptan-stops` (batch 6, plan 6A, issue #128). Licence: Open Government Licence v3.0
(the publisher's site says "All content is available under the Open Government Licence v3.0").

What the publisher's download is (read on 14 Dec 2026 from https://beta-naptan.dft.gov.uk/download,
`/download/national`, `/terms-conditions`, `/additional-info`, `/last-updated` and the articles
"ATCO Area Codes in use" (published 26 Aug 2026), "NaPTAN Data quality" and "Managed removal of
stops"; the code list from the NaPTAN schema 2.5.1, see below):

* The download page asks for no registration and no key. Its "Download" button is a form that
  needs a browser token, so it is not the automated route. The publisher's own, documented
  route for automated download is its API (https://naptan.api.dft.gov.uk/swagger, "The NaPTAN &
  NPTG API can be used to automatically download transport, gazetteer and locality data"; the
  page says "Want something more simple?" and points back to the website). Its endpoint
  `GET /v1/access-nodes?dataFormat=csv` (no `atcoAreaCodes`) serves the whole national file.
  It needs no key; its answers carry `x-rate-limit-limit: 1h` and `x-rate-limit-remaining: 199`,
  so about 200 requests an hour, far above one fetch a day. That is the one address fetched
  (`DOWNLOAD_URL`).
* The answer is one UTF-8 CSV (`Stops.csv`, 101,753,254 bytes, 436,021 rows on 14 Dec 2026; the
  page says "CSV (97.0MB)") of every stop in England, Scotland and Wales. Northern Ireland is not
  in it (its blocks 700 and 970 are "not published in the DfT NaPTAN").
* The header has 43 columns; the ones read are `ATCOCode`, `CommonName`, `NptgLocalityCode`,
  `Easting`, `Northing`, `StopType`, `ModificationDateTime` and `Status`. Easting and northing
  are British National Grid metres (`GridType` is `UKOS`, or empty on 15,723 rows). `Status` is
  `active`, `inactive` or `pending`. `ModificationDateTime` is `2026-08-11T15:51:27`, sometimes
  with a fraction (`...:00.142`), and is empty on 411 kept-type rows.
* Update rate: **the publisher states none for the file.** The data is edited by local
  authorities as they upload it ("The NaPTAN dataset is updated when information is provided by
  staff based throughout local authorities", NaPTAN user guide; the page "Last updated" shows a
  date per authority). The newest `ModificationDateTime` in the file read was 2026-12-14, the
  day it was read, so the file changes continuously. The register record's cadence therefore
  stays a value of ours (see the report for 6R), not a publisher's.
* The publisher advises data users to ignore three columns (`Modification`, `RevisionNumber`,
  `CleardownCode`; "NaPTAN Data quality", published 10 Feb 2025). None is read.

The official `StopType` codes (NaPTAN schema 2.5.1, `NaPT_stop-v2-5-1.xsd`, simple type
`StopTypeEnumeration`, linked from "NaPTAN and NPTG data sets and schema guides" on
https://www.gov.uk/government/publications/national-public-transport-access-node-schema; the
codes `AIR GAT FTD FER FBT RSE RLY RPL TMU MET PLT BCE BST BCS BCQ BCT TXR STR SDA LSE LCB LPL`)
are read like this (their meaning is the schema's own text):

* Kept as one stop each: `BCT` (on street bus, coach, tram stop), `RLY` (rail platform access
  area, the station's own point), `MET` (tram, metro and underground access area), `FER` (ferry
  or dock berth area).
* Kept as one stop per station: `BCS` (bay, stand or stance in a bus or coach station), `BCQ`
  (variable bay), `BCE` (bus or coach station entrance), `BST` (bus or coach station access
  area). The file has no station id, so bus and coach station points that share the exact same
  `CommonName` and `NptgLocalityCode` are one station: the point with the smallest ATCO code
  stands for it, with its own published point (nothing is averaged, rule 2). Two different
  stations with the same name in the same locality would merge: rare, and it only lowers a
  count by one.
* Dropped as parts of a station that `RLY`, `MET` and `FER` already stand for: `RSE` (rail
  entrance), `RPL` (rail platform), `TMU` (tram or metro entrance), `PLT` (metro platform), `FTD`
  (ferry terminal entrance) and `FBT` (ferry berth). Measured on 14 Dec 2026 (active rows, within
  500 m): of 3,731 `RSE`, 20 had no `RLY`; of 1,425 `TMU`, 1 had no `MET`; of 302 `FTD`, 3 had
  no `FER`; of 341 `FBT`, 1 had none. Those few lose a stop they would add: a deliberate,
  counted trade for counting a station once.
* Dropped as not being a bus, coach, rail, tram, metro or ferry stop (founder, 14 Dec 2026): `AIR`
  and `GAT` (airport), `TXR` and `STR` (taxi ranks), `SDA` (car set down), `LSE`, `LCB`, `LPL`
  (lift or cable car). Not in the file at all: `SDA`, `LSE`, `LCB`, `LPL`.
* Only `Status` `active` is kept (`inactive` and `pending` are dropped).

The nation (rule 6) comes from the first three characters of the ATCO code, which "identifies
which Local Transport Authority or entity is responsible for the stops" ("ATCO Area Codes in
use"): `010` to `490` are English authorities, `511` to `582` Welsh, `601` to `690` Scottish and
`700` Northern Irish (`970` is Northern Irish rail, not published). The national blocks (`910`
rail, `920` airports, `930` ferry, `940` tram, `945` automated people mover) say nothing about
the nation, so the nation is `None` for them (rule 7: not known, never England by default). The
leading digit decides: 0 to 4 England, 5 Wales, 6 Scotland, 7 Northern Ireland; anything
else (9 included) is `None`.

Memory measurement (14 Dec 2026, the real file, `ru_maxrss` of one process that ran `tidy` and
read every row): 91.6 MB peak. Rows are streamed; only the bus station groups (about 1,100
entries) are held. The tidy kept 377,019 of 436,021 rows: 371,767 `BCT`, 2,670 `RLY`, 954 `MET`,
498 `FER` and 1,130 bus or coach stations.

Assumptions (the points a contract test must keep watching):

1. The download address above stays the national CSV and needs no key.
2. The header keeps the eight names read, once each. A missing or repeated one fails the tidy.
3. `Easting` and `Northing` are whole metres or empty. An empty one is `None` (never 0, rule 7);
   the read path leaves such a stop out. Anything else fails the tidy, naming only the place.
4. `ModificationDateTime` is ISO with an optional fraction, or empty (`None`). The edition's
   `publisher_date` is the newest such date over every row (inactive included), as it is the
   last change the publisher made to the file; freshness still counts from the fetch.
5. The ATCO code starts with three digits. A kept stop without them fails the tidy.
6. A file with no kept stop at all is refused (a broken file, not "no stops in Britain").

Tidy keeps each fact as published and never rounds or fills in (rule 2).
"""

import csv
import re
from collections.abc import Generator, Iterator
from datetime import date
from pathlib import Path

from vestagraph_pipeline.download import download_https
from vestagraph_pipeline.run import TidyError, TidyResult

SOURCE_ID = "naptan-stops"

# The publisher's documented API for automated download (HTTPS only, checked again before the
# request and after redirects). Without `atcoAreaCodes` it serves the national dataset.
DOWNLOAD_URL = "https://naptan.api.dft.gov.uk/v1/access-nodes?dataFormat=csv"
_TIMEOUT_SECONDS = 600
# The file was 101,753,254 bytes on 14 Dec 2026. The limit leaves room to grow and stops a wrong
# or hostile response from filling the disk.
_MAX_DOWNLOAD_BYTES = 400 * 1024 * 1024

# Stop types kept (see the module docstring for what each is and why).
_ONE_EACH = ("BCT", "RLY", "MET", "FER")
_ONE_PER_STATION = ("BCS", "BCQ", "BCE", "BST")
KEPT_STOP_TYPES: tuple[str, ...] = (*_ONE_EACH, *_ONE_PER_STATION)

# (header in the publisher's file, our column name). `nation` is worked out from the ATCO code.
_HEADERS: tuple[tuple[str, str], ...] = (
    ("ATCOCode", "atco_code"),
    ("CommonName", "common_name"),
    ("StopType", "stop_type"),
    ("Easting", "easting"),
    ("Northing", "northing"),
    ("ModificationDateTime", "modified"),
)
# Read for the filters only, not stored.
_FILTER_HEADERS = ("Status", "NptgLocalityCode")
COLUMNS: tuple[str, ...] = (
    "atco_code",
    "common_name",
    "stop_type",
    "easting",
    "northing",
    "nation",
    "modified",
)

# Column types (decision BE-54): the grid co-ordinates are whole metres. `modified` stays text:
# an ISO date, or NULL when the publisher gave none.
COLUMN_TYPES = {"easting": "integer", "northing": "integer"}
# One UNIQUE index on the ATCO code (the publisher's identifier; a repeat fails the load), and a
# plain index on the easting, which the read path selects an easting band on (as crime does).
UNIQUE_COLUMNS: tuple[str, ...] = ("atco_code",)
INDEX_COLUMNS: tuple[str, ...] = ("easting",)

_WHOLE_NUMBER = re.compile(r"[0-9]+")
_MODIFIED = re.compile(r"([0-9]{4})-([0-9]{2})-([0-9]{2})T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]+)?")
_AREA = re.compile(r"[0-9]{3}")
_NATION_BY_FIRST_DIGIT = {
    "0": "England",
    "1": "England",
    "2": "England",
    "3": "England",
    "4": "England",
    "5": "Wales",
    "6": "Scotland",
    "7": "Northern Ireland",
}


class NaptanStopsAdapter:
    def fetch(self, dest: Path) -> None:
        """Download the national CSV. Any failure is a `FetchError` with no address in it."""
        download_https(DOWNLOAD_URL, dest, max_bytes=_MAX_DOWNLOAD_BYTES, timeout=_TIMEOUT_SECONDS)

    def tidy(self, raw: Path) -> TidyResult:
        """Check the header and every date now (one pass); stream the rows later."""
        positions, newest = self._scan(raw)
        return TidyResult(
            columns=COLUMNS,
            rows=self._rows(raw, positions),
            publisher_date=newest,
            column_types=COLUMN_TYPES,
            unique_columns=UNIQUE_COLUMNS,
            index_columns=INDEX_COLUMNS,
        )

    # -- internals ---------------------------------------------------------------------------

    @staticmethod
    def _lines(raw: Path) -> Generator[list[str]]:
        try:
            with raw.open("r", encoding="utf-8-sig", newline="") as text:
                yield from csv.reader(text)
        except UnicodeDecodeError, csv.Error:
            raise TidyError("the file could not be read as CSV") from None

    def _scan(self, raw: Path) -> tuple[_Positions, date | None]:
        lines = self._lines(raw)
        try:
            header = next(lines, None)
            if header is None:
                raise TidyError("the file is empty")
            positions = _positions(header)
            newest: date | None = None
            for number, line in enumerate(lines, start=2):
                _check_width(line, positions, number)
                found = _modified(line[positions.modified], number)
                if found is not None and (newest is None or found > newest):
                    newest = found
        finally:
            lines.close()
        return positions, newest

    def _rows(self, raw: Path, positions: _Positions) -> Iterator[tuple[str | None, ...]]:
        kept = 0
        stations: dict[tuple[str, str], tuple[str | None, ...]] = {}
        lines = self._lines(raw)
        try:
            next(lines)
            for number, line in enumerate(lines, start=2):
                _check_width(line, positions, number)
                kind = line[positions.stop_type].strip()
                if kind not in KEPT_STOP_TYPES:
                    continue
                if line[positions.status].strip().lower() != "active":
                    continue
                row = _row(line, positions, number)
                if kind in _ONE_EACH:
                    kept += 1
                    yield row
                    continue
                name = row[1]
                locality = line[positions.locality].strip()
                # A point with no name or locality cannot be matched to a station: it stands alone.
                key = (name, locality) if name is not None and locality else (str(row[0]), "")
                held = stations.get(key)
                if held is None or str(row[0]) < str(held[0]):
                    stations[key] = row
        finally:
            lines.close()
        for key in sorted(stations, key=lambda k: str(stations[k][0])):
            kept += 1
            yield stations[key]
        if kept == 0:
            raise TidyError("the file holds no active stop of a kept type")


class _Positions:
    """Where each needed column sits in the header."""

    def __init__(self, header: list[str]) -> None:
        names = [name.strip() for name in header]
        needed = [theirs for theirs, _ in _HEADERS] + list(_FILTER_HEADERS)
        missing = [theirs for theirs in needed if theirs not in names]
        if missing:
            raise TidyError("column missing from the file: " + ", ".join(missing))
        repeated = [theirs for theirs in needed if names.count(theirs) > 1]
        if repeated:
            raise TidyError("the header repeats a column: " + ", ".join(repeated))
        index = {theirs: names.index(theirs) for theirs in needed}
        self.atco = index["ATCOCode"]
        self.name = index["CommonName"]
        self.stop_type = index["StopType"]
        self.easting = index["Easting"]
        self.northing = index["Northing"]
        self.modified = index["ModificationDateTime"]
        self.status = index["Status"]
        self.locality = index["NptgLocalityCode"]
        self.width = max(index.values()) + 1


def _positions(header: list[str]) -> _Positions:
    return _Positions(header)


def _check_width(line: list[str], positions: _Positions, number: int) -> None:
    if len(line) < positions.width:
        raise TidyError(f"line {number} has too few cells")


def _modified(cell: str, number: int) -> date | None:
    text = cell.strip()
    if text == "":
        return None
    found = _MODIFIED.fullmatch(text)
    try:
        if found is None:
            raise ValueError
        return date(int(found[1]), int(found[2]), int(found[3]))
    except ValueError:
        # The cell's text is a value, so only its place is named.
        raise TidyError(f"line {number}, column modified: not a date and time") from None


def _metres(cell: str, column: str, number: int) -> str | None:
    text = cell.strip()
    if text == "":
        return None
    if not _WHOLE_NUMBER.fullmatch(text):
        raise TidyError(f"line {number}, column {column}: not a whole number")
    return text


def _nation(code: str, number: int) -> str | None:
    if not _AREA.fullmatch(code[:3]):
        raise TidyError(f"line {number}, column atco_code: no three-digit area code")
    return _NATION_BY_FIRST_DIGIT.get(code[0])


def _row(line: list[str], positions: _Positions, number: int) -> tuple[str | None, ...]:
    code = line[positions.atco].strip()
    if code == "":
        raise TidyError(f"line {number}, column atco_code: empty")
    found = _modified(line[positions.modified], number)
    return (
        code,
        line[positions.name].strip() or None,
        line[positions.stop_type].strip(),
        _metres(line[positions.easting], "easting", number),
        _metres(line[positions.northing], "northing", number),
        _nation(code, number),
        found.isoformat() if found is not None else None,
    )


ADAPTER = NaptanStopsAdapter()
