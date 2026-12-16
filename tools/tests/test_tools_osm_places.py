"""Tests for tools/osm_places (batch 7, task 7J). No test touches the network.

The `.osm` files in tools/tests/data/osm/ are small and hand-made with invented positions.
The extract header's date only exists in a PBF file, so the tests copy each `.osm` file into a
`.osm.pbf` with a header date first (`_pbf`). Expected values are worked out by hand in the
comments, never taken from the code under test.
"""

import csv
import gzip
import hashlib
import http.client
import io
import json
import re
import shutil
import sys
import urllib.request
from pathlib import Path

import osm_places.download as download_module
import osm_places.extract as extract_module
import osmium
import pytest
from osm_places.download import (
    ChecksumMismatchError,
    Download,
    DownloadTooLargeError,
    download_verified,
)
from osm_places.extract import MissingExtractDateError, extract
from osm_places.tags import display_name, subtype_of

DATA = Path(__file__).parent / "data" / "osm"
DATE = "2026-11-30"  # the header stamp below is 2026-11-30T21:00:00Z


def _pbf(tmp_path: Path, name: str, *, stamp: str | None = f"{DATE}T21:00:00Z") -> Path:
    header = osmium.io.Header()
    if stamp:
        header.set("osmosis_replication_timestamp", stamp)
    out = tmp_path / f"{name}.osm.pbf"
    writer = osmium.SimpleWriter(str(out), 0, header)
    for obj in osmium.FileProcessor(str(DATA / f"{name}.osm")):
        writer.add(obj)
    writer.close()
    return out


def _run(tmp_path: Path, name: str) -> tuple[list[dict[str, str]], Path, extract_module.Manifest]:
    out_csv = tmp_path / "osm-places.csv.gz"
    manifest = extract(_pbf(tmp_path, name), out_csv, tmp_path / "manifest.json")
    with gzip.open(out_csv, "rt", encoding="utf-8", newline="") as handle:
        rows = list(csv.DictReader(handle))
    return rows, out_csv, manifest


def _by_ref(rows: list[dict[str, str]]) -> dict[str, dict[str, str]]:
    return {row["osm_ref"]: row for row in rows}


def test_extract_subtype_first_rule_wins(tmp_path: Path) -> None:
    # Node 1 has shop=supermarket and amenity=pharmacy: the supermarket rule comes first.
    rows, _, _ = _run(tmp_path, "basic")
    assert _by_ref(rows)["node/1"]["subtype"] == "supermarket"
    assert subtype_of({"shop": "supermarket"}) == "supermarket"  # never "shop"


def test_extract_childcare_not_emitted(tmp_path: Path) -> None:
    rows, _, _ = _run(tmp_path, "basic")
    refs = set(_by_ref(rows))
    assert "node/2" not in refs  # amenity=childcare
    assert "node/3" not in refs  # amenity=kindergarten
    assert "node/7" not in refs  # shop=clothes is not an everyday shop


def test_extract_place_of_worship_keeps_no_religion(tmp_path: Path) -> None:
    rows, out_csv, _ = _run(tmp_path, "basic")
    worship = _by_ref(rows)["node/4"]
    assert worship["subtype"] == "place-of-worship"
    assert worship["name"] == "St Mary"
    text = gzip.decompress(out_csv.read_bytes()).decode("utf-8").lower()
    assert "christian" not in text
    assert "anglican" not in text
    assert "religion" not in text
    assert "denomination" not in text


def test_extract_display_name_brand_then_label(tmp_path: Path) -> None:
    rows, _, _ = _run(tmp_path, "basic")
    by_ref = _by_ref(rows)
    assert (by_ref["node/5"]["name"], by_ref["node/5"]["name_source"]) == ("Co-op", "brand")
    assert (by_ref["node/8"]["name"], by_ref["node/8"]["name_source"]) == (
        "Smith Practice",
        "operator",
    )
    assert display_name({"official_name": "Town Hospital"}, "hospital") == (
        "Town Hospital",
        "official_name",
    )
    assert display_name({}, "park") == ("Park (no name recorded)", "label")
    # The unnamed park in areas.osm (way 104) is shown with the label, never refused.
    area_rows, _, _ = _run(tmp_path, "areas")
    unnamed = _by_ref(area_rows)["way/104"]
    assert (unnamed["name"], unnamed["name_source"]) == ("Park (no name recorded)", "label")


def test_extract_node_inside_same_subtype_area_dropped(tmp_path: Path) -> None:
    rows, _, _ = _run(tmp_path, "areas")
    by_ref = _by_ref(rows)
    # Node 30 (-0.975, 52.005) lies inside pharmacy way 101 (lon -0.98..-0.97, lat 52.00..52.01).
    assert "node/30" not in by_ref
    assert "way/101" in by_ref
    # Node 31 (lon -0.95) is outside it; node 32 is inside a park, a different subtype.
    assert "node/31" in by_ref
    assert "node/32" in by_ref
    # The pharmacy building's point is its centroid: lon (-0.98 + -0.97)/2, lat (52.00 + 52.01)/2.
    assert by_ref["way/101"]["lon"] == "-0.9750000"
    assert by_ref["way/101"]["lat"] == "52.0050000"


def test_extract_park_relation_member_way_not_duplicated(tmp_path: Path) -> None:
    rows, _, _ = _run(tmp_path, "areas")
    refs = set(_by_ref(rows))
    # Way 102 is the outer member of park relation 300 and also tagged leisure=park itself.
    assert "relation/300" in refs
    assert "way/102" not in refs
    parks = sorted(r["osm_ref"] for r in rows if r["subtype"] == "park")
    assert parks == ["relation/300", "way/100", "way/104"]


def test_extract_park_outline_kept_with_hole(tmp_path: Path) -> None:
    rows, _, _ = _run(tmp_path, "areas")
    by_ref = _by_ref(rows)
    wkt = by_ref["relation/300"]["outline_wkt"]
    # One polygon with two rings (outer, then hole): exactly one "), (" separator between rings.
    assert wkt.startswith("MULTIPOLYGON(((")
    assert wkt.count("), (") == 1
    assert "-0.8700000 52.0400000" in wkt  # a hole corner (way 103)
    assert "-0.9000000 52.0000000" in wkt  # an outer corner (way 102)
    # The outer ring's centroid (-0.85, 52.05) is inside the hole, so the point falls back to a
    # vertex of the outer ring: one of its four corners.
    corners = {(-0.9, 52.0), (-0.8, 52.0), (-0.8, 52.1), (-0.9, 52.1)}
    point = (float(by_ref["relation/300"]["lon"]), float(by_ref["relation/300"]["lat"]))
    assert point in corners
    # A park that is a plain way has a one-ring outline; a non-park area has none.
    assert by_ref["way/100"]["outline_wkt"].count("(") == 3
    assert by_ref["way/101"]["outline_wkt"] == ""


def test_extract_manifest_counts_and_hash(tmp_path: Path) -> None:
    rows, out_csv, manifest = _run(tmp_path, "basic")
    # basic.osm keeps: node 1 supermarket, node 5 shop (brand), node 6 pharmacy,
    # node 4 place-of-worship, node 8 gp-surgery (operator). Nodes 2, 3, 7 are not kept.
    expected_rows = dict.fromkeys(extract_module.SUBTYPES, 0)
    expected_rows.update({"supermarket": 1, "shop": 1, "pharmacy": 1, "place-of-worship": 1})
    expected_rows["gp-surgery"] = 1
    expected_unnamed = dict.fromkeys(extract_module.SUBTYPES, 0)  # nobody is label-only here
    expected_other_tag = dict.fromkeys(extract_module.SUBTYPES, 0)
    expected_other_tag.update({"shop": 1, "gp-surgery": 1})  # brand, operator
    assert manifest.rows_by_subtype == expected_rows
    assert manifest.unnamed_by_subtype == expected_unnamed
    assert manifest.named_from_other_tag_by_subtype == expected_other_tag
    assert manifest.max_outline_chars == 0  # no parks in basic.osm
    assert manifest.osm_date == DATE
    assert len(rows) == 5
    assert {r["osm_date"] for r in rows} == {DATE}
    assert manifest.csv_sha256 == hashlib.sha256(out_csv.read_bytes()).hexdigest()
    written = json.loads((tmp_path / "manifest.json").read_text(encoding="utf-8"))
    assert written["csv_sha256"] == manifest.csv_sha256
    assert set(written) == {
        "osm_date",
        "extract_url",
        "extract_md5",
        "csv_sha256",
        "rows_by_subtype",
        "unnamed_by_subtype",
        "named_from_other_tag_by_subtype",
        "max_outline_chars",
        "extract_name",
    }


def test_extract_columns_and_seven_decimals(tmp_path: Path) -> None:
    rows, out_csv, _ = _run(tmp_path, "basic")
    with gzip.open(out_csv, "rt", encoding="utf-8", newline="") as handle:
        header = next(csv.reader(handle))
    assert header == [
        "osm_ref",
        "subtype",
        "name",
        "name_source",
        "lon",
        "lat",
        "outline_wkt",
        "osm_date",
    ]
    assert all(re.fullmatch(r"-?\d+\.\d{7}", r["lon"]) for r in rows)
    assert _by_ref(rows)["node/1"]["lon"] == "-1.0000000"
    assert _by_ref(rows)["node/1"]["lat"] == "52.0000000"


def test_extract_without_header_date_refused(tmp_path: Path) -> None:
    pbf = _pbf(tmp_path, "basic", stamp=None)
    with pytest.raises(MissingExtractDateError):
        extract(pbf, tmp_path / "osm-places.csv.gz", tmp_path / "manifest.json")


def test_extract_park_in_site_relation_kept(tmp_path: Path) -> None:
    # Way 100 is a leisure=park member of a type=site relation, which osmium builds no area from,
    # so the way is the only record of the park: exactly one park row.
    rows, _, manifest = _run(tmp_path, "site")
    parks = [r["osm_ref"] for r in rows if r["subtype"] == "park"]
    assert parks == ["way/100"]
    assert manifest.rows_by_subtype["park"] == 1


def test_extract_supermarket_node_inside_supermarket_area_dropped(tmp_path: Path) -> None:
    # Node 30 (-0.975, 52.005) is inside supermarket way 101 (lon -0.98..-0.97, lat 52.00..52.01).
    rows, _, _ = _run(tmp_path, "site")
    refs = {r["osm_ref"] for r in rows if r["subtype"] == "supermarket"}
    assert refs == {"way/101"}


class _Resp(io.BytesIO):
    """A fake HTTP response: bytes plus the final address after redirects."""

    def __init__(self, data: bytes, final_url: str = "https://example.invalid/x.osm.pbf") -> None:
        super().__init__(data)
        self.final_url = final_url

    def geturl(self) -> str:
        return self.final_url


PAYLOAD = b"not really a pbf"
# MD5 of the 16 bytes above, from `printf 'not really a pbf' | md5sum`.
PAYLOAD_MD5 = "15d539ad24a7e0d6ae8025ac40e1b583"
WRONG_MD5 = "0" * 32


def _opener(md5_lines: list[str], *, file_url: str = "https://example.invalid/dated.osm.pbf"):  # type: ignore[no-untyped-def]
    """An opener that serves one .md5 line per call, then the payload."""
    lines = iter(md5_lines)

    def opener(url: str) -> _Resp:
        if url.endswith(".md5"):
            return _Resp(next(lines).encode())
        return _Resp(PAYLOAD, file_url)

    return opener


def test_extract_md5_mismatch_refused(tmp_path: Path) -> None:
    dest = tmp_path / "x.osm.pbf"
    opener = _opener([f"{WRONG_MD5}  a.osm.pbf\n", f"{WRONG_MD5}  a.osm.pbf\n"])
    with pytest.raises(ChecksumMismatchError):
        download_verified("https://example.invalid/x.osm.pbf", dest, opener)
    assert not dest.exists()


def test_extract_md5_match_accepted_and_names_dated_edition(tmp_path: Path) -> None:
    dest = tmp_path / "x.osm.pbf"
    opener = _opener([f"{PAYLOAD_MD5}  england-261214.osm.pbf\n"])
    result = download_verified("https://example.invalid/x.osm.pbf", dest, opener)
    assert result == Download(
        md5=PAYLOAD_MD5,
        url="https://example.invalid/dated.osm.pbf",
        name="england-261214.osm.pbf",
    )
    assert dest.read_bytes() == PAYLOAD


def test_extract_md5_new_edition_between_requests_retried_once(tmp_path: Path) -> None:
    # The first .md5 belongs to the previous edition; the second matches the file served.
    dest = tmp_path / "x.osm.pbf"
    opener = _opener([f"{WRONG_MD5}  old.osm.pbf\n", f"{PAYLOAD_MD5}  new.osm.pbf\n"])
    assert (
        download_verified("https://example.invalid/x.osm.pbf", dest, opener).name == "new.osm.pbf"
    )


def test_extract_download_redirect_to_http_refused(tmp_path: Path) -> None:
    opener = _opener([f"{PAYLOAD_MD5}  a\n"], file_url="http://example.invalid/x.osm.pbf")
    with pytest.raises(ValueError, match="left https"):
        download_verified("https://example.invalid/x.osm.pbf", tmp_path / "x.osm.pbf", opener)


def test_extract_download_over_size_limit_refused(tmp_path: Path) -> None:
    dest = tmp_path / "x.osm.pbf"
    opener = _opener([f"{PAYLOAD_MD5}  a\n"])
    with pytest.raises(DownloadTooLargeError):
        download_verified("https://example.invalid/x.osm.pbf", dest, opener, max_bytes=10)
    assert not dest.exists()  # 16 bytes served, limit 10


def test_extract_broken_park_relation_keeps_member_way(tmp_path: Path) -> None:
    # Relation 900's second outer way (902) is not closed, so osmium builds no area for it.
    # Victoria Park (way 901) must still be a park row; the relation itself makes none.
    rows, _, manifest = _run(tmp_path, "broken")
    assert [r["osm_ref"] for r in rows if r["subtype"] == "park"] == ["way/901"]
    assert manifest.rows_by_subtype["park"] == 1


def test_extract_node_in_hole_kept_and_node_in_far_cell_dropped(tmp_path: Path) -> None:
    # Hole lon -0.87..-0.83, lat 52.04..52.06: node 60 (-0.85, 52.05) is in it, so it is kept.
    # Node 61 (-0.81, 52.09) is in the ring body, about 7 grid cells (0.01 degree) east and 5 north
    # of the lower-left corner: dropped, which needs the polygon indexed in every cell it covers.
    rows, _, _ = _run(tmp_path, "hole")
    pharmacies = sorted(r["osm_ref"] for r in rows if r["subtype"] == "pharmacy")
    assert pharmacies == ["node/60", "relation/300"]


def test_extract_park_outline_length_in_manifest(tmp_path: Path) -> None:
    rows, _, manifest = _run(tmp_path, "areas")
    assert manifest.max_outline_chars == max(len(r["outline_wkt"]) for r in rows)
    assert manifest.max_outline_chars > 0
    assert manifest.unnamed_by_subtype["park"] == 1  # way 104, label only


def test_main_runs_end_to_end_on_a_small_file(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    source = _pbf(tmp_path, "basic")

    def fake_download(url: str, dest: Path) -> Download:
        shutil.copyfile(source, dest)
        return Download(md5="abc", url="https://example.invalid/england-261214.osm.pbf", name="n")

    monkeypatch.setattr(extract_module, "download_verified", fake_download)
    out_dir = tmp_path / "out"
    work_dir = tmp_path / "work"
    monkeypatch.setattr(
        sys, "argv", ["extract", "--work-dir", str(work_dir), "--out-dir", str(out_dir)]
    )
    extract_module.main()
    written = json.loads((out_dir / "manifest.json").read_text(encoding="utf-8"))
    assert written["extract_url"] == "https://example.invalid/england-261214.osm.pbf"
    assert written["extract_md5"] == "abc"
    assert written["osm_date"] == DATE
    assert sum(written["rows_by_subtype"].values()) == 5
    assert (out_dir / "osm-places.csv.gz").exists()


def test_extract_redirect_handler_refuses_http_hop() -> None:
    # https -> http -> https: the middle hop is refused before it is requested, so the later
    # return to https cannot make the chain acceptable.
    handler = download_module._HttpsOnlyRedirects()
    request = urllib.request.Request("https://example.invalid/latest.osm.pbf")
    with pytest.raises(ValueError, match="left https"):
        handler.redirect_request(
            request,
            io.BytesIO(),
            302,
            "Found",
            http.client.HTTPMessage(),
            "http://mirror.invalid/x",
        )
    followed = handler.redirect_request(
        request, io.BytesIO(), 302, "Found", http.client.HTTPMessage(), "https://mirror.invalid/x"
    )
    assert followed is not None
    assert followed.full_url == "https://mirror.invalid/x"


def test_extract_download_opener_uses_https_only_redirects(tmp_path: Path) -> None:
    # Both the .md5 and the file go through _open_https, which uses the handler above.
    handlers = [type(h) for h in download_module._OPENER.handlers]  # type: ignore[attr-defined]
    assert download_module._HttpsOnlyRedirects in handlers
    assert urllib.request.HTTPRedirectHandler not in handlers
    with pytest.raises(ValueError, match="Only https"):
        download_module._open_https("http://example.invalid/x.md5")
