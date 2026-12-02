"""The hero card's places (FE-95 as corrected, FE-97), proved by worked cases.

The cases are in hero-places.json.

The cases are worked by hand from the fixture, so a wrong calculation cannot confirm itself.
"""

from fractions import Fraction
from typing import Any

import pytest
from area_support import fixtures_directory, read_json
from vestagraph_area.hero_places import (
    HERO_RING_METRES,
    HERO_ROWS,
    nearby_kind,
    nearby_places,
)
from vestagraph_area.records import AreaRecord, read_postcode_area

CASES = read_json(fixtures_directory() / "test-cases" / "hero-places.json")["cases"]
AREA = read_postcode_area(fixtures_directory() / "data" / "postcode-area.json")


def _record(raw: dict[str, Any]) -> AreaRecord:
    value = None
    if "distanceMetres" in raw:
        value = {"distanceMetres": Fraction(raw["distanceMetres"])}
    return AreaRecord(
        id=raw["id"],
        postcode="ZZ1 1AA",
        topic=raw["topic"],
        subtype=raw["subtype"],
        status=raw["status"],
        label=f"Label {raw['id']}",
        value=value,
    )


def _records(inputs: dict[str, Any]) -> list[AreaRecord]:
    if "dataPostcode" in inputs:
        return [r for r in AREA.records if r.postcode == inputs["dataPostcode"]]
    return [_record(raw) for raw in inputs["records"]]


@pytest.mark.parametrize("case", CASES, ids=[c["id"] for c in CASES])
def test_nearby_places_worked_cases_match_expected(case: dict[str, Any]) -> None:
    found = nearby_places(_records(case["inputs"]))

    actual = [(p.record_id, p.kind, p.metres) for p in found.places]
    expected = [
        (p["recordId"], p["kind"], Fraction(p["metres"])) for p in case["expected"]["places"]
    ]
    assert actual == expected
    assert found.more_nearby == case["expected"]["moreNearby"]


def test_nearby_places_constants_are_the_founder_decisions() -> None:
    assert HERO_RING_METRES == 800
    assert HERO_ROWS == 4


@pytest.mark.parametrize(
    ("topic", "subtype", "kind"),
    [
        ("transport-stop", None, "transport"),
        ("school", None, "schools"),
        ("amenity", "supermarket", "shops"),
        ("amenity", "shop", "shops"),
        ("amenity", "park", "parks"),
        ("amenity", "pharmacy", "health"),
        ("amenity", "gp-surgery", "health"),
        ("amenity", "hospital", "health"),
        ("amenity", "clinic", "health"),
        ("amenity", "dentist", "health"),
    ],
)
def test_nearby_kind_maps_the_five_kinds(topic: str, subtype: str | None, kind: str) -> None:
    assert nearby_kind(_record_of(topic, subtype)) == kind


@pytest.mark.parametrize(
    ("topic", "subtype"),
    [
        ("amenity", "police-station"),
        ("amenity", "place-of-worship"),
        ("amenity", "childcare"),
        ("amenity", None),
        ("school-inspection", None),
        ("bus-departures", None),
        ("sold-price", None),
        ("planning", None),
    ],
)
def test_nearby_kind_excludes_police_worship_childcare(topic: str, subtype: str | None) -> None:
    assert nearby_kind(_record_of(topic, subtype)) is None


def _record_of(topic: str, subtype: str | None) -> AreaRecord:
    return _record(
        {
            "id": "x",
            "topic": topic,
            "subtype": subtype,
            "status": "recorded",
            "distanceMetres": "10",
        }
    )


def test_nearby_places_ring_limit_is_inclusive() -> None:
    def fifth_kind_at(metres: str) -> list[AreaRecord]:
        # Four kinds fill the card; the school (fifth kind) is "more nearby" when inside the ring.
        raws = [
            ("t", "transport-stop", None, "100"),
            ("s", "amenity", "shop", "200"),
            ("h", "amenity", "pharmacy", "300"),
            ("p", "amenity", "park", "400"),
            ("c", "school", None, metres),
        ]
        return [
            _record(
                {"id": i, "topic": t, "subtype": sub, "status": "recorded", "distanceMetres": m}
            )
            for i, t, sub, m in raws
        ]

    assert nearby_places(fifth_kind_at("800")).more_nearby == 1
    assert nearby_places(fifth_kind_at("800.1")).more_nearby == 0


def test_nearby_places_missing_distance_never_counted() -> None:
    gap = _record(
        {"id": "g", "topic": "school", "subtype": None, "status": "recorded"},
    )
    found = nearby_places([gap])

    assert found.places == ()
    assert found.more_nearby == 0
