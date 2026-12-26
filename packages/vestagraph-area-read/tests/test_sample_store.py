"""The sample store gives the answers the API gave before the store existed."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
from vestagraph_area_read.sample_store import SampleAreaStore
from vestagraph_area_read.store import AreaStore, Found, NotCovered, NotFound

FIXTURES = Path(__file__).resolve().parents[2] / "fixtures"


def _generated(postcode: str) -> dict[str, Any]:
    document = json.loads((FIXTURES / "generated" / "area-result.json").read_text("utf-8"))
    found: dict[str, Any] = next(p for p in document["postcodes"] if p["postcode"] == postcode)
    return found


def _file_records(postcode: str) -> list[dict[str, Any]]:
    document = json.loads((FIXTURES / "data" / "postcode-area.json").read_text("utf-8"))
    return [r for r in document["area"] if r["postcode"] == postcode]


# Worked from postcode-area.json and council-area.json: the placeName, and the council its
# council-rent record names (NB7 1RR's record names none).
_PLACES: dict[str, dict[str, Any]] = {
    "NB1 4XY": {
        "name": "Northbridge (synthetic)",
        "council": {"code": "E06999001", "name": "Northbridge (synthetic)"},
    },
    "NB7 1RR": {"name": "Northbridge Fells (synthetic)", "council": None},
}
# Sources whose records all carry status `source-failed` (rule 7: never "cached" with a date).
_FAILED_SOURCES: dict[str, set[str]] = {
    "NB1 4XY": set(),
    "NB7 1RR": {"bgs-ukhsa-radon", "dft-transport-connectivity", "environment-agency"},
}
_SOURCE_IDS: dict[str, str] = json.loads(
    (FIXTURES / "data" / "record-sources.json").read_text("utf-8")
)["sources"]


@pytest.fixture(scope="module")
def store() -> AreaStore:
    return SampleAreaStore(FIXTURES)


@pytest.mark.parametrize("postcode", ["NB1 4XY", "NB7 1RR"])
def test_sample_store_matches_previous_answers_found(store: AreaStore, postcode: str) -> None:
    answer = store.check(postcode)
    assert isinstance(answer, Found)
    assert answer.postcode == postcode
    assert answer.result == _generated(postcode)
    assert answer.records == _file_records(postcode)
    assert answer.place == _PLACES[postcode]
    ids = [s["sourceId"] for s in answer.sources]
    assert ids == sorted(set(ids)), "one entry per source, sorted by id"
    assert set(ids) == {_SOURCE_IDS[r["topic"]] for r in answer.records}
    for source in answer.sources:
        failed = source["sourceId"] in _FAILED_SOURCES[postcode]
        assert source["provenance"] == ("unavailable" if failed else "cached")
        assert (source["editionDate"] is None) == failed, "a failed source has no edition date"
        assert source["confirmedOn"] is None
        assert source["freshness"] is None


def test_sample_store_matches_previous_answers_unknown_is_not_found(store: AreaStore) -> None:
    assert store.check("NB9 9ZZ") == NotFound()


def test_sample_store_matches_previous_answers_wales_not_covered(store: AreaStore) -> None:
    assert store.check("NB4 2WL") == NotCovered(nation="wales")


def test_sample_store_typed_loosely_returns_the_datas_spelling(store: AreaStore) -> None:
    answer = store.check("nb14xy")
    assert isinstance(answer, Found)
    assert answer.postcode == "NB1 4XY"
