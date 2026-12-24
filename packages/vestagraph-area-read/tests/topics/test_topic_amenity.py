"""The OpenStreetMap places on real data (batch 7, 7C; issue #133): the nearest places of each
amenity subtype to a postcode's point, with parks measured to their nearest edge (DA-51).

Run against the pipeline's PostGIS test database, with synthetic rows loaded through the
pipeline's own run and switch, in the 7L loader's columns (`openstreetmap_england.COLUMNS`).
NB1 4XY is at (400000, 300000). Every distance below is worked by hand: Pythagoras on the grid
differences for a point, and for a park the distance to the nearest point of its outline (for an
axis-aligned rectangle, the nearest edge or corner), rounded to the nearest metre, halves away
from zero, so a wrong calculation cannot confirm itself. The search limit is 5,000 m
(`PLACE_SEARCH_LIMITS["amenity"]`) and the limit itself counts (FE-40); at most 10 places per
subtype (FE-19).
"""

from __future__ import annotations

from contextlib import nullcontext
from datetime import timedelta
from pathlib import Path
from typing import Any

import pytest
from area_read_topics_support import (
    NO_FORCES,
    NOW,
    REGISTER,
    WORDING,
    Conn,
    assert_valid_record,
    check_topic,
    live_states,
    load_osm,
    osm_row,
    park_row,
    place,
)
from vestagraph_area.grid import GridPoint
from vestagraph_area.records import InvalidAreaDataError, read_registry
from vestagraph_area_read.database_store import DatabaseAreaStore
from vestagraph_area_read.reference import load_reference
from vestagraph_area_read.store import Found
from vestagraph_area_read.topics import amenity
from vestagraph_pipeline.sources import openstreetmap_england

FIXTURES = Path(__file__).resolve().parents[3] / "fixtures"
REGISTRY = read_registry(FIXTURES / "data" / "pilot-topics.json")
OSM = "openstreetmap-england"


def _by_subtype(records: list[dict[str, Any]]) -> dict[str, list[dict[str, Any]]]:
    found: dict[str, list[dict[str, Any]]] = {}
    for record in records:
        found.setdefault(record["subtype"], []).append(record)
    return found


def _places(records: list[dict[str, Any]]) -> list[tuple[str, int]]:
    return [(r["sourceRecordId"], r["value"]["distanceMetres"]) for r in records]


def test_amenity_nearest_per_subtype_kept(loaded: Conn, tmp_path: Path) -> None:
    """Twelve shops at 100, 200, ... 1,200 m east (each straight east: d = the easting
    difference): the nearest 10 are kept (100 to 1,000 m), the 11th and 12th left out (FE-19).
    One supermarket 300 east and 400 north: d^2 = 90,000 + 160,000 = 250,000, d = 500 m. One
    pharmacy 250 south: 250 m. Each subtype is its own category with its own 10, so the shops do
    not crowd out the supermarket; the other seven subtypes read none recorded in this source.
    Records follow pilot-topics.json's subtype order and are numbered from 1 across the topic."""
    shops = [osm_row(f"node/{100 + i}", "shop", 100 * i, 0) for i in range(1, 13)]
    load_osm(
        loaded,
        tmp_path,
        [
            *shops,
            osm_row("way/7", "supermarket", 300, 400),
            osm_row("node/55", "pharmacy", 0, -250),
        ],
    )
    records, _ = check_topic(loaded, amenity, place())
    by_subtype = _by_subtype(records)
    assert list(by_subtype) == list(amenity.SUBTYPES)
    assert _places(by_subtype["supermarket"]) == [("way/7", 500)]
    assert _places(by_subtype["shop"]) == [(f"node/{100 + i}", 100 * i) for i in range(1, 11)]
    assert _places(by_subtype["pharmacy"]) == [("node/55", 250)]
    for subtype in ("park", "gp-surgery", "hospital", "clinic", "dentist", "police-station"):
        assert [r["status"] for r in by_subtype[subtype]] == ["no-record-in-source"]
    assert [r["status"] for r in by_subtype["place-of-worship"]] == ["no-record-in-source"]
    assert [r["id"] for r in records[:3]] == [
        "NB1-4XY-AREA-AMENITY-1",
        "NB1-4XY-AREA-AMENITY-2",
        "NB1-4XY-AREA-AMENITY-3",
    ]
    first = records[0]
    assert first["subtype"] == "supermarket"
    assert first["status"] == "recorded"
    assert first["label"] == "Place way/7"
    assert first["value"] == {
        "name": "Place way/7",
        "distanceMetres": 500,
        "distanceMethod": WORDING["amenity"]["distanceMethod"],
        "measuredTo": "postcode-centre",
    }
    assert first["doesNotEstablish"] == WORDING["amenity"]["doesNotEstablish"]
    assert first["level"] == {"kind": "from-postcode-centre"}
    assert first["sourceId"] == OSM
    assert first["source"] == {
        "origin": "official-dataset",
        "label": REGISTER[OSM].name,
        "date": "2026-12-14",
        "synthetic": False,
        "citationUrl": REGISTER[OSM].source_url,
        "attribution": REGISTER[OSM].attribution,
    }


def test_amenity_park_far_centre_near_edge_selected(loaded: Conn, tmp_path: Path) -> None:
    """Park way/1 spans 4,990 to 20,000 m east and -5,000 to 5,000 m north. Its stored point
    (the middle, 12,495 m east) is far outside the 5,000 m square, but its box meets the square,
    so SQL selects it, and its west edge passes (4,990, 0): d = 4,990 m, inside the limit.
    Park way/2 spans 3,600 to 4,000 both ways: its box meets the square too, but its nearest
    point is the corner (3,600, 3,600), d^2 = 12,960,000 x 2 = 25,920,000 > 25,000,000: selected,
    measured, left out (the box only selects). Park way/3 spans 5,001 to 6,000 east: its box
    misses the square (and its edge is 5,001 m away), so it is not a candidate at all."""
    load_osm(
        loaded,
        tmp_path,
        [
            park_row("way/1", 4990, -5000, 20000, 5000),
            park_row("way/2", 3600, 3600, 4000, 4000),
            park_row("way/3", 5001, -100, 6000, 100),
        ],
    )
    fetched = {row[0] for row in amenity.fetch(loaded, place(), NO_FORCES)}
    assert fetched == {"way/1", "way/2"}
    records, _ = check_topic(loaded, amenity, place())
    assert _places(_by_subtype(records)["park"]) == [("way/1", 4990)]


def test_amenity_park_inside_distance_zero(loaded: Conn, tmp_path: Path) -> None:
    """The postcode's point (0, 0) is inside park way/10 (-50 to 50 both ways): 0 m, shown and
    counted inside the limit. Park way/11 spans -500 to 500 with a hole (a lake) from -100 to
    100: the point is in the hole, so it is outside that park, and its nearest edge is the
    hole's: 100 m. Park way/12 spans -20 to 20 east and 0 to 40 north, so the point lies on its
    south edge: 0 m.
    Equal metres by reference: way/10, then way/12."""
    load_osm(
        loaded,
        tmp_path,
        [
            park_row("way/11", -500, -500, 500, 500, holes=[(-100, -100, 100, 100)]),
            park_row("way/12", -20, 0, 20, 40),
            park_row("way/10", -50, -50, 50, 50),
        ],
    )
    records, _ = check_topic(loaded, amenity, place())
    parks = _by_subtype(records)["park"]
    assert _places(parks) == [("way/10", 0), ("way/12", 0), ("way/11", 100)]
    assert {r["status"] for r in parks} == {"recorded"}
    edge = WORDING["amenity"]["edgeDistanceMethod"]
    assert {r["value"]["distanceMethod"] for r in parks} == {edge}
    # 7D: the structural field the page reads, whatever the method's words say.
    assert {r["value"]["measuredTo"] for r in parks} == {"nearest-edge"}


def test_amenity_park_without_outline_measured_as_point(loaded: Conn, tmp_path: Path) -> None:
    """A park the job has as a single point (a `leisure=park` node: no outline, its box its
    point) is measured to that point in a straight line, never refused (pre-push review P1-1).
    Park node/5 at 300 east and 400 north: d^2 = 90,000 + 160,000 = 250,000, d = 500 m, with the
    straight-line method. Park way/6 spans 100 to 300 east and -100 to 100 north: its nearest
    point is (100, 0) on its west edge, d = 100 m, with the edge method. Nearest first: way/6,
    node/5."""
    load_osm(
        loaded,
        tmp_path,
        [osm_row("node/5", "park", 300, 400), park_row("way/6", 100, -100, 300, 100)],
    )
    records, _ = check_topic(loaded, amenity, place())
    parks = _by_subtype(records)["park"]
    assert _places(parks) == [("way/6", 100), ("node/5", 500)]
    words = WORDING["amenity"]
    assert [r["value"]["distanceMethod"] for r in parks] == [
        words["edgeDistanceMethod"],
        words["distanceMethod"],
    ]
    # 7D: the outline is measured to its nearest edge; the point park in a straight line.
    assert [r["value"]["measuredTo"] for r in parks] == ["nearest-edge", "postcode-centre"]


def test_amenity_none_within_limit_no_record_in_source(loaded: Conn, tmp_path: Path) -> None:
    """One shop 6,000 m east, one 3,000 east and 4,001 north (d^2 = 9,000,000 + 16,008,001 =
    25,008,001 > 25,000,000, just beyond): neither is within the limit, so the shop category
    reads "No shop found in this source" (the wording's `subtypeLabel` with the registry's
    name for `shop`, "shop", 7D; the page adds the search distance, TOPIC-09), never "none
    nearby" and never a zero. A shop exactly at 3,000 east and 4,000 north (d^2 = 25,000,000)
    would count: see the next subtype, the supermarket."""
    load_osm(
        loaded,
        tmp_path,
        [
            osm_row("node/1", "shop", 6000, 0),
            osm_row("node/2", "shop", 3000, 4001),
            osm_row("node/3", "supermarket", 3000, 4000),
        ],
    )
    records, _ = check_topic(loaded, amenity, place())
    by_subtype = _by_subtype(records)
    (shop,) = by_subtype["shop"]
    gap = WORDING["amenity"]["gapLabels"]["no-record-in-source"]
    assert shop["status"] == "no-record-in-source"
    assert shop["label"] == "No shop found in this source"
    assert shop["doesNotEstablish"] == gap["doesNotEstablish"]
    assert "value" not in shop
    assert _places(by_subtype["supermarket"]) == [("node/3", 5000)]


def _store(conn: Conn, **options: Any) -> Found:
    options.setdefault("states", lambda: live_states(conn))
    options.setdefault("now", lambda: NOW)
    store = DatabaseAreaStore(
        lambda: nullcontext(conn), reference=load_reference(FIXTURES), **options
    )
    answer = store.check("NB1 4XY")
    assert isinstance(answer, Found)
    for record in answer.records:
        assert_valid_record(record)
    return answer


def _amenity(answer: Found) -> list[dict[str, Any]]:
    return [r for r in answer.records if r["topic"] == "amenity"]


def test_amenity_source_not_live_hides_categories(loaded: Conn, tmp_path: Path) -> None:
    """Not loaded: every amenity subtype is source-failed (not known right now; the page hides
    the categories and the places-held count, DA-48), never none or 0, and the source is
    unavailable. Loaded but not listed in the state file (not confirmed live): the same."""
    answer = _store(loaded)
    records = _amenity(answer)
    assert [r["subtype"] for r in records] == list(amenity.SUBTYPES)
    assert {r["status"] for r in records} == {"source-failed"}
    assert all("value" not in r for r in records)
    (source,) = [s for s in answer.sources if s["sourceId"] == OSM]
    assert source["provenance"] == "unavailable"

    load_osm(loaded, tmp_path, [osm_row("node/1", "shop", 120, 0)])
    unlisted = _store(loaded, states=lambda: live_states(loaded, openstreetmap_england=None))
    assert {r["status"] for r in _amenity(unlisted)} == {"source-failed"}


def test_amenity_late_source_shows_stale_and_counts(loaded: Conn, tmp_path: Path) -> None:
    """DA-54. The register's allowed age is P120D. Last confirmed 121 days before the check, the
    source is late: as for stops and schools, the shop keeps its row and its 120 m distance with
    the status `stale`, and it counts as a place held (DA-48: the recorded or stale records)."""
    load_osm(loaded, tmp_path, [osm_row("node/1", "shop", 120, 0)])
    late = NOW - timedelta(days=121)
    answer = _store(
        loaded, states=lambda: live_states(loaded, openstreetmap_england__confirmed=late)
    )
    shops = [r for r in _amenity(answer) if r.get("value", {}).get("distanceMetres") == 120]
    assert [r["status"] for r in shops] == ["stale"]
    assert shops[0]["staleNote"].startswith("This list may be out of date. ")
    assert shops[0]["staleNote"].endswith(".")
    assert answer.result["heldPlaces"]["count"] == 1


def test_amenity_late_source_no_place_in_range_reads_found_with_stale_line(
    loaded: Conn, tmp_path: Path
) -> None:
    """DA-54: a late source with a shop 6,000 m away (past the search limit) still reads "No
    <subtype> found in this source" for each subtype, with the stale line, and is answered, not
    not-known."""
    load_osm(loaded, tmp_path, [osm_row("node/1", "shop", 6000, 0)])
    late = NOW - timedelta(days=121)
    answer = _store(
        loaded, states=lambda: live_states(loaded, openstreetmap_england__confirmed=late)
    )
    gaps = _amenity(answer)
    assert {r["status"] for r in gaps} == {"no-record-in-source"}
    assert all(r["label"].startswith("No ") for r in gaps)
    assert all(r["staleNote"].startswith("This list may be out of date.") for r in gaps)


def test_amenity_ties_stable_by_osm_ref(loaded: Conn, tmp_path: Path) -> None:
    """Three shops each 120 m away (120 east; 120 north; 120 west). Equal metres are ordered by
    the OpenStreetMap reference in plain text order: "node/10" < "node/9" < "way/2" (character
    by character: "1" < "9", and "n" < "w"), whatever order the rows were loaded in."""
    load_osm(
        loaded,
        tmp_path,
        [
            osm_row("way/2", "shop", 120, 0),
            osm_row("node/9", "shop", 0, 120),
            osm_row("node/10", "shop", -120, 0),
        ],
    )
    records, _ = check_topic(loaded, amenity, place())
    assert _places(_by_subtype(records)["shop"]) == [
        ("node/10", 120),
        ("node/9", 120),
        ("way/2", 120),
    ]


def test_amenity_unnamed_place_listed_with_label(loaded: Conn, tmp_path: Path) -> None:
    """A park the mappers left unnamed carries the job's plain label (DA-51, name source
    `label`), and a shop named only by its brand carries the brand: both are listed, never
    refused for lacking an OpenStreetMap `name`."""
    load_osm(
        loaded,
        tmp_path,
        [
            park_row(
                "way/5", 100, -100, 300, 100, name="Park (no name recorded)", name_source="label"
            ),
            osm_row("node/6", "shop", 0, 200, name="Co-op", name_source="brand"),
        ],
    )
    records, _ = check_topic(loaded, amenity, place())
    by_subtype = _by_subtype(records)
    (park,) = by_subtype["park"]
    assert (park["label"], park["value"]["name"]) == ("Park (no name recorded)",) * 2
    assert park["value"]["distanceMetres"] == 100  # the west edge, 100 m east
    (shop,) = by_subtype["shop"]
    assert (shop["label"], shop["value"]["name"]) == ("Co-op", "Co-op")


def test_amenity_no_childcare_row_on_real_postcode(loaded: Conn, tmp_path: Path) -> None:
    """DA-51 (founder, 15 Dec 2026: "Leave it out"): a real postcode has no childcare row at all.
    The subtypes shown are the registry's counted amenity subtypes in their order, less
    childcare. The recorded places count as held (D1): the shop at 120 m and the park at 0 m."""
    counted = [t for t in REGISTRY.topics if t.counted and "amenity" in t.record_topics]
    registry_order = [s for t in counted for s in t.record_subtypes if s != "childcare"]
    assert list(amenity.SUBTYPES) == registry_order

    load_osm(
        loaded,
        tmp_path,
        [osm_row("node/1", "shop", 120, 0), park_row("way/1", -50, -50, 50, 50)],
    )
    answer = _store(loaded)
    records = _amenity(answer)
    assert "childcare" not in {r["subtype"] for r in records}
    assert [r["subtype"] for r in records] == list(amenity.SUBTYPES)
    held = {bar["recordId"] for bar in answer.result["heldPlaces"]["bars"]}
    recorded = {r["id"] for r in records if r["status"] == "recorded"}
    assert recorded == {"NB1-4XY-AREA-AMENITY-2", "NB1-4XY-AREA-AMENITY-3"}
    assert recorded <= held


def test_amenity_place_of_worship_has_no_religion_field(loaded: Conn, tmp_path: Path) -> None:
    """A place of worship carries its name, distance and method only: no religion or
    denomination (DA-51, PD-13), and the wording's own line for places of worship."""
    load_osm(loaded, tmp_path, [osm_row("node/8", "place-of-worship", 0, 300)])
    records, _ = check_topic(loaded, amenity, place())
    (worship,) = _by_subtype(records)["place-of-worship"]
    assert set(worship["value"]) == {"name", "distanceMetres", "distanceMethod", "measuredTo"}
    assert worship["value"]["measuredTo"] == "postcode-centre"
    assert worship["value"]["distanceMetres"] == 300
    by_subtype = WORDING["amenity"]["doesNotEstablishBySubtype"]
    assert worship["doesNotEstablish"] == by_subtype["place-of-worship"]
    assert "religion" not in amenity._PLACES
    assert "denomination" not in amenity._PLACES


def test_amenity_bad_outline_fails_park_only(loaded: Conn, tmp_path: Path) -> None:
    """A park whose outline text is not a MULTIPOLYGON of whole metres is broken data: the park
    category is source-failed (rule 7), and the other subtypes still show."""
    bad = list(park_row("way/9", -50, -50, 50, 50))
    bad[openstreetmap_england.COLUMNS.index("outline_bng_wkt")] = (
        "POLYGON((399950 299950,400050 299950,400050 300050,399950 299950))"
    )
    load_osm(loaded, tmp_path, [tuple(bad), osm_row("node/1", "shop", 120, 0)])
    records, _ = check_topic(loaded, amenity, place())
    by_subtype = _by_subtype(records)
    assert [r["status"] for r in by_subtype["park"]] == ["source-failed"]
    assert _places(by_subtype["shop"]) == [("node/1", 120)]


# The outline reader: the loader's own MULTIPOLYGON text, nothing else.


def test_outline_of_parts_and_holes_read() -> None:
    """Two polygons: the first with one hole. Each first ring is the outer edge."""
    text = "MULTIPOLYGON(((0 0,10 0,10 10,0 10,0 0),(2 2,4 2,4 4,2 2)),((20 20,30 20,30 30,20 20)))"
    outline = amenity.outline_of(text)
    (first, holes), (second, no_holes) = outline.parts
    assert first[1] == GridPoint(10, 0)
    assert [h[1] for h in holes] == [GridPoint(4, 2)]
    assert second[0] == GridPoint(20, 20)
    assert no_holes == ()


def test_outline_of_spaces_allowed() -> None:
    outline = amenity.outline_of("MULTIPOLYGON ( ( ( 0 0 , 1 0 , 1 1 , 0 0 ) ) )")
    assert len(outline.parts) == 1


@pytest.mark.parametrize(
    "text",
    [
        None,
        "",
        "MULTIPOLYGON EMPTY",
        "POLYGON((0 0,1 0,1 1,0 0))",
        "MULTIPOLYGON(((0 0,1.5 0,1 1,0 0)))",
        "MULTIPOLYGON(((0 0,-1 0,1 1,0 0)))",
        "MULTIPOLYGON(((0 0,1 0,1 1,0 0))",
        "MULTIPOLYGON(((0 0,1 0,1 1)))",
        "MULTIPOLYGON(((0 0 5,1 0 5,1 1 5,0 0 5)))",
        "MULTIPOLYGON(((0 0,\u0661 0,1 1,0 0)))",  # an Arabic-Indic one: not an ASCII digit
    ],
)
def test_outline_of_other_text_refused(text: object) -> None:
    """Another geometry, a decimal, a negative number, a missing bracket, an unclosed ring
    (Outline refuses it), a third coordinate or a digit that is not ASCII 0 to 9: refused, never
    guessed."""
    with pytest.raises(InvalidAreaDataError):
        amenity.outline_of(text)


@pytest.mark.parametrize(
    ("subtype", "label"),
    [
        # The registry's subtypeNames (pilot-topics.json), put in the wording's template as written.
        ("park", "No park found in this source"),
        ("gp-surgery", "No GP surgery found in this source"),
        ("police-station", "No police station found in this source"),
        ("place-of-worship", "No place of worship found in this source"),
    ],
)
def test_amenity_none_within_limit_label_names_subtype(
    loaded: Conn, tmp_path: Path, subtype: str, label: str
) -> None:
    """Only a supermarket 100 m east is loaded, so every other subtype has no place inside the
    limit and reads its own name in the gap label (7D)."""
    load_osm(loaded, tmp_path, [osm_row("node/1", "supermarket", 100, 0)])
    records, _ = check_topic(loaded, amenity, place())
    (gap,) = _by_subtype(records)[subtype]
    assert gap["status"] == "no-record-in-source"
    assert gap["label"] == label
