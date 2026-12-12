"""R9: for the three sample postcodes the database path gives the same answer as the sample path.

The database path is seeded from the sample's own records (`seed_from_sample.py`), every source
live and fresh, so the comparison is about data, not freshness. The topics compared are the seven
with a topic module (the batch 2 sources): crime, council tax, affordability, council rent,
deprivation, flood risk and transport connectivity. Every other topic reads `source-failed` on the
database path until batch 4 gives it a module, so it cannot match, and so the answer's figures
that come from those topics (`glance`, `distances`, `busesPerHour`, `priorities`, `nearbyPlaces`,
`searchDistances`) are not compared either.

What is left out of the field-by-field comparison, and why the brief allows it:
- `source`, `coverage`, `doesNotEstablish`, `distanceMethod`: the brief names them (the wording file
  and the register, not the sample's own words).
- `label` when the sample's carries "(synthetic)": the brief names these labels.
- `sourceId`, `sourceRecordId` and `value.forces`: new fields the sample does not have.
- the sources list's `confirmedOn`, `freshness` and `editionDate`: new fields (and the sample's
  dates are fixture dates). Its `provenance` is compared.
- `walkingMinutes`, `walkingMethod`: the brief names them; no module topic has one.

Every other difference is asserted below, one by one, with its reason. Nothing is a broad skip.
"""

from __future__ import annotations

from contextlib import nullcontext
from pathlib import Path
from typing import Any

from area_read_topics_support import NOW, Conn, live_states
from seed_from_sample import NB1, NB7, POSTCODES, seed_all
from vestagraph_area_read.database_store import DatabaseAreaStore
from vestagraph_area_read.reference import load_reference
from vestagraph_area_read.sample_store import SampleAreaStore
from vestagraph_area_read.store import Found, NotFound
from vestagraph_area_read.topics.affordability import MEASURE as AFFORDABILITY_MEASURE
from vestagraph_area_read.topics.transport_connectivity import MEASURE as CONNECTIVITY_MEASURE

FIXTURES = Path(__file__).resolve().parents[2] / "fixtures"
MODULE_TOPICS = (
    "crime",
    "council-tax",
    "affordability",
    "council-rent",
    "deprivation-rank",
    "flood-risk-postcode",
    "transport-connectivity",
)
# The result's topic keys the module topics decide (the others are decided by topics with no
# module on the database path).
MODULE_RESULT_KEYS = (
    "flood",
    "crime",
    "council-tax-by-band",
    "housing-affordability",
    "deprivation",
    "transport-connectivity",
)
# The sample's source id for each module source, and the database path's.
SOURCE_IDS = {
    "police-uk": "police-uk-crime",
    "mhclg-council-tax": "mhclg-council-tax",
    "ons-affordability": "ons-affordability",
    "ons-private-rents": "ons-private-rents",
    "indices-of-deprivation": "indices-of-deprivation-2025",
    "dft-transport-connectivity": "dft-connectivity",
    "environment-agency": "ea-flood-risk-postcode",
}
LEFT_OUT = {
    "source",
    "coverage",
    "doesNotEstablish",
    "distanceMethod",
    "sourceId",
    "sourceRecordId",
}
ABSENT = "<absent>"


def _differences(db: Any, sample: Any, path: str = "") -> dict[str, tuple[Any, Any]]:
    """Every leaf where the two differ, by path; a list is one leaf (compared whole)."""
    if isinstance(db, dict) and isinstance(sample, dict):
        found: dict[str, tuple[Any, Any]] = {}
        for key in sorted(db.keys() | sample.keys()):
            if not path and key in LEFT_OUT:
                continue
            if path == "value" and key == "forces":
                continue
            where = f"{path}.{key}" if path else key
            found |= _differences(db.get(key, ABSENT), sample.get(key, ABSENT), where)
        return found
    return {} if db == sample else {path: (db, sample)}


def _record_diffs(db: dict[str, Any], sample: dict[str, Any]) -> dict[str, tuple[Any, Any]]:
    found = _differences(db, sample)
    if "(synthetic)" in sample["label"]:
        found.pop("label", None)
    return found


def _by_topic(records: list[dict[str, Any]], month: str | None) -> dict[str, dict[str, Any]]:
    """The module topics' records: the crime record is the one for `month`."""
    chosen = {}
    for record in records:
        if record["topic"] not in MODULE_TOPICS:
            continue
        if record["topic"] == "crime" and record.get("value", {}).get("month", month) != month:
            continue
        chosen[record["topic"]] = record
    return chosen


def _flood_counts(record: dict[str, Any]) -> dict[tuple[str, str], int]:
    return {
        (c["category"].split(" (")[0], c["propertyType"].split(" (")[0]): c["properties"]
        for c in record["value"]["counts"]
    }


def test_parity_sample_postcodes_same_answer(conn: Conn, tmp_path: Path) -> None:
    sample_store = SampleAreaStore(FIXTURES)
    seed_all(conn, tmp_path, sample_store)
    store = DatabaseAreaStore(
        lambda: nullcontext(conn),
        reference=load_reference(FIXTURES),
        states=lambda: live_states(conn),  # every source fresh, so freshness is not compared
        now=lambda: NOW,
    )
    answers = {pc: (store.check(pc), sample_store.check(pc)) for pc in POSTCODES}

    # NB9 9ZZ: in neither store.
    assert isinstance(store.check("NB9 9ZZ"), NotFound)
    assert isinstance(sample_store.check("NB9 9ZZ"), NotFound)

    differences: dict[str, dict[str, dict[str, tuple[Any, Any]]]] = {}
    for postcode, (db, sample) in answers.items():
        assert isinstance(db, Found), postcode
        assert isinstance(sample, Found), postcode
        assert db.postcode == sample.postcode
        # Same statuses for the same records, whatever else differs.
        month = "2026-08"  # the newest month: the database path reads one month
        mine, theirs = _by_topic(db.records, month), _by_topic(sample.records, month)
        assert mine.keys() == theirs.keys() == set(MODULE_TOPICS), postcode
        differences[postcode] = {}
        for topic in MODULE_TOPICS:
            assert mine[topic]["status"] == theirs[topic]["status"], (postcode, topic)
            differences[postcode][topic] = _record_diffs(mine[topic], theirs[topic])

        # The result: what the module topics decide.
        outcomes = {t["key"]: t["outcome"] for t in db.result["topics"]}
        expected = {t["key"]: t["outcome"] for t in sample.result["topics"]}
        for key in MODULE_RESULT_KEYS:
            assert outcomes[key] == expected[key], (postcode, key)
        assert db.result["postcode"] == sample.result["postcode"]
        assert db.result["crossesBorder"] == sample.result["crossesBorder"]

        # The sources list: the module sources' provenance.
        mine_sources = {s["sourceId"]: s["provenance"] for s in db.sources}
        their_sources = {s["sourceId"]: s["provenance"] for s in sample.sources}
        for theirs_id, mine_id in SOURCE_IDS.items():
            assert mine_sources[mine_id] == their_sources[theirs_id], (postcode, mine_id)

    nb1_db, nb1_sample = answers[NB1]
    nb7_db, nb7_sample = answers[NB7]
    assert isinstance(nb1_db, Found)
    assert isinstance(nb1_sample, Found)
    assert isinstance(nb7_db, Found)
    assert isinstance(nb7_sample, Found)

    # The header: equal for NB1 4XY. NB7 1RR's sample header has a place name and no council
    # (the fixture names no council code for it); the directory gives its council's name.
    assert nb1_db.place == nb1_sample.place
    assert nb7_sample.place == {"name": "Northbridge Fells (synthetic)", "council": None}
    assert nb7_db.place == {
        "name": "Fellshire Council (synthetic)",
        "council": {"code": "E06999002", "name": "Fellshire Council (synthetic)"},
    }

    # The council rent caption: NB1 4XY's is the one expected difference. The sample has a caption
    # (a trend); the database path has no series yet, so it is a gap. NB7 1RR's is the same gap
    # on both paths.
    rent_db, rent_sample = nb1_db.result["councilRent"], nb1_sample.result["councilRent"]
    assert rent_sample["kind"] == "trend"
    assert rent_db["kind"] == "missing"
    assert rent_db["councilCode"] is None
    assert rent_db["values"]["pattern"] == "missing"
    assert rent_db["values"]["reason"] == "not-known"
    assert nb7_db.result["councilRent"] == nb7_sample.result["councilRent"]

    # NB1 4XY's records: each difference named.
    nb1 = differences[NB1]
    # The database path reads one month (the newest), so its crime record is numbered 1; the
    # sample holds two months, and August is its second record.
    assert nb1["crime"] == {"id": ("NB1-4XY-AREA-CRIME-1", "NB1-4XY-AREA-CRIME-2")}
    assert nb1["deprivation-rank"] == {}
    assert nb1["council-rent"] == {}
    # The council tax file has no tax year (it is in the publisher's page address).
    assert nb1["council-tax"] == {"value.taxYear": (ABSENT, "2026-27")}
    # The real sheet's title, not the sample's "(synthetic example)" wording.
    sample_ratio = _by_topic(nb1_sample.records, "2026-08")["affordability"]["value"]
    assert nb1["affordability"] == {
        "value.measure": (AFFORDABILITY_MEASURE, sample_ratio["measure"])
    }
    # The real file has a score and no decile, and no neighbourhood name (the area is its code).
    sample_link = _by_topic(nb1_sample.records, "2026-08")["transport-connectivity"]
    assert set(nb1["transport-connectivity"]) == {
        "value.measure",
        "value.score",
        "value.decile",
        "level.areaName",
    }
    assert nb1["transport-connectivity"]["value.measure"][0] == CONNECTIVITY_MEASURE
    assert nb1["transport-connectivity"]["value.decile"] == (ABSENT, sample_link["value"]["decile"])
    assert nb1["transport-connectivity"]["level.areaName"] == (
        "E01999021",
        sample_link["level"]["areaName"],
    )
    # Flood: the real file names its bands and property types without the sample's "(to confirm
    # from the download)", lists every band and type (zero too: every count is required), and
    # the sample's note about unconfirmed names does not apply.
    assert set(nb1["flood-risk-postcode"]) == {"value.source", "value.counts", "note"}
    flood_db = _by_topic(nb1_db.records, "2026-08")["flood-risk-postcode"]
    flood_sample = _by_topic(nb1_sample.records, "2026-08")["flood-risk-postcode"]
    published, listed = _flood_counts(flood_db), _flood_counts(flood_sample)
    assert {k: v for k, v in published.items() if v} == listed
    assert not {v for k, v in published.items() if k not in listed} - {0}
    assert flood_db["value"]["source"] == "Rivers and sea"

    # NB7 1RR's records: the topics that failed or had no record read the same; the connectivity
    # gap's area is the neighbourhood's code on the database path (the file has no name).
    nb7 = differences[NB7]
    for topic in ("crime", "affordability", "council-rent", "deprivation-rank"):
        assert nb7[topic] == {}, topic
    assert nb7["council-tax"] == {"value.taxYear": (ABSENT, "2026-27")}  # as for NB1 4XY
    assert nb7["flood-risk-postcode"] == {}
    assert set(nb7["transport-connectivity"]) == {"level.areaName"}
    assert nb7["transport-connectivity"]["level.areaName"][0] == "E01999031"
