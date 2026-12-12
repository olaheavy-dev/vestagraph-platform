"""The record builder and the reference files it reads (R6). No database: the rows are given."""

from __future__ import annotations

import json
from datetime import date
from typing import Any

import pytest
from area_read_topics_support import (
    FETCHED_ON,
    REFERENCE,
    REGISTER,
    WORDING,
    assert_valid_record,
    place,
)
from vestagraph_area.crime import CRIME_CATEGORIES
from vestagraph_area.grid import GridPoint
from vestagraph_area_read.builder import TOPIC_MODULES, build_records
from vestagraph_area_read.postcodes import PostcodeResult
from vestagraph_area_read.reference import read_police_force_areas
from vestagraph_area_read.topics import ENGLAND, Edition, Place, TopicRows
from vestagraph_area_read.topics import crime as crime_topic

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


@pytest.mark.parametrize("module", TOPIC_MODULES, ids=lambda m: m.RECORD_TOPIC)
def test_wording_has_every_label_the_topic_can_need(module: Any) -> None:
    """Each R6 topic's wording has a recorded label and a gap label for every gap it can give:
    not-covered and source-failed always; no-record-in-source for all seven."""
    words = WORDING[module.RECORD_TOPIC]
    assert words["recordedLabel"]
    assert set(words["gapLabels"]) == {"no-record-in-source", "not-covered", "source-failed"}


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
