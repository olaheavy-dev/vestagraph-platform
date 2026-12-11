"""POST /api/area-check: the area answer for one typed postcode.

The answer comes from ``vestagraph_area`` (the same functions that make ``area-result.json``);
nothing is calculated here (AGENTS rule 2). A found answer quotes that postcode's records from
``postcode-area.json`` as they are, with their source, date and level. An unknown postcode carries
no facts at all (rule 7). The request is never logged and never echoed (decision 0014).

The route stays closed (503, before the body is read) until ``AREA_CHECK_OPEN`` is on.
"""

from __future__ import annotations

import json
from collections import defaultdict
from collections.abc import Callable, Coroutine
from dataclasses import dataclass
from pathlib import Path
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Request, Response
from fastapi.routing import APIRoute
from pydantic import BaseModel, Field, WithJsonSchema
from vestagraph_area.area_check import check_postcode, council_code_of, postcode_result
from vestagraph_area.council_records import CouncilArea, read_council_area
from vestagraph_area.records import (
    PostcodeArea,
    Priority,
    Registry,
    read_postcode_area,
    read_registry,
    read_sample_priorities,
)
from vestagraph_area.sample_answer import sample_place, sample_sources

from vestagraph_api.contract_schemas import RECORD_SCHEMA, RESULT_SCHEMA
from vestagraph_api.postcode_format import normalise_postcode
from vestagraph_api.problems import (
    MEDIA_TYPE,
    POSTCODE_LOOKUP_UNAVAILABLE,
    Problem,
    ProblemDetails,
    ValidationProblem,
    problem_schema,
)


@dataclass(frozen=True, slots=True)
class AreaData:
    """The three data files, read once when the app starts."""

    registry: Registry
    area: PostcodeArea
    priorities: tuple[Priority, ...]
    raw_records: dict[str, list[dict[str, Any]]]
    councils: CouncilArea
    place_names: dict[str, str]
    source_ids: dict[str, str]


def load_area_data(fixtures_dir: Path) -> AreaData:
    data = fixtures_dir / "data"
    registry = read_registry(data / "pilot-topics.json")
    area = read_postcode_area(data / "postcode-area.json")
    priorities = read_sample_priorities(data / "sample-priorities.json", registry)
    document = json.loads((data / "postcode-area.json").read_text(encoding="utf-8"))
    raw_records: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for record in document["area"]:
        raw_records[record["postcode"]].append(record)
    councils = read_council_area(data / "council-area.json")
    place_names = {p["postcode"]: p["placeName"] for p in document["postcodes"]}
    sources = json.loads((data / "record-sources.json").read_text(encoding="utf-8"))["sources"]
    return AreaData(registry, area, priorities, dict(raw_records), councils, place_names, sources)


class AreaCheckRequest(BaseModel):
    postcode: str = Field(min_length=1, max_length=16)


# The shapes come from the fixtures' JSON Schemas (the single source), for the OpenAPI description
# only: at run time the values pass through as they are.
AreaResult = Annotated[dict[str, Any], WithJsonSchema(RESULT_SCHEMA)]
AreaRecord = Annotated[dict[str, Any], WithJsonSchema(RECORD_SCHEMA)]


class Council(BaseModel):
    code: str
    name: str


class Place(BaseModel):
    """The header's place: the council's name (founder, question 3) and the council itself."""

    name: str | None
    council: Council | None


class SourceUse(BaseModel):
    """One source an answer used. A sample is never fetched, so `confirmedOn` and `freshness`
    are null there; null never reads as fresh."""

    sourceId: str = Field(  # noqa: N815 - the contract's JSON name
        description=(
            "On the sample path a key of record-sources.json (for example police-uk); on the "
            "database path the id of the source register (for example police-uk-crime). Do not "
            "look sample ids up in the register."
        )
    )
    provenance: Literal["cached", "unavailable"]
    editionDate: str | None  # noqa: N815 - the contract's JSON name
    confirmedOn: str | None  # noqa: N815 - the contract's JSON name
    freshness: Literal["fresh", "late"] | None


class Found(BaseModel):
    state: Literal["found"]
    postcode: str
    nation: Literal["england"]
    # Optional in this task; the real-data task (R7) makes both required.
    place: Place | None = None
    sources: list[SourceUse] | None = None
    result: AreaResult
    records: list[AreaRecord]


class NotFound(BaseModel):
    state: Literal["notFound"]


class NotCovered(BaseModel):
    state: Literal["notCovered"]
    nation: Literal["wales", "scotland", "northern-ireland", "crown-dependency"]


class Retired(BaseModel):
    """A postcode that existed and has been terminated (ONSPD `DOTERM`)."""

    state: Literal["retired"]
    retiredOn: str  # noqa: N815 - the contract's JSON name; "YYYY-MM", from DOTERM


class NoLocation(BaseModel):
    """A postcode we know that the directory gives no usable point (PO Boxes, mainly)."""

    state: Literal["noLocation"]


AreaCheckResponse = Annotated[
    Found | NotFound | NotCovered | Retired | NoLocation, Field(discriminator="state")
]


class ClosedUntilOpen(APIRoute):
    """Answers 503 before FastAPI reads or parses the body, while the area check is closed."""

    def get_route_handler(self) -> Callable[[Request], Coroutine[Any, Any, Response]]:
        handler = super().get_route_handler()

        async def guarded(request: Request) -> Response:
            if not request.app.state.settings.area_check_open:
                raise Problem(
                    503,
                    type_="https://vestagraph.com/problems/not-available-yet",
                    title="Not available yet",
                )
            return await handler(request)

        return guarded


router = APIRouter(prefix="/api", tags=["area"], route_class=ClosedUntilOpen)


@router.post(
    "/area-check",
    response_model=AreaCheckResponse,
    responses={
        422: {
            "description": (
                "The request is not valid, or the text is not a postcode by FE-90's rule: says "
                "where and why, never the value."
            ),
            "content": {MEDIA_TYPE: {"schema": problem_schema(ValidationProblem)}},
        },
        503: {
            "description": (
                "The area check is not open yet (title: Not available yet), or the postcode "
                f"lookup could not reach its database (type: {POSTCODE_LOOKUP_UNAVAILABLE})."
            ),
            "content": {MEDIA_TYPE: {"schema": problem_schema(ProblemDetails)}},
        },
    },
)
async def area_check(
    body: AreaCheckRequest, request: Request
) -> Found | NotFound | NotCovered | Retired | NoLocation:
    data: AreaData = request.app.state.area
    if normalise_postcode(body.postcode) is None:
        # FE-90's rule, the same as the landing box, before any lookup: a text it refuses is
        # never looked up, and the value is never echoed.
        raise Problem(
            422,
            detail="The request is not valid.",
            errors=[
                {"loc": ["body", "postcode"], "msg": "Not a postcode.", "type": "not_a_postcode"}
            ],
        )
    lookup = check_postcode(data.area, body.postcode)
    if lookup.state == "notFound":
        return NotFound(state="notFound")
    assert lookup.postcode is not None  # noqa: S101 - set whenever the state is not notFound
    assert lookup.nation is not None  # noqa: S101
    if lookup.state == "notCovered":
        return NotCovered(state="notCovered", nation=lookup.nation)
    records = data.raw_records.get(lookup.postcode, [])
    council_code = council_code_of([r for r in data.area.records if r.postcode == lookup.postcode])
    return Found(
        state="found",
        postcode=lookup.postcode,
        nation="england",
        place=Place.model_validate(
            sample_place(data.place_names.get(lookup.postcode), council_code, data.councils)
        ),
        sources=[SourceUse.model_validate(s) for s in sample_sources(records, data.source_ids)],
        result=postcode_result(
            data.registry, data.area, data.priorities, lookup.postcode, data.councils
        ),
        records=records,
    )
