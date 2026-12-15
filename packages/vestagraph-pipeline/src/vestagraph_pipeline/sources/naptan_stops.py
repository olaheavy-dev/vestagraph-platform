"""NaPTAN, the national list of public transport stops in Great Britain (DfT).

Register id `naptan-stops` (batch 6, plan 6A, issue #128). Licence: Open Government Licence v3.0
(the publisher's site says "All content is available under the Open Government Licence v3.0").

What the publisher's download is (read on 14 and 15 Dec 2026 from
https://beta-naptan.dft.gov.uk/download, `/download/national`, `/terms-conditions`,
`/additional-info`, `/last-updated` and the articles "ATCO Area Codes in use" (published
26 Aug 2026), "NaPTAN Data quality" and "Managed removal of stops"; the code list from the
NaPTAN schema 2.5.1, see below):

* The download page asks for no registration and no key. Its "Download" button is a form that
  needs a browser token, so it is not the automated route. The publisher's own, documented
  route for automated download is its API (https://naptan.api.dft.gov.uk/swagger, "The NaPTAN &
  NPTG API can be used to automatically download transport, gazetteer and locality data"). Its
  endpoint `GET /v1/access-nodes?dataFormat=xml` (no `atcoAreaCodes`) serves the whole national
  file. It needs no key; its answers carry `x-rate-limit-limit: 1h` and
  `x-rate-limit-remaining: 199`, so about 200 requests an hour, far above one fetch a month.
  That is the one address fetched (`DOWNLOAD_URL`).
* **Why XML, not CSV (15 Dec 2026).** The first version of this adapter read the CSV
  (`dataFormat=csv`, 101,753,254 bytes). The CSV has no station id, so a station could only be
  guessed from names, which counted one station many times (a bus interchange's bays named
  "Stand A" to "Stand U" were 21 stations; Clapham Junction's rail access areas were 5). The XML
  carries the publisher's own groups, `StopAreas/StopAreaRef` on each stop point, so the CSV
  route is dropped and the XML replaces it fully.
* The answer is one UTF-8 XML file (`NaPTAN.xml`, 579,370,575 bytes, 437,132 `StopPoint`
  elements on 14 Dec 2026), namespace `http://www.naptan.org.uk/`, schema version 2.4, of every
  stop in England, Scotland and Wales. Northern Ireland is not in it (its blocks 700 and 970 are
  "not published in the DfT NaPTAN"). The elements read, per `StopPoint` (attribute `Status`:
  `active`, `inactive` or `pending`; attribute `ModificationDateTime`, `2026-08-11T15:51:27`,
  sometimes with a fraction): `AtcoCode`, `Descriptor/CommonName`, `Place/NptgLocalityRef` (not
  stored), `Place/Location` (`Easting` and `Northing`, British National Grid metres),
  `StopClassification/StopType`, the `BusStopType` below `StopClassification`, and
  `StopAreas/StopAreaRef` (the stop area's code, with its own `Status` attribute).
* Update rate: **the publisher states none for the file.** The data is edited by local
  authorities as they upload it ("The NaPTAN dataset is updated when information is provided by
  staff based throughout local authorities", NaPTAN user guide; the page "Last updated" shows a
  date per authority). The newest `ModificationDateTime` was 2026-12-14, the day it was read,
  so the file changes continuously. The register's cadence is therefore our own choice, not the
  publisher's: monthly, allowed age P45D (founder, 15 Dec 2026).
* The publisher advises data users to ignore `Modification`, `RevisionNumber` and `CleardownCode`
  ("NaPTAN Data quality", published 10 Feb 2025). None is read.

The official `StopType` codes (NaPTAN schema 2.5.1, `NaPT_stop-v2-5-1.xsd`, simple type
`StopTypeEnumeration`, linked from "NaPTAN and NPTG data sets and schema guides" on
https://www.gov.uk/government/publications/national-public-transport-access-node-schema; the
codes `AIR GAT FTD FER FBT RSE RLY RPL TMU MET PLT BCE BST BCS BCQ BCT TXR STR SDA LSE LCB LPL`)
are read like this (their meaning is the schema's own text):

* Kept, one row per point: `BCT` (on street bus, coach, tram stop). `BusStopType` is stored as
  `bus_stop_type`: `MKD` marked, `CUS` custom, `HAR` hail and ride section and `FLX` flexible
  zone. About 10,000 `HAR` and 1,300 `FLX` rows are a stretch of road or an area, not a point;
  they are kept and labelled, and whether they are shown is the read path's decision.
* Kept, one row per station: `RLY` (rail platform access area), `MET` (tram, metro and
  underground access area), `FER` (ferry or dock berth area), and the bus and coach station
  types `BCS` (bay, stand or stance), `BCQ` (variable bay), `BCE` (entrance) and `BST` (access
  area). A station is the set of points that share a `StopAreaRef`, by mode (rail, metro, ferry,
  bus and coach: a bus bay and a rail access area in the same area are not merged). Points that
  are linked by two areas are one station (union of areas). The row is the member with the
  smallest ATCO code that has a point (if none has a point, the smallest code, with no point),
  with its own name and point: nothing is averaged (rule 2). A point with no active
  `StopAreaRef` is one row on its own.
* **The distance rule (the agent's ruling, 15 Dec 2026, batch 6; not a publisher rule).** The
  publisher's stop areas leave gaps: on 14 Dec 2026 about 1,000 of 4,031 bus and coach station
  points had none, and Clapham Junction's five rail access areas were five stop areas. After the
  grouping above, station rows are merged when they are within `_NEAR_METRES` (200 m,
  Euclidean on easting and northing) of a group's anchor: bus and coach station types
  (`BCS BCE BCQ BST`, never `BCT`, hail and ride or flexible zones) when they share the
  `NptgLocalityCode`; `RLY`, `MET` and `FER` when they have the same normalised `CommonName`
  (case and white space folded, one trailing "rail station", "underground station", "metro
  station", "tram station" or "station" removed, in the same mode only). Rows are taken in ATCO
  code order and each joins the first group whose anchor (its first, smallest-code row) is
  within 200 m, so a group is never wider than 200 m from its anchor (no chaining). The anchor
  stays, with its name and point. A row without a point, locality or name stands alone.
  Result on 14 Dec 2026: 4,031 bus and coach station points became 571 rows (1,389 after stop
  areas alone), 2,670 `RLY` points 2,641 rows, 954 `MET` points 943 and 498 `FER` points 497;
  no kept station row is within 200 m of another in its locality (bus) or of one with its
  name (rail, metro, ferry).
* Dropped as station parts that `RLY`, `MET` and `FER` already stand for: `RSE` (rail
  entrance), `RPL` (rail platform), `TMU` (tram or metro entrance), `PLT` (metro platform), `FTD`
  (ferry terminal entrance) and `FBT` (ferry berth). Measured on 14 Dec 2026 (active rows, within
  500 m): of 3,731 `RSE`, 20 had no `RLY`; of 1,425 `TMU`, 1 had no `MET`; of 302 `FTD`, 3 had
  no `FER`; of 341 `FBT`, 1 had none. Those few lose a stop: a deliberate, counted trade.
* Dropped as not being a bus, coach, rail, tram, metro or ferry stop (founder, 14 Dec 2026):
  `AIR` and `GAT` (airport), `TXR` and `STR` (taxi ranks), `SDA`, `LSE`, `LCB`, `LPL`.
* Only `Status` `active` is kept (`inactive` and `pending` are dropped).

The nation (rule 6) comes from the first three characters of the ATCO code, which "identifies
which Local Transport Authority or entity is responsible for the stops" ("ATCO Area Codes in
use"). So `nation` is the nation of the responsible authority, not a measured location: a stop
beside the border can be looked after from the other side. `010` to `490` are English
authorities, `511` to `582` Welsh, `601` to `690` Scottish and `700` Northern Irish (`970` is
Northern Irish rail, not published). The national blocks (`910` rail, `920` airports, `930`
ferry, `940` tram, `945` automated people mover) say nothing about the nation, so the nation is
`None` for them (rule 7: not known, never England by default). The leading digit decides: 0 to
4 England, 5 Wales, 6 Scotland, 7 Northern Ireland; anything else (9 included) is `None`. Every
known nation sorts before every unknown one, so a station row (smallest code) never loses a
known nation to a national-block member.

Memory measurement (15 Dec 2026, the real file, `ru_maxrss` of one process that ran `tidy` and
read every row; about a minute): 248 MB peak after `tidy`, 264 MB with every row read. It kept
376,419 of 437,132 stop points: 371,767 `BCT`, 2,641 `RLY`, 943 `MET`, 497 `FER` and 571 bus
or coach stations. The file is read in one streamed pass; only the kept rows are held, never
the XML tree.

Assumptions (the points a contract test must keep watching):

1. The API address above stays the national XML and needs no key.
2. The root element is `NaPTAN` in the namespace above and every `StopPoint` has `AtcoCode`,
   `StopType` and a `Status` attribute; anything else fails the tidy. A file in which no kept
   stop has both co-ordinates fails too (a renamed `Easting` or `Northing` element would
   otherwise show as "no point").
3. `Easting` and `Northing` are whole metres or absent. Absent is `None` (never 0, rule 7).
   Values are kept as published: one real stop in Cardiff has an easting of 759,596, outside
   Great Britain's grid, which is the publisher's typing error; the read path bounds points.
4. `ModificationDateTime` is ISO with an optional fraction, or absent (`None`). The edition's
   `publisher_date` is the newest such date over every stop point, ignoring any date after the
   day of the tidy (a typing error must not date the source in the future); freshness still
   counts from the fetch.
5. The ATCO code starts with three digits. A kept stop without them fails the tidy.
6. A file with no kept stop at all is refused (a broken file, not "no stops in Britain").
7. The file is the publisher's own, fetched over HTTPS. `xml.etree.ElementTree` (expat) is used
   for it. Expat fetches no external entity or external DTD (an external entity fails the parse),
   but it does expand entities declared in an internal DTD; Expat 2.7.2 and newer refuse the
   "billion laughs", "quadratic blowup" and "large tokens" attacks ("XML security",
   https://docs.python.org/3/library/xml.html). Whether that holds depends on the Expat the
   interpreter uses (`pyexpat.EXPAT_VERSION`; 2.10.0 in the development environment), so `tidy`
   fails closed (`TidyError`) when `pyexpat.version_info` is below 2.7.2.

Tidy keeps each fact as published and never rounds or fills in (rule 2).
"""

import pyexpat
import xml.etree.ElementTree as ET
from collections.abc import Iterator
from datetime import UTC, date, datetime
from pathlib import Path

from vestagraph_pipeline.download import download_https
from vestagraph_pipeline.run import TidyError, TidyResult

SOURCE_ID = "naptan-stops"

# The publisher's documented API for automated download (HTTPS only, checked again before the
# request and after redirects). Without `atcoAreaCodes` it serves the national dataset.
DOWNLOAD_URL = "https://naptan.api.dft.gov.uk/v1/access-nodes?dataFormat=xml"
_TIMEOUT_SECONDS = 1800
# The file was 579,370,575 bytes on 14 Dec 2026. The limit leaves room to grow and stops a wrong
# or hostile response from filling the disk.
_MAX_DOWNLOAD_BYTES = 2 * 1024**3

_NS = "{http://www.naptan.org.uk/}"

# Stop types kept (see the module docstring for what each is and why), and the mode a station's
# points are grouped within. `BCT` is never grouped.
_ONE_EACH = ("BCT",)
_MODE = {"RLY": "rail", "MET": "metro", "FER": "ferry"} | dict.fromkeys(
    ("BCS", "BCQ", "BCE", "BST"), "bus"
)
KEPT_STOP_TYPES: tuple[str, ...] = ("BCT", "RLY", "MET", "FER", "BCS", "BCQ", "BCE", "BST")

COLUMNS: tuple[str, ...] = (
    "atco_code",
    "common_name",
    "stop_type",
    "bus_stop_type",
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

Row = tuple[str | None, ...]
# (mode, locality, row, stop area codes) of a station point.
_Member = tuple[str, str | None, Row, list[str]]

# Station rows the publisher did not group are merged when this close (metres, Euclidean on
# easting and northing; bus and coach station types in one locality, rail, metro and ferry with
# the same normalised name). This is the agent's ruling (15 Dec 2026, batch 6), not a
# publisher rule: the publisher's stop areas leave gaps (about 1,000 bus station points have
# none, and Clapham Junction's five rail access areas are five stop areas).
_NEAR_METRES = 200
_NAME_SUFFIXES = (
    "underground station",
    "rail station",
    "metro station",
    "tram station",
    "station",
)


class NaptanStopsAdapter:
    def fetch(self, dest: Path) -> None:
        """Download the national XML. Any failure is a `FetchError` with no address in it."""
        download_https(DOWNLOAD_URL, dest, max_bytes=_MAX_DOWNLOAD_BYTES, timeout=_TIMEOUT_SECONDS)

    def tidy(self, raw: Path) -> TidyResult:
        """Read the whole file now (one streamed pass), so a bad stop fails here.

        Only the kept rows are held (about 380,000 short tuples), never the XML tree.
        """
        rows, newest = _read(raw)
        return TidyResult(
            columns=COLUMNS,
            rows=iter(rows),
            publisher_date=newest,
            column_types=COLUMN_TYPES,
            unique_columns=UNIQUE_COLUMNS,
            index_columns=INDEX_COLUMNS,
        )


class _Station:
    """Union-find over (mode, stop area code), then over the points that name them."""

    def __init__(self) -> None:
        self._parent: dict[tuple[str, str], tuple[str, str]] = {}

    def find(self, key: tuple[str, str]) -> tuple[str, str]:
        parent = self._parent.setdefault(key, key)
        while parent != self._parent[parent]:
            self._parent[parent] = self._parent[self._parent[parent]]
            parent = self._parent[parent]
        return parent

    def join(self, first: tuple[str, str], other: tuple[str, str]) -> None:
        self._parent[self.find(first)] = self.find(other)


def _text(element: ET.Element, path: str) -> str | None:
    found = element.find(path)
    if found is None or found.text is None:
        return None
    return found.text.strip() or None


def _metres(value: str | None, column: str, code: str) -> str | None:
    if value is None:
        return None
    if not value.isascii() or not value.isdigit():
        # The cell's text is a value, so only its place is named.
        raise TidyError(f"stop {code}, column {column}: not a whole number")
    return value


def _modified(value: str | None, code: str) -> date | None:
    if value is None or value.strip() == "":
        return None
    try:
        return datetime.fromisoformat(value.strip()).date()
    except ValueError:
        raise TidyError(f"stop {code}, column modified: not a date and time") from None


def _nation(code: str) -> str | None:
    if len(code) < 3 or not (code[:3].isascii() and code[:3].isdigit()):
        raise TidyError("an ATCO code has no three-digit area code")
    return _NATION_BY_FIRST_DIGIT.get(code[0])


def _point(point: ET.Element, code: str) -> Row:
    """One kept stop point as a row."""
    kind = _text(point, f"{_NS}StopClassification/{_NS}StopType") or ""
    found = _modified(point.get("ModificationDateTime"), code)
    easting = _metres(_text(point, f"{_NS}Place/{_NS}Location//{_NS}Easting"), "easting", code)
    northing = _metres(_text(point, f"{_NS}Place/{_NS}Location//{_NS}Northing"), "northing", code)
    return (
        code,
        _text(point, f"{_NS}Descriptor/{_NS}CommonName"),
        kind,
        _text(point, f"{_NS}StopClassification//{_NS}BusStopType"),
        easting,
        northing,
        _nation(code),
        found.isoformat() if found is not None else None,
    )


def _areas(point: ET.Element) -> list[str]:
    """The codes of the point's active stop areas (an area with another `Status` is ignored)."""
    found = []
    for ref in point.findall(f"{_NS}StopAreas/{_NS}StopAreaRef"):
        status = (ref.get("Status") or "active").strip().lower()
        if status == "active" and ref.text and ref.text.strip():
            found.append(ref.text.strip())
    return found


def _stations(members: list[_Member]) -> Iterator[tuple[str, str | None, Row]]:
    """One row per station: the members that share (or chain through) a stop area."""
    union = _Station()
    ungrouped: list[tuple[str, str | None, Row]] = []
    placed: list[tuple[tuple[str, str], str | None, Row]] = []
    for mode, locality, row, areas in members:
        if not areas:
            ungrouped.append((mode, locality, row))
            continue
        keys = [(mode, area) for area in areas]
        for other in keys[1:]:
            union.join(keys[0], other)
        placed.append((keys[0], locality, row))
    groups: dict[tuple[str, str], list[tuple[str | None, Row]]] = {}
    for key, locality, row in placed:
        groups.setdefault(union.find(key), []).append((locality, row))
    yield from ungrouped
    for key, found in groups.items():
        # The smallest code that has a point (both co-ordinates), else the smallest code.
        with_point = [f for f in found if f[1][4] is not None and f[1][5] is not None]
        locality, row = min(with_point or found, key=lambda f: str(f[1][0]))
        yield key[0], locality, row


def _normal_name(name: str | None) -> str | None:
    """Case and white space folded, one trailing station suffix removed (same mode only)."""
    if name is None:
        return None
    folded = " ".join(name.casefold().split())
    for suffix in _NAME_SUFFIXES:
        if folded.endswith(" " + suffix):
            folded = folded[: -len(suffix) - 1].strip()
            break
    return folded or None


def _merge_near(rows: list[tuple[str, str | None, Row]]) -> list[Row]:
    """Merge station rows that the publisher did not group (the ruling above `_NEAR_METRES`).

    Rows go in ATCO code order. A row joins the first group of its kind whose anchor (the
    group's first row) is within `_NEAR_METRES` of it, so a group is never wider than that from
    its anchor (no chaining). Bus and coach station types match on the locality, rail, metro and
    ferry on the normalised name; a row without a point, or without a locality or name, stands
    alone.
    """
    anchors: dict[tuple[str, str], list[tuple[int, int]]] = {}
    kept: list[Row] = []
    for mode, locality, row in sorted(rows, key=lambda r: str(r[2][0])):
        if row[4] is None or row[5] is None:
            kept.append(row)
            continue
        matched = locality if mode == "bus" else _normal_name(row[1])
        if matched is None:
            kept.append(row)
            continue
        east, north = int(row[4]), int(row[5])
        near = anchors.setdefault((mode, matched), [])
        if any((east - e) ** 2 + (north - n) ** 2 <= _NEAR_METRES**2 for e, n in near):
            continue
        near.append((east, north))
        kept.append(row)
    return kept


# Expat 2.7.2 and newer refuse the entity-expansion attacks ("XML security",
# https://docs.python.org/3/library/xml.html); the interpreter may use the system's Expat.
_MIN_EXPAT = (2, 7, 2)


def _read(raw: Path) -> tuple[list[Row], date | None]:
    if tuple(pyexpat.version_info) < _MIN_EXPAT:
        # In `tidy`, before any parsing: a `FetchError` would send the run to download again,
        # but the download is fine; the host's Expat is the problem.
        raise TidyError("the XML parser (Expat) is older than 2.7.2")
    today = datetime.now(UTC).date()
    singles: list[Row] = []
    members: list[_Member] = []
    newest: date | None = None
    container: ET.Element | None = None
    first = True
    try:
        with raw.open("rb") as handle:
            for event, element in ET.iterparse(handle, events=("start", "end")):  # noqa: S314 (assumption 7)
                if event == "start":
                    if first:
                        first = False
                        if element.tag != f"{_NS}NaPTAN":
                            raise TidyError("the file is not a NaPTAN file")
                    if element.tag == f"{_NS}StopPoints":
                        container = element
                    continue
                if element.tag == f"{_NS}StopArea":
                    element.clear()
                    continue
                if element.tag != f"{_NS}StopPoint":
                    continue
                code = _text(element, f"{_NS}AtcoCode")
                kind = _text(element, f"{_NS}StopClassification/{_NS}StopType")
                status = element.get("Status")
                if code is None or kind is None or status is None:
                    raise TidyError("a stop point has no ATCO code, stop type or status")
                found = _modified(element.get("ModificationDateTime"), code)
                if found is not None and found <= today and (newest is None or found > newest):
                    newest = found
                if kind in KEPT_STOP_TYPES and status.strip().lower() == "active":
                    row = _point(element, code)
                    if kind in _ONE_EACH:
                        singles.append(row)
                    else:
                        members.append(
                            (
                                _MODE[kind],
                                _text(element, f"{_NS}Place/{_NS}NptgLocalityRef"),
                                row,
                                _areas(element),
                            )
                        )
                element.clear()
                if container is not None:
                    container.clear()
    except ET.ParseError:
        raise TidyError("the file could not be read as XML") from None
    rows = singles + _merge_near(list(_stations(members)))
    if not rows:
        raise TidyError("the file holds no active stop of a kept type")
    if all(row[4] is None or row[5] is None for row in rows):
        raise TidyError("no kept stop has a point")
    return rows, newest


ADAPTER = NaptanStopsAdapter()
