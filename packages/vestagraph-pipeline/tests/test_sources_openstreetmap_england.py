"""The OpenStreetMap places adapter (batch 7, plan 7L).

No network: the githubkit client is a small fake with the attributes the adapter reads, and the
artifact is a zip made here from hand-made rows. The tidy tests use the throwaway PostGIS database.

Worked reference point (rule 2: the expected values are the publisher's, not the code's).
Ordnance Survey, "A guide to coordinate systems in Great Britain":

* "Converting between 3D Cartesian and ellipsoidal latitude, longitude and height coordinates"
  (https://docs.os.uk/more-than-maps/a-guide-to-coordinate-systems-in-great-britain/
  converting-between-3d-cartesian-and-ellipsoidal-latitude-longitude-and-height-coordinates)
  gives, on the GRS80 ellipsoid (ETRS89 / WGS84 here), latitude 53 deg 36 min
  43.1653 sec N and longitude 001 deg 39 min 51.9920 sec W (height 299.800 m).
* "Helmert transformation worked example"
  (https://docs.os.uk/more-than-maps/a-guide-to-coordinate-systems-in-great-britain/
  helmert-transformation-worked-example) starts from that same point (x 3790644.900,
  y -110149.210, z 5111482.970) and ends at the National Grid: 422297.792 mE, 412878.741 mN.

In decimal degrees (worked by hand, seven decimals as the job writes them):
  53 + 36/60 + 43.1653/3600 = 53 + 0.6 + 0.0119903611... = 53.6119904
  -(1 + 39/60 + 51.9920/3600) = -(1 + 0.65 + 0.0144422222...) = -1.6644422
OS says the Helmert result is an approximation (a few metres from OSTN15), and PostGIS without the
OSTN15 grid uses a Helmert fit too, so the test allows 5 m, as the brief says.
"""

import csv
import gzip
import hashlib
import io
import json
import math
import zipfile
from collections.abc import Iterator, Sequence
from datetime import UTC, date, datetime
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import psycopg
import pytest
from edition_support import conn as conn
from edition_support import psycopg_url as psycopg_url
from edition_support import record
from vestagraph_pipeline.raw_store import LocalRawStore
from vestagraph_pipeline.register import FieldSpec
from vestagraph_pipeline.run import FetchError, TidyError, run_source
from vestagraph_pipeline.sources import openstreetmap_england as source

NOW = datetime(2026, 12, 16, 12, 0, tzinfo=UTC)
Conn = psycopg.Connection[Any]

OS_LON, OS_LAT = "-1.6644422", "53.6119904"
OS_EASTING, OS_NORTHING = 422297.792, 412878.741
OSM_DATE = "2026-12-14"
HEADER = list(source.CSV_COLUMNS)


def square(lon: float, lat: float, half_lon: float = 0.001, half_lat: float = 0.0006) -> str:
    ring = [
        (lon - half_lon, lat - half_lat),
        (lon + half_lon, lat - half_lat),
        (lon + half_lon, lat + half_lat),
        (lon - half_lon, lat + half_lat),
        (lon - half_lon, lat - half_lat),
    ]
    return "MULTIPOLYGON(((" + ", ".join(f"{x:.7f} {y:.7f}" for x, y in ring) + ")))"


def rows_one_per_subtype() -> list[list[str]]:
    """One made-up place of every subtype, spread over England; the park is square."""
    rows = []
    for number, subtype in enumerate(source.SUBTYPES, start=1):
        lon, lat = -1.5 + number * 0.01, 52.0 + number * 0.05
        outline = square(lon, lat) if subtype == "park" else ""
        rows.append(
            [
                f"node/{number}",
                subtype,
                f"Place {number}",
                "name",
                f"{lon:.7f}",
                f"{lat:.7f}",
                outline,
                OSM_DATE,
            ]
        )
    return rows


def make_gz(rows: list[list[str]], header: list[str] | None = None) -> bytes:
    text = io.StringIO()
    writer = csv.writer(text, lineterminator="\n")
    writer.writerow(header or HEADER)
    writer.writerows(rows)
    buffer = io.BytesIO()
    with gzip.GzipFile("", "wb", mtime=0, fileobj=buffer) as handle:
        handle.write(text.getvalue().encode())
    return buffer.getvalue()


def make_manifest(rows: list[list[str]], gz: bytes, **changes: Any) -> bytes:
    counts = {s: sum(1 for r in rows if r[1] == s) for s in source.SUBTYPES}
    manifest: dict[str, Any] = {
        "osm_date": OSM_DATE,
        "extract_url": "https://download.geofabrik.de/europe/united-kingdom/england-241214.osm.pbf",
        "extract_name": "england-241214.osm.pbf",
        "extract_md5": "0" * 32,
        "csv_sha256": hashlib.sha256(gz).hexdigest(),
        "rows_by_subtype": counts,
        "unnamed_by_subtype": dict.fromkeys(source.SUBTYPES, 0),
        "named_from_other_tag_by_subtype": dict.fromkeys(source.SUBTYPES, 0),
        "max_outline_chars": max((len(r[6]) for r in rows), default=0),
    }
    manifest |= changes
    return json.dumps(manifest).encode()


def artifact_zip(gz: bytes, manifest: bytes) -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(source.CSV_MEMBER, gz)
        archive.writestr(source.MANIFEST_MEMBER, manifest)
    return buffer.getvalue()


def write_raw(
    path: Path,
    rows: list[list[str]],
    *,
    header: list[str] | None = None,
    manifest_changes: dict[str, Any] | None = None,
) -> Path:
    gz = make_gz(rows, header)
    path.write_bytes(source.pack(gz, make_manifest(rows, gz, **(manifest_changes or {}))))
    return path


# -- a fake githubkit client ---------------------------------------------------------------------


def run_of(**changes: Any) -> SimpleNamespace:
    fields: dict[str, Any] = {
        "id": 4242,
        "head_sha": "a" * 40,
        "head_branch": "main",
        "event": "workflow_dispatch",
        "conclusion": "success",
        "path": ".github/workflows/osm-places.yml",
    }
    return SimpleNamespace(**(fields | changes))


class FakeClient:
    def __init__(
        self,
        runs: list[SimpleNamespace],
        *,
        body: bytes = b"",
        artifact: dict[str, Any] | None = None,
    ) -> None:
        artifact_fields = {"id": 7, "name": "osm-places", "expired": False, "size_in_bytes": 100}
        self.calls: list[tuple[str, tuple[Any, ...], dict[str, Any]]] = []
        self._runs, self._body = runs, body
        self._artifact = SimpleNamespace(**(artifact_fields | (artifact or {})))
        self.rest = SimpleNamespace(actions=self)

    def list_workflow_runs(self, *args: Any, **kwargs: Any) -> SimpleNamespace:
        self.calls.append(("runs", args, kwargs))
        return SimpleNamespace(parsed_data=SimpleNamespace(workflow_runs=self._runs))

    def list_workflow_run_artifacts(self, *args: Any, **kwargs: Any) -> SimpleNamespace:
        self.calls.append(("artifacts", args, kwargs))
        return SimpleNamespace(parsed_data=SimpleNamespace(artifacts=[self._artifact]))

    def download_artifact(self, *args: Any, **kwargs: Any) -> SimpleNamespace:
        self.calls.append(("download", args, kwargs))
        body = self._body
        self.served = 0

        def iter_bytes(chunk_size: int | None = None) -> Iterator[bytes]:
            step = chunk_size or len(body) or 1
            for start in range(0, len(body), step):
                self.served += min(step, len(body) - start)
                yield body[start : start + step]

        return SimpleNamespace(iter_bytes=iter_bytes)


def good_body() -> bytes:
    rows = rows_one_per_subtype()
    gz = make_gz(rows)
    return artifact_zip(gz, make_manifest(rows, gz))


def no_database() -> Conn:
    raise AssertionError("fetch must not touch the database")


def fetch_with(client: FakeClient, tmp_path: Path) -> source.OpenStreetMapAdapter:
    adapter = source.OpenStreetMapAdapter(no_database, client)
    adapter.fetch(tmp_path / "raw")
    return adapter


# -- fetch ---------------------------------------------------------------------------------------


def test_openstreetmap_fetch_newest_good_run_stored_with_run_ref(tmp_path: Path) -> None:
    client = FakeClient([run_of()], body=good_body())
    adapter = fetch_with(client, tmp_path)
    # The artifact's two files are in the raw file, and the run id and commit are kept.
    with zipfile.ZipFile(tmp_path / "raw") as archive:
        assert sorted(archive.namelist()) == ["manifest.json", "osm-places.csv.gz"]
    assert adapter._run_ref == f"4242@{'a' * 40}"
    asked = client.calls[0]
    assert asked[1][:3] == ("olaheavy-dev", "vestagraph-platform", "osm-places.yml")
    assert asked[2]["branch"] == "main"
    assert asked[2]["event"] == "workflow_dispatch"


def test_openstreetmap_fetch_run_on_other_branch_refused(tmp_path: Path) -> None:
    client = FakeClient([run_of(head_branch="feat/x")], body=good_body())
    with pytest.raises(FetchError, match="no successful run"):
        fetch_with(client, tmp_path)


def test_openstreetmap_fetch_run_from_other_workflow_refused(tmp_path: Path) -> None:
    client = FakeClient([run_of(path=".github/workflows/other.yml")], body=good_body())
    with pytest.raises(FetchError, match="no successful run"):
        fetch_with(client, tmp_path)


def test_openstreetmap_fetch_failed_run_refused(tmp_path: Path) -> None:
    client = FakeClient([run_of(conclusion="failure")], body=good_body())
    with pytest.raises(FetchError, match="no successful run"):
        fetch_with(client, tmp_path)


def test_openstreetmap_fetch_scheduled_run_refused(tmp_path: Path) -> None:
    client = FakeClient([run_of(event="schedule")], body=good_body())
    with pytest.raises(FetchError, match="no successful run"):
        fetch_with(client, tmp_path)


def test_openstreetmap_fetch_older_good_run_used_when_newest_is_refused(tmp_path: Path) -> None:
    client = FakeClient([run_of(id=2, event="schedule"), run_of(id=1)], body=good_body())
    assert fetch_with(client, tmp_path)._run_ref == f"1@{'a' * 40}"


def test_openstreetmap_fetch_artifact_expired_refused(tmp_path: Path) -> None:
    client = FakeClient([run_of()], body=good_body(), artifact={"expired": True})
    with pytest.raises(FetchError, match=r"expired.*dispatch a fresh run"):
        fetch_with(client, tmp_path)
    assert not any(call[0] == "download" for call in client.calls)


def test_openstreetmap_fetch_hash_mismatch_refused(tmp_path: Path) -> None:
    rows = rows_one_per_subtype()
    gz = make_gz(rows)
    manifest = make_manifest(rows, gz, csv_sha256="0" * 64)
    client = FakeClient([run_of()], body=artifact_zip(gz, manifest))
    with pytest.raises(FetchError, match="SHA-256"):
        fetch_with(client, tmp_path)


def test_openstreetmap_fetch_error_from_github_has_no_detail(tmp_path: Path) -> None:
    class Broken(FakeClient):
        def list_workflow_runs(self, *args: Any, **kwargs: Any) -> SimpleNamespace:
            raise RuntimeError("https://api.github.com/secret-url token ghp_x")

    with pytest.raises(FetchError) as raised:
        fetch_with(Broken([]), tmp_path)
    assert "ghp_" not in str(raised.value)
    assert "github.com" not in str(raised.value)
    # Neither the cause nor the context keeps the GitHub error (it could hold a signed URL).
    assert raised.value.__cause__ is None
    assert raised.value.__context__ is None


def test_openstreetmap_fetch_client_built_with_finite_timeout_and_no_cache(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    token_file = tmp_path / "token"
    token_file.write_text("ghp_secret_value\n")
    monkeypatch.setenv(source.TOKEN_FILE_ENV, str(token_file))
    made: list[tuple[tuple[Any, ...], dict[str, Any]]] = []

    def fake_github(*args: Any, **kwargs: Any) -> FakeClient:
        made.append((args, kwargs))
        return FakeClient([run_of()], body=good_body())

    monkeypatch.setattr(source, "GitHub", fake_github)
    source.OpenStreetMapAdapter(no_database).fetch(tmp_path / "raw")
    args, kwargs = made[0]
    assert args == ("ghp_secret_value",)
    assert kwargs["http_cache"] is False
    assert kwargs["timeout"] == source._TIMEOUT_SECONDS
    assert 0 < kwargs["timeout"] <= 600


def test_openstreetmap_fetch_body_over_cap_stops_reading(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # The API's metadata says 100 bytes, but the body served is 5,000: the cap (1,000 bytes here)
    # stops the read after the chunk that passes it, so the rest is never read.
    monkeypatch.setattr(source, "_MAX_ARTIFACT_BYTES", 1000)
    monkeypatch.setattr(source, "_CHUNK", 100)
    client = FakeClient([run_of()], body=b"x" * 5000, artifact={"size_in_bytes": 100})
    with pytest.raises(FetchError, match="larger than allowed"):
        fetch_with(client, tmp_path)
    assert client.served <= 1000 + 100
    assert client.calls[-1][2] == {"stream": True}


def test_openstreetmap_fetch_token_read_from_file_never_in_error(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    token_file = tmp_path / "token"
    token_file.write_text("ghp_secret_value\n")
    assert source.read_token_file(str(token_file)) == "ghp_secret_value"
    with pytest.raises(FetchError) as raised:
        source.read_token_file(str(tmp_path / "missing-ghp_secret_value"))
    assert "ghp_secret_value" not in str(raised.value)
    monkeypatch.delenv(source.TOKEN_FILE_ENV, raising=False)
    with pytest.raises(FetchError, match="GITHUB_ACTIONS_READ_TOKEN_FILE"):
        source.OpenStreetMapAdapter(no_database).fetch(tmp_path / "raw")


def test_openstreetmap_fetch_same_artifact_makes_same_raw_bytes(tmp_path: Path) -> None:
    body = good_body()
    fetch_with(FakeClient([run_of()], body=body), tmp_path)
    first = (tmp_path / "raw").read_bytes()
    fetch_with(FakeClient([run_of(id=9)], body=body), tmp_path)
    assert (tmp_path / "raw").read_bytes() == first


# -- tidy, on the PostGIS test database -----------------------------------------------------------


def adapter_for(psycopg_url: str) -> source.OpenStreetMapAdapter:
    return source.OpenStreetMapAdapter(lambda: psycopg.connect(psycopg_url, autocommit=True))


def tidied(psycopg_url: str, raw: Path) -> list[tuple[Any, ...]]:
    return list(adapter_for(psycopg_url).tidy(raw).rows)


def test_openstreetmap_tidy_points_converted_to_grid(psycopg_url: str, tmp_path: Path) -> None:
    rows = rows_one_per_subtype()
    rows[0][4:6] = [OS_LON, OS_LAT]
    found = tidied(psycopg_url, write_raw(tmp_path / "raw", rows))
    column = {name: i for i, name in enumerate(source.COLUMNS)}
    east, north = found[0][column["easting"]], found[0][column["northing"]]
    assert isinstance(east, int)
    assert isinstance(north, int)
    # Whole metres within 5 m of the Ordnance Survey's published National Grid point.
    assert math.dist((east, north), (OS_EASTING, OS_NORTHING)) <= 5


def test_openstreetmap_tidy_park_outline_and_box_stored(psycopg_url: str, tmp_path: Path) -> None:
    rows = rows_one_per_subtype()
    park = next(r for r in rows if r[1] == "park")
    park[4:6] = [OS_LON, OS_LAT]
    park[6] = square(float(OS_LON), float(OS_LAT))
    found = tidied(psycopg_url, write_raw(tmp_path / "raw", rows))
    column = {name: i for i, name in enumerate(source.COLUMNS)}
    row = next(r for r in found if r[column["subtype"]] == "park")
    box = [row[column[c]] for c in ("min_easting", "max_easting", "min_northing", "max_northing")]
    assert all(isinstance(v, int) for v in box)
    # The square is 2 * 0.001 degrees of longitude and 2 * 0.0006 of latitude around the OS point.
    # At 53.6 degrees north one degree is about 111,320 * cos(53.6 deg) = 66,150 m of longitude and
    # about 111,230 m of latitude (WGS84 meridian arc), so about 132 m by 133 m.
    assert 127 <= box[1] - box[0] <= 137
    assert 128 <= box[3] - box[2] <= 138
    # The point is inside the box; the outline is a BNG MULTIPOLYGON of whole-metre vertices.
    assert box[0] <= row[column["easting"]] <= box[1]
    assert box[2] <= row[column["northing"]] <= box[3]
    wkt = row[column["outline_bng_wkt"]]
    assert wkt.startswith("MULTIPOLYGON")
    numbers = (
        wkt.replace("MULTIPOLYGON", "")
        .replace("(", " ")
        .replace(")", " ")
        .replace(",", " ")
        .split()
    )
    assert all(n.isdigit() for n in numbers)
    # A place that is not a park has no outline and a box that is just its point.
    shop = next(r for r in found if r[column["subtype"]] == "shop")
    assert shop[column["outline_bng_wkt"]] is None
    assert shop[column["min_easting"]] == shop[column["max_easting"]] == shop[column["easting"]]


def test_openstreetmap_tidy_nation_unknown(psycopg_url: str, tmp_path: Path) -> None:
    found = tidied(psycopg_url, write_raw(tmp_path / "raw", rows_one_per_subtype()))
    nation = source.COLUMNS.index("nation")
    assert len(found) == len(source.SUBTYPES)
    assert {row[nation] for row in found} == {"unknown"}


def test_openstreetmap_tidy_renamed_column_fails_closed(psycopg_url: str, tmp_path: Path) -> None:
    header = ["longitude" if c == "lon" else c for c in HEADER]
    raw = write_raw(tmp_path / "raw", rows_one_per_subtype(), header=header)
    with pytest.raises(TidyError, match="columns are not the expected"):
        adapter_for(psycopg_url).tidy(raw)


@pytest.mark.parametrize(
    ("lon", "lat"),
    [("-1.5", ""), ("", "52.0"), ("0", "0"), ("0.0000000", "0.0000000"), ("x", "52")],
)
def test_openstreetmap_tidy_missing_coordinate_refused(
    psycopg_url: str, tmp_path: Path, lon: str, lat: str
) -> None:
    rows = rows_one_per_subtype()
    rows[1][4:6] = [lon, lat]
    with pytest.raises(TidyError, match="coordinate"):
        tidied(psycopg_url, write_raw(tmp_path / "raw", rows))


def test_openstreetmap_tidy_invalid_outline_refused(psycopg_url: str, tmp_path: Path) -> None:
    rows = rows_one_per_subtype()
    park = next(r for r in rows if r[1] == "park")
    # A bow tie: the edges (0,0)-(1,1) and (1,0)-(0,1) of a unit square cross, so it is invalid.
    x, y, d = -1.6, 53.6, 0.01
    park[6] = f"MULTIPOLYGON((({x} {y}, {x + d} {y + d}, {x + d} {y}, {x} {y + d}, {x} {y})))"
    with pytest.raises(TidyError, match="1% of the park outlines"):
        tidied(psycopg_url, write_raw(tmp_path / "raw", rows))


def test_openstreetmap_tidy_long_outline_read_with_manifest_limit(
    psycopg_url: str, tmp_path: Path
) -> None:
    rows = rows_one_per_subtype()
    park = next(r for r in rows if r[1] == "park")
    # 9,000 vertices on a circle about 100 m across; each "x y" is about 22 characters, so the
    # outline is about 200,000 characters, over Python's default CSV field limit of 131,072.
    vertices = [
        (
            -1.6 + 0.001 * math.cos(2 * math.pi * i / 9000),
            53.6 + 0.0006 * math.sin(2 * math.pi * i / 9000),
        )
        for i in range(9000)
    ]
    vertices.append(vertices[0])
    park[6] = "MULTIPOLYGON(((" + ", ".join(f"{x:.7f} {y:.7f}" for x, y in vertices) + ")))"
    assert len(park[6]) > 131_072
    found = tidied(psycopg_url, write_raw(tmp_path / "raw", rows))
    assert len(found) == len(source.SUBTYPES)
    # An understated limit in the manifest fails closed instead of cutting the outline.
    short = write_raw(tmp_path / "short", rows, manifest_changes={"max_outline_chars": 0})
    with pytest.raises(TidyError, match="could not be read"):
        tidied(psycopg_url, short)


def test_openstreetmap_tidy_subtype_count_differs_from_manifest_refused(
    psycopg_url: str, tmp_path: Path
) -> None:
    rows = rows_one_per_subtype()
    counts = dict.fromkeys(source.SUBTYPES, 1) | {"park": 2}
    raw = write_raw(tmp_path / "raw", rows, manifest_changes={"rows_by_subtype": counts})
    with pytest.raises(TidyError, match="differ from the manifest"):
        tidied(psycopg_url, raw)


def test_openstreetmap_tidy_subtype_absent_refused(psycopg_url: str, tmp_path: Path) -> None:
    rows = [r for r in rows_one_per_subtype() if r[1] != "dentist"]
    with pytest.raises(TidyError, match="no row"):
        tidied(psycopg_url, write_raw(tmp_path / "raw", rows))


def test_openstreetmap_tidy_manifest_without_key_refused(psycopg_url: str, tmp_path: Path) -> None:
    rows = rows_one_per_subtype()
    gz = make_gz(rows)
    manifest = json.loads(make_manifest(rows, gz))
    del manifest["max_outline_chars"]
    raw = tmp_path / "raw"
    raw.write_bytes(source.pack(gz, json.dumps(manifest).encode()))
    with pytest.raises(TidyError, match="manifest lacks a key"):
        adapter_for(psycopg_url).tidy(raw)


# -- the whole run: load, checks, run_ref ----------------------------------------------------------


def sample_record() -> Any:
    return record(
        (
            FieldSpec("osm_ref", "string", required=True),
            FieldSpec("subtype", "string", required=True, enum=tuple(source.SUBTYPES)),
            FieldSpec("name", "string", required=True),
            FieldSpec("name_source", "string", required=True),
            FieldSpec("easting", "integer", required=True, minimum=0),
            FieldSpec("northing", "integer", required=True, minimum=0),
            FieldSpec("nation", "string", required=True, enum=("unknown",)),
        ),
        big=True,
        empty_ok=False,
        limit=0.2,
        source=source.SOURCE_ID,
    )


def test_run_source_osm_goes_live_with_run_ref_and_indexes(
    conn: Conn, psycopg_url: str, tmp_path: Path
) -> None:
    body = good_body()
    client = FakeClient([run_of()], body=body)
    adapter = source.OpenStreetMapAdapter(
        lambda: psycopg.connect(psycopg_url, autocommit=True), client
    )
    outcome = run_source(conn, LocalRawStore(tmp_path / "store"), sample_record(), adapter, NOW)
    assert outcome == "live"
    edition = conn.execute(
        "SELECT run_ref, publisher_date, row_count, status FROM area.editions WHERE source = %s",
        (source.SOURCE_ID,),
    ).fetchone()
    assert edition == (f"4242@{'a' * 40}", date(2026, 12, 14), len(source.SUBTYPES), "live")
    names = conn.execute(
        "SELECT indexdef FROM pg_indexes WHERE tablename = 'openstreetmap_england_e1'"
    ).fetchall()
    indexed = " ".join(str(n[0]) for n in names)
    for column in (
        "(osm_ref)",
        "(easting)",
        "(min_easting)",
        "(max_easting)",
        "(min_northing)",
        "(max_northing)",
    ):
        assert column in indexed


def test_run_source_osm_row_count_change_over_limit_not_live(
    conn: Conn, psycopg_url: str, tmp_path: Path
) -> None:
    def run(rows: list[list[str]], when: datetime) -> str:
        gz = make_gz(rows)
        body = artifact_zip(gz, make_manifest(rows, gz))
        adapter = source.OpenStreetMapAdapter(
            lambda: psycopg.connect(psycopg_url, autocommit=True),
            FakeClient([run_of()], body=body),
        )
        return run_source(conn, LocalRawStore(tmp_path / "store"), sample_record(), adapter, when)

    first = rows_one_per_subtype() * 1
    base = [
        [f"node/{i}-{s}", s, "N", "name", f"{-1.5 + i * 0.001:.7f}", "52.1", "", OSM_DATE]
        for s in source.SUBTYPES
        for i in range(10)
    ]
    for i, r in enumerate(base):
        r[0] = f"node/{i + 100}"
        if r[1] == "park":
            r[6] = square(float(r[4]), 52.1)
    assert run(first, NOW) == "live"
    assert run(base, NOW) == "failed"  # 10 -> 100 rows: far over the 0.2 limit
    assert first


# -- shape guard, skipped parks and the 1% line (fix round 1) ---------------------------

BASE_E, BASE_N = 422000, 412000  # near the Ordnance Survey point above; whole metres


def bng_to_wgs_wkt(conn: Conn, bng_wkt: str) -> str:
    """The input a park would have in the CSV: a British National Grid outline as WGS84 text.

    Only builds test input; the expected results below are worked by hand.
    """
    row = conn.execute(
        "SELECT ST_AsText(ST_Transform(ST_GeomFromText(%s, 27700), 4326), 7)", (bng_wkt,)
    ).fetchone()
    assert row is not None
    return str(row[0]).replace("MULTIPOLYGON", "MULTIPOLYGON")


def multi(*polygons: str) -> str:
    return "MULTIPOLYGON(" + ", ".join(polygons) + ")"


def metres(*rings: Sequence[tuple[float, float]]) -> str:
    """A polygon text from rings of (east, north) offsets from the base point."""
    return (
        "("
        + ", ".join(
            "(" + ", ".join(f"{BASE_E + x} {BASE_N + y}" for x, y in ring) + ")" for ring in rings
        )
        + ")"
    )


def tidy_with_adapter(psycopg_url: str, raw: Path) -> tuple[list[tuple[Any, ...]], Any]:
    adapter = adapter_for(psycopg_url)
    return list(adapter.tidy(raw).rows), adapter


def with_park(rows: list[list[str]], ref: str, outline: str) -> list[list[str]]:
    return [*rows, [ref, "park", "Edge Park", "name", OS_LON, OS_LAT, outline, OSM_DATE]]


def refs(found: list[tuple[Any, ...]]) -> set[str]:
    return {row[0] for row in found}


def test_openstreetmap_tidy_hole_near_edge_never_silently_filled(
    conn: Conn, psycopg_url: str, tmp_path: Path
) -> None:
    # Worked by hand: a 10 m square (0,0)-(10,10) with a hole (1,0.4)-(5,3). The hole's bottom edge
    # is 0.4 m above the shell's, so rounding to whole metres moves it onto the shell's edge
    # (0.4 -> 0) and the rounded shape is invalid. The hole must stay a hole or the park is skipped.
    shell = [(0, 0), (10, 0), (10, 10), (0, 10), (0, 0)]
    hole = [(1, 0.4), (5, 0.4), (5, 3), (1, 3), (1, 0.4)]
    outline = bng_to_wgs_wkt(conn, multi(metres(shell, hole)))
    rows = with_park(rows_one_per_subtype(), "way/900", outline)
    # 100 parks keep one skip inside the 1% line.
    rows += [
        [f"way/{i}", "park", "P", "name", "-1.5", "52.5", square(-1.5, 52.5), OSM_DATE]
        for i in range(1000, 1098)
    ]
    found, adapter = tidy_with_adapter(psycopg_url, write_raw(tmp_path / "raw", rows))
    # The structure repair turns this notch into a shape with no hole, which the guard refuses:
    # the park is skipped and counted, never loaded with its hole filled.
    assert "way/900" not in refs(found)
    assert adapter.skipped_parks == 1


def test_openstreetmap_tidy_part_vanishing_on_rounding_skipped(
    conn: Conn, psycopg_url: str, tmp_path: Path
) -> None:
    # A 10 m square and a second piece 0.3 m across at (20.1, 20.1)-(20.4, 20.4): every vertex of
    # the small piece rounds to (20, 20), so it would vanish silently and the park would have one
    # part instead of two. Refused (the park is skipped).
    big = [(0, 0), (10, 0), (10, 10), (0, 10), (0, 0)]
    tiny = [(20.1, 20.1), (20.4, 20.1), (20.4, 20.4), (20.1, 20.4), (20.1, 20.1)]
    outline = bng_to_wgs_wkt(conn, multi(metres(big), metres(tiny)))
    rows = with_park(rows_one_per_subtype(), "way/901", outline)
    rows += [
        [f"way/{i}", "park", "P", "name", "-1.5", "52.5", square(-1.5, 52.5), OSM_DATE]
        for i in range(1000, 1098)
    ]
    found, adapter = tidy_with_adapter(psycopg_url, write_raw(tmp_path / "raw", rows))
    assert "way/901" not in refs(found)
    assert adapter.skipped_parks == 1


def test_openstreetmap_tidy_hole_smaller_than_a_metre_skipped(
    conn: Conn, psycopg_url: str, tmp_path: Path
) -> None:
    # A 0.3 m hole inside a 10 m square rounds to a point and vanishes: holes 1 -> 0, refused.
    big = [(0, 0), (10, 0), (10, 10), (0, 10), (0, 0)]
    pond = [(5.1, 5.1), (5.4, 5.1), (5.4, 5.4), (5.1, 5.4), (5.1, 5.1)]
    outline = bng_to_wgs_wkt(conn, multi(metres(big, pond)))
    rows = with_park(rows_one_per_subtype(), "way/902", outline)
    rows += [
        [f"way/{i}", "park", "P", "name", "-1.5", "52.5", square(-1.5, 52.5), OSM_DATE]
        for i in range(1000, 1098)
    ]
    found, adapter = tidy_with_adapter(psycopg_url, write_raw(tmp_path / "raw", rows))
    assert "way/902" not in refs(found)
    assert adapter.skipped_parks == 1


def bow_tie() -> str:
    x, y, d = -1.6, 53.6, 0.01
    return f"MULTIPOLYGON((({x} {y}, {x + d} {y + d}, {x + d} {y}, {x} {y + d}, {x} {y})))"


def hundred_parks(bad: int) -> list[list[str]]:
    """100 parks (the manifest's park count), `bad` of them invalid bow ties."""
    rows = [r for r in rows_one_per_subtype() if r[1] != "park"]
    for i in range(100):
        outline = bow_tie() if i < bad else square(-1.5, 52.5)
        rows.append([f"way/{i}", "park", "P", "name", "-1.5", "52.5", outline, OSM_DATE])
    return rows


def test_openstreetmap_tidy_rounding_touch_repaired_and_park_kept(
    conn: Conn, psycopg_url: str, tmp_path: Path
) -> None:
    # Worked by hand: a U-shaped park, a 10 m square (0,0)-(10,10) with a slot 0.4 m wide cut in
    # from the top edge down to y = 2 (slot sides x = 4.8 and x = 5.2). Rounding to whole metres
    # puts both sides of the slot on x = 5, so the ring doubles back on itself (a spike): invalid.
    # The structure repair drops the zero-width slot and leaves the full square: one part, no
    # holes (the same counts as the source), area 10 x 10 = 100 m2. The source area is
    # 100 - 0.4 x 8 = 96.8 m2: a difference of 3.2 m2, inside the perimeter band (about 52 m x 1 m).
    shape = [
        (0, 0), (10, 0), (10, 10), (5.2, 10), (5.2, 2), (4.8, 2), (4.8, 10), (0, 10), (0, 0)
    ]  # fmt: skip
    outline = bng_to_wgs_wkt(conn, multi(metres(shape)))
    rows = with_park(rows_one_per_subtype(), "way/903", outline)
    found, adapter = tidy_with_adapter(psycopg_url, write_raw(tmp_path / "raw", rows))
    kept = {row[0]: row for row in found}
    assert "way/903" in kept
    assert adapter.skipped_parks == 0
    assert len(found) == len(source.SUBTYPES) + 1
    wkt = kept["way/903"][source.COLUMNS.index("outline_bng_wkt")]
    stored = conn.execute(
        "SELECT ST_IsValid(g), ST_Area(g), GeometryType(g) "
        "FROM (SELECT ST_GeomFromText(%s, 27700) AS g) s",
        (wkt,),
    ).fetchone()
    assert stored == (True, 100.0, "MULTIPOLYGON")


def test_openstreetmap_tidy_one_percent_of_parks_skipped_still_loads(
    psycopg_url: str, tmp_path: Path
) -> None:
    # 1 of 100 parks is 1%: not more than 1%, so the load goes on and the park is left out.
    found, adapter = tidy_with_adapter(psycopg_url, write_raw(tmp_path / "raw", hundred_parks(1)))
    assert adapter.skipped_parks == 1
    assert sum(1 for r in found if r[1] == "park") == 99


@pytest.mark.parametrize(
    "outline",
    [
        # A ring that is not closed (first point differs from the last).
        "MULTIPOLYGON(((-1.6 53.6, -1.59 53.6, -1.59 53.61, -1.6 53.61)))",
        # A vertex far outside Great Britain (longitude 40).
        "MULTIPOLYGON(((-1.6 53.6, 40 53.6, -1.59 53.61, -1.6 53.6)))",
        # Not WKT at all.
        "POLYGON EMPTY",
    ],
)
def test_openstreetmap_tidy_unreadable_outline_skipped_not_fatal(
    psycopg_url: str, tmp_path: Path, outline: str
) -> None:
    rows = hundred_parks(0)
    rows[-1][6] = outline  # one park in 100: 1%, not over the line
    found, adapter = tidy_with_adapter(psycopg_url, write_raw(tmp_path / "raw", rows))
    assert adapter.skipped_parks == 1
    assert sum(1 for r in found if r[1] == "park") == 99


def test_openstreetmap_tidy_impossible_manifest_date_is_a_tidy_error(
    psycopg_url: str, tmp_path: Path
) -> None:
    raw = write_raw(
        tmp_path / "raw", rows_one_per_subtype(), manifest_changes={"osm_date": "2026-02-30"}
    )
    with pytest.raises(TidyError, match="not a real date"):
        adapter_for(psycopg_url).tidy(raw)


def test_openstreetmap_tidy_field_limit_restored_while_rows_wait(
    psycopg_url: str, tmp_path: Path
) -> None:
    import csv as csv_module

    before = csv_module.field_size_limit()
    result = adapter_for(psycopg_url).tidy(write_raw(tmp_path / "raw", rows_one_per_subtype()))
    rows = iter(result.rows)
    next(rows)  # the generator is now suspended between batches
    assert csv_module.field_size_limit() == before
    list(rows)
    assert csv_module.field_size_limit() == before


def test_openstreetmap_tidy_over_one_percent_of_parks_skipped_fails(
    psycopg_url: str, tmp_path: Path
) -> None:
    # 2 of 100 is 2%: over the line, the whole load fails.
    with pytest.raises(TidyError, match="1% of the park outlines"):
        tidied(psycopg_url, write_raw(tmp_path / "raw", hundred_parks(2)))


# -- more fail-closed paths (review M3, M4) ------------------------------------------


def test_openstreetmap_field_limit_clamped_to_ceiling() -> None:
    assert source.field_limit(0) == 131_072
    assert source.field_limit(200_000) == 201_024
    assert source.field_limit(10**9) == 50_000_000


def test_openstreetmap_tidy_empty_subtype_refused(psycopg_url: str, tmp_path: Path) -> None:
    rows = rows_one_per_subtype()
    rows[2][1] = ""
    with pytest.raises(TidyError, match="unknown subtype"):
        tidied(psycopg_url, write_raw(tmp_path / "raw", rows))


def test_run_source_osm_duplicate_osm_ref_fails_load(
    conn: Conn, psycopg_url: str, tmp_path: Path
) -> None:
    rows = rows_one_per_subtype()
    rows.append(list(rows[0]))  # the same osm_ref twice
    gz = make_gz(rows)
    body = artifact_zip(gz, make_manifest(rows, gz))
    adapter = source.OpenStreetMapAdapter(
        lambda: psycopg.connect(psycopg_url, autocommit=True), FakeClient([run_of()], body=body)
    )
    outcome = run_source(conn, LocalRawStore(tmp_path / "store"), sample_record(), adapter, NOW)
    assert outcome == "failed"
    failure = conn.execute(
        "SELECT last_failure FROM area.source_state WHERE source = %s", (source.SOURCE_ID,)
    ).fetchone()
    assert failure == ("load-error:23505",)
