"""POST /api/area-check: the contract additions of batch 3 (R1; #490, #349).

New answer states (retired, no location, crown dependency), the place header and the source
stamps on a found answer, FE-90's rule for a 422, and the lookup-unavailable problem.
"""

from __future__ import annotations

from collections.abc import AsyncIterator
from typing import Any

import httpx
import pytest
from asgi_lifespan import LifespanManager
from vestagraph_api.main import create_app
from vestagraph_api.problems import postcode_lookup_unavailable
from vestagraph_api.settings import Settings

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


@pytest.fixture
async def client() -> AsyncIterator[httpx.AsyncClient]:
    app = create_app(Settings(_env_file=None, app_env="test", area_check_open=True))
    async with LifespanManager(app) as manager:
        transport = httpx.ASGITransport(app=manager.app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as http:
            yield http


async def _found(client: httpx.AsyncClient, postcode: str) -> dict[str, Any]:
    response = await client.post("/api/area-check", json={"postcode": postcode})
    assert response.status_code == 200
    body: dict[str, Any] = response.json()
    assert body["state"] == "found"
    return body


async def test_sample_found_place_from_place_name_and_council(client: httpx.AsyncClient) -> None:
    """NB1 4XY: postcode-area.json gives placeName "Northbridge (synthetic)"; its council-rent
    record names council E06999001, which council-area.json names "Northbridge (synthetic)".
    NB7 1RR: placeName "Northbridge Fells (synthetic)"; its council-rent record has no council
    code, so the council is null (never guessed from the place name)."""
    nb1 = await _found(client, "NB1 4XY")
    assert nb1["place"] == {
        "name": "Northbridge (synthetic)",
        "council": {"code": "E06999001", "name": "Northbridge (synthetic)"},
    }
    nb7 = await _found(client, "NB7 1RR")
    assert nb7["place"] == {"name": "Northbridge Fells (synthetic)", "council": None}


async def test_sample_found_sources_confirmed_and_freshness_null(
    client: httpx.AsyncClient,
) -> None:
    """One entry per source the answer's records use, sorted by id. NB7 1RR's 19 records come
    from the 18 sources below (two share one source; record-sources.json maps each record topic
    to one source id); every record's source date is 2026-10-23. A sample is never fetched, so
    `confirmedOn` and `freshness` are null, never "fresh". NB7 1RR's flood risk, transport
    connectivity and radon records are all `source-failed` (each from its own source), so those
    three sources are "unavailable" with no edition date: a failed source is never "cached"
    with a date (rule 7). NB1 4XY has a 19th source, Ofsted, whose
    two records are dated 2025-01 and 2026-10-23: the later date is the edition date."""
    nb7 = await _found(client, "NB7 1RR")
    ids = [
        "bgs-ukhsa-radon",
        "bus-open-data-service",
        "council-school-admissions",
        "defra-air-quality",
        "dft-transport-connectivity",
        "environment-agency",
        "get-information-about-schools",
        "hm-land-registry",
        "indices-of-deprivation",
        "mhclg-council-tax",
        "naptan",
        "natural-england",
        "ofcom",
        "ons-affordability",
        "ons-private-rents",
        "openstreetmap",
        "planning-data-platform",
        "police-uk",
    ]
    failed = {"bgs-ukhsa-radon", "dft-transport-connectivity", "environment-agency"}
    assert nb7["sources"] == [
        {
            "sourceId": source_id,
            "provenance": "unavailable" if source_id in failed else "cached",
            "editionDate": None if source_id in failed else "2026-10-23",
            "confirmedOn": None,
            "freshness": None,
        }
        for source_id in ids
    ]
    nb1 = await _found(client, "NB1 4XY")
    assert [s["sourceId"] for s in nb1["sources"]] == sorted([*ids, "ofsted"])
    ofsted = next(s for s in nb1["sources"] if s["sourceId"] == "ofsted")
    assert ofsted["editionDate"] == "2026-10-23"


@pytest.mark.parametrize("text", ["HELLO WORLD", "12345", "ZZ9", "NB1 4XY 5", "SW1A 1A", "ZZ1 0AA"])
async def test_area_check_not_a_postcode_422_value_absent(
    client: httpx.AsyncClient, text: str
) -> None:
    """FE-90 rejects each: after upper-casing and removing white space the outward and inward
    parts do not match the official pattern. The 422 says where and why, never the value."""
    response = await client.post("/api/area-check", json={"postcode": text})
    assert response.status_code == 422
    assert response.headers["content-type"].startswith("application/problem+json")
    body = response.json()
    assert body["errors"] == [
        {"loc": ["body", "postcode"], "msg": "Not a postcode.", "type": "not_a_postcode"}
    ]
    for fragment in {text, text.replace(" ", ""), text.lower()}:
        assert fragment not in response.text


@pytest.mark.parametrize(
    ("text", "state"),
    [
        ("GIR 0AA", "notFound"),
        ("gir0aa", "notFound"),
        ("SW1A 1AA", "notFound"),
        ("NB9 9ZZ", "notFound"),
        (" nb1  4xy ", "found"),
        ("NB14XY", "found"),
        ("NB7 1RR", "found"),
        ("NB4 2WL", "notCovered"),
    ],
)
async def test_area_check_fe90_valid_never_422(
    client: httpx.AsyncClient, text: str, state: str
) -> None:
    """GIR 0AA (the special case), a postcode with a letter after the digit (SW1A 1AA), the
    sample postcodes in any spacing and case, and the Welsh test
    postcode NB4 2WL. A text FE-90 rejects is always 422, before any lookup (ZZ1 0AA, whose
    second letter Z FE-90 refuses, is in the 422 test)."""
    response = await client.post("/api/area-check", json={"postcode": text})
    assert response.status_code == 200
    assert response.json()["state"] == state


def test_openapi_area_check_lists_retired_and_no_location() -> None:
    app = create_app(Settings(_env_file=None, app_env="test"))
    schemas = app.openapi()["components"]["schemas"]
    assert schemas["Retired"]["properties"]["state"]["const"] == "retired"
    assert schemas["Retired"]["properties"]["retiredOn"]["type"] == "string"
    assert schemas["NoLocation"]["properties"]["state"]["const"] == "noLocation"
    options = schemas["NotCovered"]["properties"]["nation"]["enum"]
    assert options == ["wales", "scotland", "northern-ireland", "crown-dependency"]
    mapping = schemas["Found"]["properties"]
    assert {"place", "sources"} <= mapping.keys()
    response = app.openapi()["paths"]["/api/area-check"]["post"]["responses"]["200"]
    one_of = response["content"]["application/json"]["schema"]["oneOf"]
    refs = {option["$ref"].rsplit("/", 1)[1] for option in one_of}
    assert refs == {"Found", "NotFound", "NotCovered", "Retired", "NoLocation"}


def test_postcode_lookup_unavailable_is_a_503_with_its_own_type() -> None:
    problem = postcode_lookup_unavailable()
    assert problem.status == 503
    assert problem.type == "https://vestagraph.com/problems/postcode-lookup-unavailable"
    assert problem.title == "Postcode lookup unavailable"
