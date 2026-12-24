"""The record builder and the reference files it reads (R6). No database: the rows are given."""

from __future__ import annotations

import json
from datetime import date
from typing import Any

import pytest
from area_read_topics_support import (
    FETCHED_ON,
    OGL_LINE,
    REFERENCE,
    REGISTER,
    WORDING,
    assert_valid_record,
    place,
    with_attribution,
)
from vestagraph_area.crime import CRIME_CATEGORIES
from vestagraph_area.grid import GridPoint
from vestagraph_area_read import builder
from vestagraph_area_read.builder import TOPIC_MODULES, build_records
from vestagraph_area_read.postcodes import PostcodeResult
from vestagraph_area_read.reference import read_police_force_areas
from vestagraph_area_read.topics import (
    ENGLAND,
    Edition,
    Entry,
    Place,
    TopicRows,
    school,
    transport_stop,
)
from vestagraph_area_read.topics import crime as crime_topic
from vestagraph_area_read.topics.places import PLACE_TOPICS

HERE = place()
EDITIONS = {
    "indices-of-deprivation-2025": Edition("indices-of-deprivation-2025", 1, None, FETCHED_ON, 3),
    "mhclg-council-tax": Edition("mhclg-council-tax", 2, date(2026, 3, 25), FETCHED_ON, 2),
    "ons-affordability": Edition("ons-affordability", 1, None, FETCHED_ON, 4),
}


def _rows() -> list[TopicRows]:
    return [
        TopicRows(
            "council-tax",
            "mhclg-council-tax",
            "covered",
            (("Northbridge", "2026-27", "1440.00", None, None, None, None, None, None, None),),
        ),
        TopicRows(
            "deprivation-rank",
            "indices-of-deprivation-2025",
            "covered",
            (("Northbridge Central 003", 2, 3, 3, 3, 3),),
        ),
        TopicRows("affordability", "ons-affordability", "source-failed"),
        TopicRows("crime", "police-uk-crime", "not-covered"),
    ]


def test_build_records_ids_stable_across_runs() -> None:
    """The same postcode and editions give the same records and ids whatever order the topics
    were read in: topics follow the record schema's order, numbered from 1 within each topic."""
    first = build_records(HERE, _rows(), REGISTER, EDITIONS, WORDING, checked_on=FETCHED_ON)
    second = build_records(
        HERE, list(reversed(_rows())), REGISTER, EDITIONS, WORDING, checked_on=FETCHED_ON
    )
    assert first == second
    assert [r["id"] for r in first] == [
        "NB1-4XY-AREA-CRIME-1",
        "NB1-4XY-AREA-DEPRIVATION-RANK-1",
        "NB1-4XY-AREA-COUNCIL-TAX-1",
        "NB1-4XY-AREA-AFFORDABILITY-1",
    ]
    for record in first:
        assert_valid_record(record)


def test_build_records_source_without_edition_source_failed_dated_check_day() -> None:
    """A covered topic whose source has no live edition cannot be believed: source-failed, and
    its source date is the day of the check (there is no edition date to give)."""
    rows = [TopicRows("affordability", "ons-affordability", "covered", (("X", 2025, 1),))]
    (record,) = build_records(HERE, rows, REGISTER, {}, WORDING, checked_on=date(2026, 12, 11))
    assert record["status"] == "source-failed"
    assert "value" not in record
    assert record["source"]["date"] == "2026-12-11"


def test_build_records_gap_never_carries_value_or_record_id() -> None:
    records = build_records(HERE, _rows(), REGISTER, EDITIONS, WORDING, checked_on=FETCHED_ON)
    for record in records:
        if record["status"] not in ("recorded", "stale"):
            assert "value" not in record
            assert "sourceRecordId" not in record


@pytest.mark.parametrize(
    "module",
    [m for m in TOPIC_MODULES if m.RECORD_TOPIC not in PLACE_TOPICS],
    ids=lambda m: m.RECORD_TOPIC,
)
def test_wording_has_every_label_the_topic_can_need(module: Any) -> None:
    """Each R6 topic's wording has a recorded label and a gap label for every gap it can give:
    not-covered and source-failed always; no-record-in-source for all seven."""
    words = WORDING[module.RECORD_TOPIC]
    assert words["recordedLabel"]
    assert set(words["gapLabels"]) == {"no-record-in-source", "not-covered", "source-failed"}


@pytest.mark.parametrize("topic", PLACE_TOPICS)
def test_wording_place_topic_has_gaps_it_can_give(topic: str) -> None:
    """6C: a place's recorded label is its own name, so a place topic has no recorded label. A
    found postcode is in England, inside both sources' coverage, so its gaps are none recorded
    and failed; each has a label, and "none recorded" never says "nearby" (rule 7)."""
    words = WORDING[topic]
    assert "recordedLabel" not in words
    assert words["distanceMethod"]
    assert set(words["gapLabels"]) == {"no-record-in-source", "source-failed"}
    assert "nearby" not in words["gapLabels"]["no-record-in-source"]["label"]
    assert words["gapLabels"]["no-record-in-source"]["label"].endswith(" in this source")


def test_wording_every_stop_kind_has_words() -> None:
    """Every stopType the module can give has its words, and the founder's two (15 Dec 2026)."""
    labels = WORDING["transport-stop"]["kindLabels"]
    kinds = {transport_stop.stop_kind("BCT", b) for b in ("MKD", "CUS", "HAR", "FLX", None)}
    kinds |= {transport_stop.stop_kind(t, None) for t in ("RLY", "MET", "FER", "BCS", "BCQ")}
    assert kinds <= set(labels)
    assert labels["hail-and-ride"] == "Hail-and-ride section"
    assert labels["flexible-zone"] == "Flexible bus zone"


def test_school_types_every_code_the_loader_keeps() -> None:
    """The school module names a funding type and the wording a type's words for exactly the
    GIAS codes the 6B loader keeps, and every phase has words."""
    from vestagraph_pipeline.sources.dfe_schools import KEPT_TYPE_CODES

    assert set(school.SCHOOL_TYPES) == set(KEPT_TYPE_CODES)
    assert set(WORDING["school"]["typeLabels"]) == set(KEPT_TYPE_CODES)
    assert set(WORDING["school"]["phaseLabels"]) == set(school.PHASES.values())


def test_build_records_place_label_value_and_attribution() -> None:
    """A place entry's record: its own name as the label, the distance method and kind words
    added to the value, and the register's attribution line on the source."""
    edition = Edition("naptan-stops", 1, date(2026, 12, 14), FETCHED_ON, 1)
    rows = [TopicRows("transport-stop", "naptan-stops", "covered", (("490000001A",),))]
    entry = Entry(
        value={"stopName": "Mill Lane", "stopType": "bus-stop", "distanceMetres": 120},
        source_record_id="490000001A",
        label="Mill Lane",
        kind_words=(("kindLabels", "bus-stop"),),
    )
    register = with_attribution(REGISTER)

    class _Module:
        RECORD_TOPIC = "transport-stop"

        @staticmethod
        def entries(*_: Any) -> list[Entry]:
            return [entry]

        @staticmethod
        def area_name(*_: Any) -> None:
            return None

    with pytest.MonkeyPatch.context() as patch:
        patch.setitem(builder._BY_TOPIC, "transport-stop", _Module)
        (record,) = build_records(
            HERE, rows, register, {"naptan-stops": edition}, WORDING, checked_on=FETCHED_ON
        )
    assert record["label"] == "Mill Lane"
    assert record["value"] == {
        "stopName": "Mill Lane",
        "stopType": "bus-stop",
        "distanceMetres": 120,
        "distanceMethod": "straight-line from the postcode centre",
        "measuredTo": "postcode-centre",
        "kindLabel": "Bus stop",
    }
    assert record["source"]["attribution"] == OGL_LINE
    assert record["sourceRecordId"] == "490000001A"
    assert_valid_record(record)


@pytest.mark.parametrize(("attributed", "expected"), [(True, "stale"), (False, "source-failed")])
def test_build_records_late_place_source_stale_unless_unattributed(
    attributed: bool, expected: str
) -> None:
    """DA-54: a late place source keeps its place as `stale` (value and source record id
    kept); one with no attribution line is still `source-failed` (never shown without its
    licence line), late or not."""
    edition = Edition("naptan-stops", 1, date(2026, 12, 14), FETCHED_ON, 1)
    rows = [TopicRows("transport-stop", "naptan-stops", "covered", (("490000001A",),))]
    entry = Entry(
        value={"stopName": "Mill Lane", "stopType": "bus-stop", "distanceMetres": 120},
        source_record_id="490000001A",
        label="Mill Lane",
        kind_words=(("kindLabels", "bus-stop"),),
    )

    class _Module:
        RECORD_TOPIC = "transport-stop"

        @staticmethod
        def entries(*_: Any) -> list[Entry]:
            return [entry]

        @staticmethod
        def area_name(*_: Any) -> None:
            return None

    register = with_attribution(REGISTER, OGL_LINE if attributed else None)
    with pytest.MonkeyPatch.context() as patch:
        patch.setitem(builder._BY_TOPIC, "transport-stop", _Module)
        (record,) = build_records(
            HERE,
            rows,
            register,
            {"naptan-stops": edition},
            WORDING,
            checked_on=FETCHED_ON,
            late_sources=("naptan-stops",),
        )
    assert record["status"] == expected
    assert ("value" in record) == attributed
    assert ("staleNote" in record) == attributed
    assert_valid_record(record)


def test_build_records_other_topics_carry_no_attribution() -> None:
    """Only the place topics carry the attribution line (6C's scope); affordability, whose
    register record has one, is unchanged."""
    records = build_records(HERE, _rows(), REGISTER, EDITIONS, WORDING, checked_on=FETCHED_ON)
    assert all("attribution" not in record["source"] for record in records)


@pytest.mark.parametrize("topic", ["bus-departures", "school-demand", "amenity"])
def test_wording_has_place_free_gap_labels_r2_left_open(topic: str) -> None:
    """R2's review: the sample's gap labels for these name a place or a subtype, so none was
    carried over; R6 adds a draft for the gap each topic's sample shows (copy review)."""
    labels = WORDING[topic]["gapLabels"]
    assert labels
    assert "synthetic" not in json.dumps(labels).lower()


def test_place_from_lookup_found_is_england_with_codes() -> None:
    found = PostcodeResult(
        "found",
        "NB1 4XY",
        easting=400000,
        northing=300000,
        quality=1,
        council="E06999001",
        lsoa21="E01999021",
        police_force="E23999001",
    )
    assert Place.from_lookup(found) == Place(
        "NB1 4XY", ENGLAND, GridPoint(400000, 300000), "E06999001", "E01999021", "E23999001"
    )


def test_place_from_lookup_missing_code_refused_without_values() -> None:
    found = PostcodeResult("found", "NB1 4XY", easting=400000, northing=300000, council=None)
    with pytest.raises(ValueError, match="missing") as raised:
        Place.from_lookup(found)
    assert "NB1" not in str(raised.value)


def _pfa() -> dict[str, Any]:
    document: dict[str, Any] = json.loads(
        (REFERENCE / "police-force-areas.json").read_text("utf-8")
    )
    return document


def test_police_force_areas_rows_follow_the_match_rule() -> None:
    """Every matched row without a note: the police.uk name is the ONS name, one space, then
    Police, Constabulary, Service or Police Service. A row with a note (confirmed by hand) is the
    City of London only. All 43 England and Wales codes are listed once, each id once."""
    document = _pfa()
    suffixes = {"Police", "Constabulary", "Service", "Police Service"}
    confirmed = []
    for row in document["forces"]:
        assert set(row["sources"]) <= set(document["sources"])
        if "note" in row:
            confirmed.append(row["pfaCode"])
            continue
        ons, police = row["onsName"], row["policeUkName"]
        assert police.lower().startswith(ons.lower() + " ")
        assert police[len(ons) + 1 :] in suffixes
    assert confirmed == ["E23000034"]
    codes = [row["pfaCode"] for row in document["forces"]]
    ids = [row["policeUkId"] for row in document["forces"]]
    assert len(codes) == len(set(codes)) == 43
    assert len(ids) == len(set(ids))
    assert document["unmatched"] == []


def test_police_force_areas_city_of_london_confirmed() -> None:
    """ONS "London, City of" and police.uk "City of London Police" differ only in form; the row
    was confirmed from both lists (controller ruling, 11 Dec 2026)."""
    mapping = read_police_force_areas(REFERENCE / "police-force-areas.json")
    assert mapping["E23000034"] == "city-of-london"
    assert mapping["E23000001"] == "metropolitan"
    assert mapping["W15000004"] == "dyfed-powys"


def test_crime_category_ids_are_the_schemas_categories() -> None:
    """The names are the register's Table Schema enum for `crime_type` (what a load allows); the
    ids are the record schema's categories (what crime_counts counts)."""
    register = json.loads((REFERENCE / "source-register.json").read_text("utf-8"))
    crime = next(s for s in register["sources"] if s["id"] == "police-uk-crime")
    field = next(f for f in crime["tableSchema"]["fields"] if f["name"] == "crime_type")
    assert sorted(crime_topic.CATEGORY_IDS) == sorted(field["constraints"]["enum"])
    assert sorted(crime_topic.CATEGORY_IDS.values()) == sorted(CRIME_CATEGORIES)


def _one(rows: TopicRows, editions: dict[str, Edition]) -> dict[str, Any]:
    (record,) = build_records(HERE, [rows], REGISTER, editions, WORDING, checked_on=FETCHED_ON)
    assert_valid_record(record)
    return record


def test_deprivation_rank_ranked_rows_not_the_highest_rank_source_failed() -> None:
    """`ofAreas` is the number of ranked rows; it is believed only when it equals the edition's
    highest published rank. 3 ranked rows with a highest rank of 4 means a row is missing or
    extra: not known, never "rank 2 of 3"."""
    rows = TopicRows(
        "deprivation-rank",
        "indices-of-deprivation-2025",
        "covered",
        (("Northbridge Central 003", 2, 3, 4, 3, 3),),
    )
    assert _one(rows, EDITIONS)["status"] == "source-failed"


def test_flood_risk_postcode_listed_with_every_count_empty_source_failed() -> None:
    """A listed postcode is in an area at risk, so a row with no usable count is a broken input:
    not known, never "not listed" (R6 review M4)."""
    edition = Edition("ea-flood-risk-postcode", 1, None, FETCHED_ON, 1)
    rows = TopicRows("flood-risk-postcode", "ea-flood-risk-postcode", "covered", ((None,) * 12,))
    assert _one(rows, {"ea-flood-risk-postcode": edition})["status"] == "source-failed"


def test_deprivation_rank_broken_edition_missing_rank_source_failed() -> None:
    """The edition's ranked rows (3) do not match its highest rank (4), and this neighbourhood's
    rank is missing: the edition is broken, so not known, never "no record in this source"."""
    rows = TopicRows(
        "deprivation-rank",
        "indices-of-deprivation-2025",
        "covered",
        (("Northbridge Central 003", None, None, 4, 3, 3),),
    )
    assert _one(rows, EDITIONS)["status"] == "source-failed"


@pytest.mark.parametrize("late", [(), ("naptan-stops",)])
def test_build_records_place_not_covered_stays_not_covered(late: tuple[str, ...]) -> None:
    """6C review P3-2: the attribution and late overrides apply only to recorded and
    none-recorded outcomes; a not-covered place topic stays not-covered (it shows no data)."""
    rows = [TopicRows("transport-stop", "naptan-stops", "not-covered")]
    edition = Edition("naptan-stops", 1, date(2026, 12, 14), FETCHED_ON, 1)
    for register in (REGISTER, with_attribution(REGISTER, None)):
        (record,) = build_records(
            HERE,
            rows,
            register,
            {"naptan-stops": edition},
            {
                **WORDING,
                "transport-stop": {
                    **WORDING["transport-stop"],
                    "gapLabels": {
                        **WORDING["transport-stop"]["gapLabels"],
                        "not-covered": {"label": "Not covered", "doesNotEstablish": "Not covered."},
                    },
                },
            },
            checked_on=FETCHED_ON,
            late_sources=late,
        )
        assert record["status"] == "not-covered"


@pytest.mark.parametrize("topic", PLACE_TOPICS)
def test_wording_place_topic_failed_label_claims_no_failure(topic: str) -> None:
    """6C review P2-1: a place topic's not-known label covers a source not loaded and a missing
    attribution line, where no lookup failed, so it never says "failed"."""
    gap = WORDING[topic]["gapLabels"]["source-failed"]
    assert "fail" not in gap["label"].lower()
    assert "fail" not in gap["doesNotEstablish"].lower()
    assert gap["label"].endswith("not known right now")


def test_build_records_amenity_gap_label_names_subtype_when_named() -> None:
    """7D: a subtype with no place inside the limit reads the wording's `subtypeLabel` with the
    registry's name put in ("No {subtype} found in this source" with "dentist"); without the
    registry's names, and for a failed source (whose wording has no `subtypeLabel`), the gap keeps
    its plain label."""
    editions = {"openstreetmap-england": Edition("openstreetmap-england", 1, None, FETCHED_ON, 1)}
    rows = [TopicRows("amenity", "openstreetmap-england", "covered", (), subtype="dentist")]
    names = {"dentist": "dentist"}
    (named,) = build_records(
        HERE, rows, REGISTER, editions, WORDING, checked_on=FETCHED_ON, subtype_names=names
    )
    (plain,) = build_records(HERE, rows, REGISTER, editions, WORDING, checked_on=FETCHED_ON)
    failed = [TopicRows("amenity", "openstreetmap-england", "source-failed", (), "dentist")]
    (gone,) = build_records(
        HERE, failed, REGISTER, editions, WORDING, checked_on=FETCHED_ON, subtype_names=names
    )
    assert named["status"] == "no-record-in-source"
    assert named["label"] == "No dentist found in this source"
    assert plain["label"] == "None found in this source"
    assert gone["label"] == "Nearby places not known right now"
    for record in (named, plain, gone):
        assert_valid_record(record)


def test_place_value_measured_to_follows_method_key_not_words() -> None:
    """7D: `measuredTo` comes from which wording key the topic chose, so new words for either
    method (here the straight-line words changed) never change it."""
    words = {"distanceMethod": "straight line, any new words", "edgeDistanceMethod": "edge words"}
    point = builder._place_value(Entry(value={"name": "A"}), words)
    edge = builder._place_value(
        Entry(value={"name": "B"}, method_words="edgeDistanceMethod"), words
    )
    assert (point["distanceMethod"], point["measuredTo"]) == (
        "straight line, any new words",
        "postcode-centre",
    )
    assert (edge["distanceMethod"], edge["measuredTo"]) == ("edge words", "nearest-edge")
