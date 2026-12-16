"""OpenStreetMap places, from the extraction job's artifact (batch 7, plan 7L, issue #133).

Register id `openstreetmap-england`. Licence: Open Database Licence (ODbL), "© OpenStreetMap
contributors" (https://www.openstreetmap.org/copyright); share-alike accepted in decision 0061
point 7. The register record and the attribution are plan 7R's.

What this adapter does (design 2026-12-15-batch-7-osm-places-design.md, "How it works" item 2):

* **Fetch.** The GitHub Actions workflow `.github/workflows/osm-places.yml` of
  `olaheavy-dev/vestagraph-platform` reads the Geofabrik England extract and uploads the artifact
  `osm-places` (`osm-places.csv.gz` and `manifest.json`, 90 days). `fetch` asks GitHub (githubkit,
  BE-41; REST "List workflow runs" and "Download an artifact",
  https://docs.github.com/rest/actions/workflow-runs and
  https://docs.github.com/rest/actions/artifacts) for the newest run that is of that workflow
  file, on `main`, started by `workflow_dispatch` and `success` (decision 0061: schedules run on
  the server, never on GitHub). Anything else is refused, whatever the API returns, because each
  field is checked again here. A run whose artifact has expired is refused with a plain message:
  the agent then dispatches a fresh run. The SHA-256 of the downloaded `.csv.gz` must equal the
  manifest's `csv_sha256`. The token is read from the file named by the environment variable
  `GITHUB_ACTIONS_READ_TOKEN_FILE` (a read-only Actions token; it is never logged and never in a
  message). The raw file this adapter stores is a small deterministic zip of the two files, so
  the same artifact always has the same hash.
* **Tidy.** Every point, and every vertex of a park's outline, is converted from WGS84 to British
  National Grid with PostGIS (`ST_Transform` to EPSG:27700) and rounded to whole metres
  (`ST_SnapToGrid(.., 1)` for outlines). This is an input conversion, never a shown figure. PROJ
  uses its best available transformation; without the OSTN15 grid installed it is a Helmert fit
  with an error of a few metres (the same note as the crime topic). An outline that PostGIS
  calls invalid (`ST_IsValid`) in the extract, or that is not a valid
  polygon after the conversion, is skipped (below); nothing invalid is loaded silently.
  Rounding to whole metres can
  make a finely mapped valid outline touch itself; that one case is repaired with `ST_MakeValid`
  and rounded again. Python's CSV field limit (131,072 characters) is raised to the manifest's
  `max_outline_chars` (with a ceiling), because a finely mapped park passes it.
* **Nation (rule 6).** OpenStreetMap tags carry no nation and the England extract runs slightly
  into Wales and Scotland, so `nation` is `unknown` on every row; the reader finds places by
  distance whatever their nation.
* **A refused park outline does not fail the load (DA-53, agent ruling, batch 7).**
  A park outline that PostGIS cannot read (not closed, out of range), is invalid in the
  extract, invalid after rounding, or whose rounding
  would add, drop or fill a part or a hole, or move its area by more than its perimeter times
  1 m, is refused: that park row is left out and counted (`skipped_parks` on the adapter and
  one log line with the count only; the pipeline has no notes column on an edition). The load
  fails only when more than 1% of the manifest's parks are skipped. Nothing is ever loaded with
  a changed shape: a hole 0.4 m from the edge is kept as a hole (the repair uses
  `ST_MakeValid(.., 'method=structure')`, because the default method can fill it) or the park is
  skipped. The `method` option needs PostGIS 3.2 or newer with GEOS 3.10 or newer
  (https://postgis.net/docs/ST_MakeValid.html, "Enhanced: 3.2.0"); the test image is 3.6.
  Size caps: 200 MB artifact, 400 MB CSV member, 50 million characters per field (DA-53).
* **Rule 7.** A row with a missing or out-of-range coordinate is refused, never placed at 0,0.

The tidy table (`area.openstreetmap_england_e<n>`), one row per place:

| column | type | meaning |
|---|---|---|
| `osm_ref` | text, unique | `node/1`, `way/2` or `relation/3` |
| `subtype` | text | one of `SUBTYPES` |
| `name` | text | the display name the job chose (never empty) |
| `name_source` | text | `name`, `brand`, `operator`, `official_name` or `label` |
| `easting`, `northing` | integer | the place's point, whole BNG metres |
| `min_easting` .. `max_northing` (four) | integer | bounding box (a point: itself) |
| `outline_bng_wkt` | text | a park's `MULTIPOLYGON` in BNG metres (WKT), else NULL |
| `nation` | text | always `unknown` |
| `osm_date` | date | the extract's date |

No `religion` or `denomination` exists anywhere (places of worship: name and position only).
"""

import contextlib
import csv
import gzip
import hashlib
import io
import json
import logging
import math
import os
import re
import zipfile
from collections.abc import Callable, Iterator
from datetime import date
from pathlib import Path
from typing import Any

import psycopg
from githubkit import GitHub

from vestagraph_pipeline.run import FetchError, TidyError, TidyResult

SOURCE_ID = "openstreetmap-england"
_LOG = logging.getLogger(__name__)

REPOSITORY_OWNER = "olaheavy-dev"
REPOSITORY_NAME = "vestagraph-platform"
WORKFLOW_FILE = "osm-places.yml"
WORKFLOW_PATH = ".github/workflows/osm-places.yml"
ARTIFACT_NAME = "osm-places"
TOKEN_FILE_ENV = "GITHUB_ACTIONS_READ_TOKEN_FILE"  # noqa: S105 (a variable name, not a secret)

CSV_MEMBER = "osm-places.csv.gz"
MANIFEST_MEMBER = "manifest.json"

# The job's CSV columns, in order (7J contract).
CSV_COLUMNS: tuple[str, ...] = (
    "osm_ref",
    "subtype",
    "name",
    "name_source",
    "lon",
    "lat",
    "outline_wkt",
    "osm_date",
)
SUBTYPES: tuple[str, ...] = (
    "supermarket",
    "shop",
    "park",
    "pharmacy",
    "gp-surgery",
    "hospital",
    "clinic",
    "dentist",
    "police-station",
    "place-of-worship",
)
NAME_SOURCES = frozenset({"name", "brand", "operator", "official_name", "label"})

COLUMNS: tuple[str, ...] = (
    "osm_ref",
    "subtype",
    "name",
    "name_source",
    "easting",
    "northing",
    "min_easting",
    "max_easting",
    "min_northing",
    "max_northing",
    "outline_bng_wkt",
    "nation",
    "osm_date",
)
COLUMN_TYPES = {
    "easting": "integer",
    "northing": "integer",
    "min_easting": "integer",
    "max_easting": "integer",
    "min_northing": "integer",
    "max_northing": "integer",
    "osm_date": "date",
}
UNIQUE_COLUMNS: tuple[str, ...] = ("osm_ref",)
INDEX_COLUMNS: tuple[str, ...] = (
    "easting",
    "min_easting",
    "max_easting",
    "min_northing",
    "max_northing",
)

# The artifact was about a few MB; these caps stop a wrong or hostile answer filling memory.
_MAX_ARTIFACT_BYTES = 200 * 1024**2
_MAX_MEMBER_BYTES = 400 * 1024**2
_MAX_MANIFEST_BYTES = 1024**2
_DEFAULT_FIELD_LIMIT = 131_072
_FIELD_LIMIT_CEILING = 50_000_000  # characters of one outline
_BATCH = 2000
_CHUNK = 1024 * 1024
# Per read or connect (githubkit's `timeout`); the other adapters size theirs the same way.
_TIMEOUT_SECONDS = 300
_RUNS_PER_PAGE = 30
# Great Britain and its seas, with room: a coordinate outside this is a typing error, not a place.
_LON_RANGE = (-11.0, 3.0)
_LAT_RANGE = (49.0, 61.0)
_REF = re.compile(r"(node|way|relation)/[0-9]+")
_ISO_DATE = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}")

Row = tuple[Any, ...]
Connect = Callable[[], "psycopg.Connection[Any]"]

# One statement per batch of rows: the database converts, rounds and checks; Python selects
# nothing and measures nothing. $4 holds a park's WGS84 outline or an empty string.
_CONVERT = """
WITH input AS (
  SELECT t.ord, t.lon, t.lat, t.wkt
  FROM unnest(%s::int[], %s::float8[], %s::float8[], %s::text[]) AS t(ord, lon, lat, wkt)
), converted AS (
  SELECT ord,
         ST_Transform(ST_SetSRID(ST_MakePoint(lon, lat), 4326), 27700) AS pt,
         CASE WHEN wkt = '' THEN NULL ELSE ST_GeomFromText(wkt, 4326) END AS wgs
  FROM input
), snapped AS (
  SELECT ord, pt, wgs,
         CASE WHEN wgs IS NULL THEN NULL ELSE ST_Transform(wgs, 27700) END AS src,
         CASE WHEN wgs IS NULL THEN NULL
              ELSE ST_SnapToGrid(ST_Transform(wgs, 27700), 1) END AS s
  FROM converted
), outlined AS (
  -- Rounding to whole metres can make a valid, finely mapped outline touch itself; that case is
  -- repaired with the "structure" method (it keeps a hole as a hole; the default "linework"
  -- method can fill it), rounded again, polygons only. An outline invalid in WGS84 is never
  -- repaired. Either way the result is checked against the unrounded outline below.
  SELECT ord, pt, wgs, src,
         CASE WHEN s IS NULL THEN NULL
              WHEN ST_IsValid(s) THEN ST_Multi(s)
              ELSE ST_Multi(ST_CollectionExtract(
                     ST_SnapToGrid(ST_MakeValid(s, 'method=structure'), 1), 3)) END AS bng
  FROM snapped
), measured AS (
  SELECT o.*,
         ST_NumGeometries(src) AS src_parts,
         ST_NumGeometries(bng) AS bng_parts,
         (SELECT coalesce(sum(ST_NumInteriorRings(d.geom)), 0) FROM ST_Dump(src) d) AS src_holes,
         (SELECT coalesce(sum(ST_NumInteriorRings(d.geom)), 0) FROM ST_Dump(bng) d) AS bng_holes
  FROM outlined o
)
SELECT ord,
       round(ST_X(pt))::int, round(ST_Y(pt))::int,
       wgs IS NOT NULL AND ST_IsValid(wgs) AS wgs_valid,
       bng IS NOT NULL AND NOT ST_IsEmpty(bng) AND ST_IsValid(bng)
         AND GeometryType(bng) = 'MULTIPOLYGON'
         -- Rounding must not add, drop or fill a part or a hole, nor move the outline's area by
         -- more than a 1 m band along its perimeter.
         AND bng_parts = src_parts AND bng_holes = src_holes
         AND abs(ST_Area(bng) - ST_Area(src)) <= ST_Perimeter(src) * 1.0 AS bng_valid,
       wgs IS NOT NULL AS has_outline,
       ST_AsText(bng),
       round(ST_XMin(bng))::int, round(ST_XMax(bng))::int,
       round(ST_YMin(bng))::int, round(ST_YMax(bng))::int
FROM measured ORDER BY ord
"""


def read_token_file(path_text: str | None) -> str:
    """The token, read from the file the environment names. Any problem is a `FetchError`."""
    if not path_text:
        raise FetchError(f"{TOKEN_FILE_ENV} is not set")
    try:
        token = Path(path_text).read_text(encoding="utf-8").strip()
    except OSError:
        raise FetchError("the GitHub token file could not be read") from None
    if not token:
        raise FetchError("the GitHub token file is empty")
    return token


def _read_capped(response: Any) -> bytes:
    """The streamed body, never holding more than `_MAX_ARTIFACT_BYTES` (a `FetchError` past it)."""
    buffer = bytearray()
    with contextlib.closing(response.iter_bytes(_CHUNK)) as chunks:
        for chunk in chunks:
            buffer += chunk
            if len(buffer) > _MAX_ARTIFACT_BYTES:
                raise FetchError("the artifact is larger than allowed")
    return bytes(buffer)


def field_limit(max_outline_chars: int) -> int:
    """The CSV field limit: the longest outline plus a margin, never below Python's default."""
    return min(max(max_outline_chars + 1024, _DEFAULT_FIELD_LIMIT), _FIELD_LIMIT_CEILING)


def pack(csv_gz: bytes, manifest: bytes) -> bytes:
    """The stored raw file: the two artifact files in a zip with fixed dates and order."""
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_STORED) as archive:
        for name, data in ((MANIFEST_MEMBER, manifest), (CSV_MEMBER, csv_gz)):
            info = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_STORED
            archive.writestr(info, data)
    return buffer.getvalue()


def _members(data: bytes) -> tuple[bytes, bytes]:
    """(manifest bytes, csv.gz bytes) of a zip, within the size caps."""
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            found = {i.filename: i for i in archive.infolist()}
            if set(found) != {CSV_MEMBER, MANIFEST_MEMBER}:
                raise FetchError("the artifact does not hold the expected two files")
            if found[MANIFEST_MEMBER].file_size > _MAX_MANIFEST_BYTES:
                raise FetchError("the artifact's manifest is too large")
            if found[CSV_MEMBER].file_size > _MAX_MEMBER_BYTES:
                raise FetchError("the artifact's CSV is too large")
            return archive.read(MANIFEST_MEMBER), archive.read(CSV_MEMBER)
    except zipfile.BadZipFile:
        raise FetchError("the artifact is not a readable zip file") from None


def _manifest(data: bytes, error: type[Exception]) -> dict[str, Any]:
    try:
        manifest = json.loads(data)
    except ValueError:
        raise error("the manifest is not valid JSON") from None
    if not isinstance(manifest, dict):
        raise error("the manifest is not a JSON object")
    return manifest


def _check_manifest(manifest: dict[str, Any], error: type[Exception]) -> None:
    """The keys and shapes the tidy needs; a missing one fails closed."""
    counts = manifest.get("rows_by_subtype")
    limit = manifest.get("max_outline_chars")
    stamp = manifest.get("osm_date")
    if (
        not isinstance(counts, dict)
        or set(counts) != set(SUBTYPES)
        or not all(
            isinstance(v, int) and not isinstance(v, bool) and v >= 0 for v in counts.values()
        )
        or not isinstance(limit, int)
        or isinstance(limit, bool)
        or limit < 0
        or not isinstance(stamp, str)
        or not _ISO_DATE.fullmatch(stamp)
        or not isinstance(manifest.get("csv_sha256"), str)
    ):
        raise error("the manifest lacks a key the loader needs, or a key has the wrong shape")
    try:
        date.fromisoformat(manifest["osm_date"])
    except ValueError:
        raise error("the manifest's date is not a real date") from None


class OpenStreetMapAdapter:
    """Fetch the job's artifact and make its CSV into rows in British National Grid metres.

    `connect` returns a new psycopg connection (autocommit) used only for the conversion; it must
    not be the connection `run_source` uses, because that one is busy with the `COPY` while the
    rows stream. `client` is a githubkit `GitHub` (a fake in tests); when it is `None`, one is made
    in `fetch` from the token file named by `GITHUB_ACTIONS_READ_TOKEN_FILE`.
    """

    def __init__(self, connect: Connect, client: Any | None = None) -> None:
        self._connect = connect
        self._client = client
        self._run_ref: str | None = None
        self.skipped_parks = 0

    # -- fetch ---------------------------------------------------------------------------------

    def fetch(self, dest: Path) -> None:
        client = self._client
        if client is None:
            # No HTTP cache (githubkit's default cache would keep the artifact in memory) and a
            # finite timeout (the default is none, and the run holds the source's lock).
            client = GitHub(
                read_token_file(os.environ.get(TOKEN_FILE_ENV)),
                http_cache=False,
                timeout=_TIMEOUT_SECONDS,
            )
        fetched: tuple[Any, bytes] | None = None
        try:
            run = self._newest_run(client)
            artifact = self._artifact(client, run.id)
            response = client.rest.actions.download_artifact(
                REPOSITORY_OWNER, REPOSITORY_NAME, artifact.id, "zip", stream=True
            )
            fetched = (run, _read_capped(response))
        except FetchError:
            raise
        except Exception:  # noqa: S110 (githubkit and httpx errors can hold URLs or headers)
            pass
        if fetched is None:
            # Raised outside the `except` block, so no GitHub error stays on `__context__`.
            raise FetchError("GitHub did not answer as expected")
        run, data = fetched
        manifest_bytes, csv_bytes = _members(data)
        manifest = _manifest(manifest_bytes, FetchError)
        if hashlib.sha256(csv_bytes).hexdigest() != manifest.get("csv_sha256"):
            raise FetchError("the CSV does not match the manifest's SHA-256")
        dest.write_bytes(pack(csv_bytes, manifest_bytes))
        self._run_ref = f"{run.id}@{run.head_sha}"

    @staticmethod
    def _newest_run(client: Any) -> Any:
        answer = client.rest.actions.list_workflow_runs(
            REPOSITORY_OWNER,
            REPOSITORY_NAME,
            WORKFLOW_FILE,
            branch="main",
            event="workflow_dispatch",
            status="success",
            per_page=_RUNS_PER_PAGE,
        )
        # Newest first (GitHub's order). Every field is checked again: the query is not trusted.
        for run in answer.parsed_data.workflow_runs:
            path = str(getattr(run, "path", "") or "").split("@", 1)[0]
            if (
                path == WORKFLOW_PATH
                and run.head_branch == "main"
                and run.event == "workflow_dispatch"
                and run.conclusion == "success"
            ):
                return run
        raise FetchError(
            "no successful run of the OpenStreetMap places workflow on main, started by hand: "
            "dispatch a fresh run"
        )

    @staticmethod
    def _artifact(client: Any, run_id: int) -> Any:
        answer = client.rest.actions.list_workflow_run_artifacts(
            REPOSITORY_OWNER, REPOSITORY_NAME, run_id, name=ARTIFACT_NAME
        )
        for artifact in answer.parsed_data.artifacts:
            if artifact.name == ARTIFACT_NAME:
                if artifact.expired:
                    raise FetchError(
                        "the newest run's artifact has expired (90 days): dispatch a fresh run"
                    )
                if artifact.size_in_bytes > _MAX_ARTIFACT_BYTES:
                    raise FetchError("the artifact is larger than allowed")
                return artifact
        raise FetchError("the newest run has no artifact named osm-places")

    # -- tidy ----------------------------------------------------------------------------------

    def tidy(self, raw: Path) -> TidyResult:
        """Check the manifest and the CSV header now; the rows are converted as they stream."""
        try:
            manifest_bytes, csv_bytes = _members(raw.read_bytes())
        except FetchError as problem:
            raise TidyError(str(problem)) from None
        manifest = _manifest(manifest_bytes, TidyError)
        _check_manifest(manifest, TidyError)
        if hashlib.sha256(csv_bytes).hexdigest() != manifest["csv_sha256"]:
            raise TidyError("the CSV does not match the manifest's SHA-256")
        osm_date = date.fromisoformat(manifest["osm_date"])
        limit = field_limit(int(manifest["max_outline_chars"]))
        try:
            header = next(
                csv.reader(io.TextIOWrapper(gzip.GzipFile(fileobj=io.BytesIO(csv_bytes))))
            )
        except OSError, EOFError, StopIteration, csv.Error, UnicodeError:
            raise TidyError("the CSV could not be read") from None
        if tuple(header) != CSV_COLUMNS:
            raise TidyError("the CSV's columns are not the expected ones")
        counts = {s: int(manifest["rows_by_subtype"][s]) for s in SUBTYPES}
        return TidyResult(
            columns=COLUMNS,
            rows=self._rows(csv_bytes, counts, manifest["osm_date"], limit),
            publisher_date=osm_date,
            column_types=COLUMN_TYPES,
            unique_columns=UNIQUE_COLUMNS,
            index_columns=INDEX_COLUMNS,
            run_ref=self._run_ref,
        )

    def _rows(
        self, csv_bytes: bytes, counts: dict[str, int], osm_date: str, limit: int
    ) -> Iterator[Row]:
        seen = dict.fromkeys(SUBTYPES, 0)
        skipped = [0]
        self.skipped_parks = 0
        try:
            text = io.TextIOWrapper(
                gzip.GzipFile(fileobj=io.BytesIO(csv_bytes)), encoding="utf-8", newline=""
            )
            reader = csv.DictReader(text)
            with self._connect() as conn:
                while batch := _read_batch(reader, osm_date, limit):
                    yield from _convert(conn, batch, seen, skipped)
                    _check_skipped(skipped[0], counts["park"])
        except OSError, EOFError, csv.Error, UnicodeError, psycopg.Error:
            raise TidyError("the CSV could not be read or converted") from None
        self.skipped_parks = skipped[0]
        if skipped[0]:
            # A count only: no value, name or reference.
            _LOG.warning("openstreetmap-england: %d park outlines refused and skipped", skipped[0])
        # Every subtype the manifest lists must be present, with the count it states (a skipped
        # park still counts as present: it is in the file and in the manifest).
        accounted = seen | {"park": seen["park"] + skipped[0]}
        if any(count == 0 for count in accounted.values()):
            raise TidyError("a place subtype has no row in the CSV")
        if accounted != counts:
            raise TidyError("the CSV's rows per subtype differ from the manifest's")


def _read_batch(reader: Any, osm_date: str, limit: int) -> list[dict[str, str]]:
    """Up to `_BATCH` checked records. The field limit is raised only while reading (it is
    process-wide), never while the generator is suspended."""
    previous = csv.field_size_limit(limit)
    try:
        batch = []
        for record in reader:
            batch.append(_checked(record, osm_date))
            if len(batch) == _BATCH:
                break
        return batch
    finally:
        csv.field_size_limit(previous)


_OUTLINE_CHARS = re.compile(r"MULTIPOLYGON\(\(\([-+0-9.eE, ()]+\)\)\)")
_RING = re.compile(r"\(([^()]+)\)")


def _outline_readable(wkt: str) -> bool:
    """Is this a WGS84 MULTIPOLYGON text PostGIS can read: closed rings of at least four points,
    every vertex inside Great Britain's range (like a place's point)? Not a validity test."""
    if not _OUTLINE_CHARS.fullmatch(wkt):
        return False
    for ring in _RING.findall(wkt):
        points = [p.split() for p in ring.split(",")]
        if len(points) < 4 or points[0] != points[-1] or any(len(p) != 2 for p in points):
            return False
        try:
            for lon, lat in points:
                if not (
                    _LON_RANGE[0] <= float(lon) <= _LON_RANGE[1]
                    and _LAT_RANGE[0] <= float(lat) <= _LAT_RANGE[1]
                ):
                    return False
        except ValueError:
            return False
    return True


def _checked(record: dict[str, str], osm_date: str) -> dict[str, str]:
    """One CSV record, shape-checked. Messages hold no value."""
    if None in record or any(value is None for value in record.values()):
        raise TidyError("a CSV row has the wrong number of cells")
    if not _REF.fullmatch(record["osm_ref"]):
        raise TidyError("a row has no valid OpenStreetMap reference")
    if record["subtype"] not in SUBTYPES:
        raise TidyError("a row has an unknown subtype")
    if record["name_source"] not in NAME_SOURCES:
        raise TidyError("a row has an unknown name source")
    if not record["name"].strip():
        raise TidyError("a row has no display name")
    if record["osm_date"] != osm_date:
        raise TidyError("a row's date differs from the manifest's")
    if record["outline_wkt"] and record["subtype"] != "park":
        raise TidyError("a row that is not a park has an outline")
    return record


def _coordinate(text: str, low_high: tuple[float, float]) -> float:
    try:
        value = float(text)
    except ValueError:
        raise TidyError("a row has a missing or unreadable coordinate") from None
    if not math.isfinite(value) or not low_high[0] <= value <= low_high[1]:
        raise TidyError("a row has a coordinate outside Great Britain")
    return value


def _check_skipped(skipped: int, parks: int) -> None:
    """Fail when skipped parks pass 1% of the manifest's parks (integer arithmetic)."""
    if skipped * 100 > parks:
        raise TidyError("more than 1% of the park outlines are not valid shapes")


def _convert(
    conn: psycopg.Connection[Any],
    batch: list[dict[str, str]],
    seen: dict[str, int],
    skipped: list[int],
) -> Iterator[Row]:
    lons = [_coordinate(r["lon"], _LON_RANGE) for r in batch]
    lats = [_coordinate(r["lat"], _LAT_RANGE) for r in batch]
    # An outline PostGIS could not read would fail the whole batch: it is left out here and the
    # park is skipped and counted (DA-53).
    readable = [not r["outline_wkt"] or _outline_readable(r["outline_wkt"]) for r in batch]
    wkts = [r["outline_wkt"] if ok else "" for r, ok in zip(batch, readable, strict=True)]
    answer = conn.execute(_CONVERT, (list(range(len(batch))), lons, lats, wkts)).fetchall()
    if len(answer) != len(batch):
        raise TidyError("the database did not convert every row")
    for record, found, ok in zip(batch, answer, readable, strict=True):
        if not ok:
            skipped[0] += 1
            continue
        _, east, north, wgs_valid, bng_valid, has_outline, outline, x0, x1, y0, y1 = found
        if has_outline and not (wgs_valid and bng_valid):
            skipped[0] += 1  # the park is left out of the table; see the module docstring
            continue
        seen[record["subtype"]] += 1
        yield (
            record["osm_ref"],
            record["subtype"],
            record["name"],
            record["name_source"],
            east,
            north,
            x0 if has_outline else east,
            x1 if has_outline else east,
            y0 if has_outline else north,
            y1 if has_outline else north,
            outline if has_outline else None,
            "unknown",
            record["osm_date"],
        )
