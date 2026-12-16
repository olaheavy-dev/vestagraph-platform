"""Extract the places Vestagraph shows from an OpenStreetMap extract (batch 7, task 7J).

Run by `.github/workflows/osm-places.yml` on the Geofabrik England extract; tests run it on small
hand-made files. It writes `osm-places.csv.gz` (one row per place) and `manifest.json`, which the
loader (7L) and the ODbL publishing job (7O) read. The column names below are a contract.

CSV columns: `osm_ref` (`node/1`, `way/2`, `relation/3`), `subtype`, `name`, `name_source`, `lon`,
`lat` (WGS84, seven decimals), `outline_wkt` (parks only: WGS84 `MULTIPOLYGON`, else empty),
`osm_date` (`YYYY-MM-DD`, from the extract header's `osmosis_replication_timestamp`).

How a place becomes a row:
- A tagged node is a point. A closed way or multipolygon relation (pyosmium's area handler) is an
  area; it becomes one point inside it, and a park also keeps its outline.
- The point inside a non-park area is the centroid of its largest outer ring when that lies inside
  the area (outer ring, not in a hole), else the first vertex of that ring. This is simple and
  documented on purpose (Shapely is not used in the job). A park's point is chosen the same way;
  the loader measures parks from the outline, not from this point.
- A node of subtype S inside an area of subtype S is dropped (the area is the place). A way that is
  an outer member of a `leisure=park` multipolygon or boundary relation is not emitted on its own
  (the relation is), unless osmium could not build the relation's area: then its member ways are
  emitted as separate park rows, so a park never disappears.
- `outline_wkt` has no length limit. A finely mapped park can pass Python's default
  `csv.field_size_limit()` (131,072 characters, about 4,800 vertices); the manifest records the
  longest outline as `max_outline_chars` so a reader can set the limit.
- No `religion` or `denomination` is read or stored.
- If the header has no replication timestamp the run fails: a CSV without a date is refused.
"""

import argparse
import csv
import gzip
import hashlib
import io
import itertools
import json
import re
import resource
import sys
import time
from collections import defaultdict
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import osmium

from osm_places.download import EXTRACT_URL, download_verified
from osm_places.tags import SUBTYPE_RULES, NameSource, display_name, subtype_of

COLUMNS = ("osm_ref", "subtype", "name", "name_source", "lon", "lat", "outline_wkt", "osm_date")
SUBTYPES = tuple(subtype for subtype, _ in SUBTYPE_RULES)
GRID_DEGREES = 0.01

Point = tuple[float, float]
Ring = list[Point]


class MissingExtractDateError(Exception):
    """The extract header carries no replication timestamp."""


@dataclass
class Manifest:
    osm_date: str
    extract_url: str
    extract_md5: str
    csv_sha256: str
    rows_by_subtype: dict[str, int]
    unnamed_by_subtype: dict[str, int]  # shown with the plain label (no name tag at all)
    named_from_other_tag_by_subtype: dict[str, int]  # brand, operator or official_name used
    max_outline_chars: int
    extract_name: str = ""


@dataclass
class _Polygon:
    """One outer ring with its holes."""

    outer: Ring
    inners: list[Ring]


@dataclass
class _Row:
    osm_ref: str
    subtype: str
    name: str
    name_source: NameSource
    lon: float
    lat: float
    outline_wkt: str = ""


@dataclass
class _Collected:
    nodes: list[_Row] = field(default_factory=list)
    areas: list[_Row] = field(default_factory=list)
    # Polygons of every kept area, by subtype, for the "node inside an area" check.
    polygons: dict[str, list[_Polygon]] = field(default_factory=lambda: defaultdict(list))


def _ring_area_centroid(ring: Ring) -> tuple[float, Point]:
    """Signed shoelace area and centroid of a closed ring (planar, in degrees)."""
    twice_area = cx = cy = 0.0
    for (x0, y0), (x1, y1) in itertools.pairwise(ring):
        cross = x0 * y1 - x1 * y0
        twice_area += cross
        cx += (x0 + x1) * cross
        cy += (y0 + y1) * cross
    if twice_area == 0.0:
        return 0.0, ring[0]
    return twice_area / 2, (cx / (3 * twice_area), cy / (3 * twice_area))


def _in_ring(point: Point, ring: Ring) -> bool:
    """Ray casting: is the point inside the ring?"""
    x, y = point
    inside = False
    for (x0, y0), (x1, y1) in itertools.pairwise(ring):
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0:
            inside = not inside
    return inside


def _in_polygon(point: Point, polygon: _Polygon) -> bool:
    return _in_ring(point, polygon.outer) and not any(_in_ring(point, h) for h in polygon.inners)


def point_inside(polygons: list[_Polygon]) -> Point:
    """Centroid of the largest outer ring if inside the area, else that ring's first vertex."""
    largest = max(polygons, key=lambda p: abs(_ring_area_centroid(p.outer)[0]))
    centroid = _ring_area_centroid(largest.outer)[1]
    if _in_polygon(centroid, largest):
        return centroid
    return largest.outer[0]


def _fmt(value: float) -> str:
    return f"{value:.7f}"


def _wkt(polygons: list[_Polygon]) -> str:
    def ring(points: Ring) -> str:
        return "(" + ", ".join(f"{_fmt(x)} {_fmt(y)}" for x, y in points) + ")"

    parts = ["(" + ", ".join([ring(p.outer), *(ring(h) for h in p.inners)]) + ")" for p in polygons]
    return "MULTIPOLYGON(" + ", ".join(parts) + ")"


def _valid_ring(nodes: Any) -> Ring:
    return [(n.lon, n.lat) for n in nodes if n.location.valid()]


class _ParkMembers(osmium.SimpleHandler):
    """First pass: ids of ways that are outer members of a `leisure=park` relation."""

    def __init__(self) -> None:
        super().__init__()
        self.way_ids: dict[int, set[int]] = defaultdict(set)  # way id -> its park relation ids

    def relation(self, r: Any) -> None:
        # Only relations osmium builds an area from: a `type=site` park keeps its ways as places.
        if r.tags.get("leisure") != "park" or r.tags.get("type") not in (
            "multipolygon",
            "boundary",
        ):
            return
        for member in r.members:
            if member.type == "w" and member.role in ("outer", ""):
                self.way_ids[member.ref].add(r.id)


class _Places(osmium.SimpleHandler):
    def __init__(self, park_member_ways: dict[int, set[int]]) -> None:
        super().__init__()
        self.park_member_ways = park_member_ways
        self.found = _Collected()
        self.held: dict[int, tuple[_Row, list[_Polygon]]] = {}
        self.built_relations: set[int] = set()

    def node(self, n: Any) -> None:
        subtype = subtype_of(n.tags)
        if subtype is None or not n.location.valid():
            return
        name, source = display_name(n.tags, subtype)
        self.found.nodes.append(
            _Row(f"node/{n.id}", subtype, name, source, n.location.lon, n.location.lat)
        )

    def area(self, a: Any) -> None:
        subtype = subtype_of(a.tags)
        if subtype is None:
            return
        polygons = []
        for outer in a.outer_rings():
            ring = _valid_ring(outer)
            if len(ring) < 4:
                continue
            inners = [r for r in (_valid_ring(i) for i in a.inner_rings(outer)) if len(r) >= 4]
            polygons.append(_Polygon(ring, inners))
        if not polygons:
            return
        lon, lat = point_inside(polygons)
        name, source = display_name(a.tags, subtype)
        kind = "way" if a.from_way() else "relation"
        row = _Row(f"{kind}/{a.orig_id()}", subtype, name, source, lon, lat)
        if subtype == "park":
            row.outline_wkt = _wkt(polygons)
        if a.from_way() and subtype == "park" and a.orig_id() in self.park_member_ways:
            # Held back: it is a place on its own only if its relation's area was not built.
            self.held[a.orig_id()] = (row, polygons)
            return
        if not a.from_way():
            self.built_relations.add(a.orig_id())
        self._keep(row, polygons)

    def _keep(self, row: _Row, polygons: list[_Polygon]) -> None:
        self.found.areas.append(row)
        self.found.polygons[row.subtype].extend(polygons)

    def release_orphans(self) -> None:
        """Keep held park ways none of whose relations produced an area."""
        for way_id, (row, polygons) in self.held.items():
            if not (self.park_member_ways[way_id] & self.built_relations):
                self._keep(row, polygons)


def _extract_date(osm_path: Path) -> str:
    with osmium.io.Reader(str(osm_path)) as reader:
        stamp = reader.header().get("osmosis_replication_timestamp")
    if not stamp or not re.match(r"\d{4}-\d{2}-\d{2}T", stamp):
        raise MissingExtractDateError(
            f"{osm_path.name} has no osmosis_replication_timestamp in its header"
        )
    return stamp[:10]


def _cell(value: float) -> int:
    return int(value // GRID_DEGREES)


def _drop_nodes_inside_areas(found: _Collected) -> list[_Row]:
    """Keep a node unless it lies inside a kept area of the same subtype."""
    index: dict[str, dict[tuple[int, int], list[_Polygon]]] = {}
    for subtype, polygons in found.polygons.items():
        cells: dict[tuple[int, int], list[_Polygon]] = defaultdict(list)
        for polygon in polygons:
            xs = [x for x, _ in polygon.outer]
            ys = [y for _, y in polygon.outer]
            for cx in range(_cell(min(xs)), _cell(max(xs)) + 1):
                for cy in range(_cell(min(ys)), _cell(max(ys)) + 1):
                    cells[(cx, cy)].append(polygon)
        index[subtype] = cells
    kept = []
    for row in found.nodes:
        cells = index.get(row.subtype, {})
        point = (row.lon, row.lat)
        candidates = cells.get((_cell(row.lon), _cell(row.lat)), [])
        if not any(_in_polygon(point, polygon) for polygon in candidates):
            kept.append(row)
    return kept


def extract(
    osm_path: Path,
    out_csv: Path,
    manifest: Path,
    *,
    extract_url: str = "",
    extract_md5: str = "",
    extract_name: str = "",
) -> Manifest:
    """Read `osm_path`, write `out_csv` (gzipped CSV) and `manifest` (JSON), return the manifest."""
    started = time.monotonic()
    osm_date = _extract_date(osm_path)
    members = _ParkMembers()
    members.apply_file(str(osm_path), filters=[osmium.filter.KeyFilter("leisure")])
    _log("park relations", started)
    places = _Places(members.way_ids)
    places.apply_file(
        str(osm_path),
        locations=True,
        filters=[osmium.filter.KeyFilter("shop", "leisure", "amenity")],
    )
    places.release_orphans()
    _log("places", started)
    rows = [*_drop_nodes_inside_areas(places.found), *places.found.areas]
    rows.sort(key=lambda r: (r.subtype, r.osm_ref))

    # mtime=0 and a fixed name keep the gzip bytes, and so the hash, the same for the same rows.
    with out_csv.open("wb") as raw, gzip.GzipFile("", "wb", mtime=0, fileobj=raw) as gz:
        text = io.TextIOWrapper(gz, encoding="utf-8", newline="")
        writer = csv.writer(text, lineterminator="\n")
        writer.writerow(COLUMNS)
        for r in rows:
            writer.writerow(
                [
                    r.osm_ref,
                    r.subtype,
                    r.name,
                    r.name_source,
                    _fmt(r.lon),
                    _fmt(r.lat),
                    r.outline_wkt,
                    osm_date,
                ]
            )
        text.flush()
        text.detach()

    result = Manifest(
        osm_date=osm_date,
        extract_url=extract_url,
        extract_md5=extract_md5,
        csv_sha256=hashlib.sha256(out_csv.read_bytes()).hexdigest(),
        rows_by_subtype={s: sum(1 for r in rows if r.subtype == s) for s in SUBTYPES},
        unnamed_by_subtype={
            s: sum(1 for r in rows if r.subtype == s and r.name_source == "label") for s in SUBTYPES
        },
        named_from_other_tag_by_subtype={
            s: sum(1 for r in rows if r.subtype == s and r.name_source not in ("name", "label"))
            for s in SUBTYPES
        },
        max_outline_chars=max((len(r.outline_wkt) for r in rows), default=0),
        extract_name=extract_name,
    )
    manifest.write_text(json.dumps(result.__dict__, indent=2) + "\n", encoding="utf-8")
    return result


def _log(step: str, started: float) -> None:
    """Print elapsed time and peak memory (Linux: ru_maxrss is in KiB) to the job log."""
    peak_mib = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024
    print(  # noqa: T201
        f"[{time.monotonic() - started:.0f}s] after {step}: peak memory {peak_mib} MiB",
        file=sys.stderr,
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0] if __doc__ else "")
    parser.add_argument("--out-dir", type=Path, required=True)
    parser.add_argument("--work-dir", type=Path, required=True)
    parser.add_argument("--url", default=EXTRACT_URL)
    args = parser.parse_args()
    args.out_dir.mkdir(parents=True, exist_ok=True)
    args.work_dir.mkdir(parents=True, exist_ok=True)
    pbf = args.work_dir / "england-latest.osm.pbf"
    download = download_verified(args.url, pbf)
    result = extract(
        pbf,
        args.out_dir / "osm-places.csv.gz",
        args.out_dir / "manifest.json",
        extract_url=download.url,
        extract_md5=download.md5,
        extract_name=download.name,
    )
    print(json.dumps(result.__dict__, indent=2))  # noqa: T201


if __name__ == "__main__":
    main()
