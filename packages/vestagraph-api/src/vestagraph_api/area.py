"""POST /api/area-check: the area answer for one typed postcode.

The answer comes from an ``AreaStore`` (``vestagraph_area_read``: the sample store, which uses the
functions that make ``area-result.json``, or the database store over the live editions);
nothing is calculated here (AGENTS rule 2). A found answer quotes that postcode's records as they
are, with their source, date and level. An unknown postcode carries no facts at all (rule 7). The
request is never logged and never echoed (decision 0014).

The route stays closed (503, before the body is read) until ``AREA_CHECK_OPEN`` is on.
"""

from __future__ import annotations

from collections.abc import Callable, Coroutine
from typing import Annotated, Any, Literal, Self, assert_never

from fastapi import APIRouter, Request, Response
from fastapi.routing import APIRoute
from pydantic import (
    BaseModel,
    Field,
    SerializerFunctionWrapHandler,
    WithJsonSchema,
    model_serializer,
    model_validator,
)
from vestagraph_area_read import store as area_store
from vestagraph_area_read.postcodes import PostcodeLookupFailed, normalise_postcode

from vestagraph_api.contract_schemas import RECORD_SCHEMA, RESULT_SCHEMA
from vestagraph_api.problems import (
    MEDIA_TYPE,
    POSTCODE_LOOKUP_UNAVAILABLE,
    Problem,
    ProblemDetails,
    ValidationProblem,
    postcode_lookup_unavailable,
    problem_schema,
)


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
    place: Place
    sources: list[SourceUse]
    result: AreaResult
    records: list[AreaRecord]


class NotFound(BaseModel):
    state: Literal["notFound"]


class NotCovered(BaseModel):
    state: Literal["notCovered"]
    nation: Literal["wales", "scotland", "northern-ireland", "crown-dependency"]
    # The Crown dependency the postcode list places the postcode in (FE-109); present for a
    # Crown dependency and for no other nation.
    place: Literal["channel-islands", "isle-of-man"] | None = None

    @model_validator(mode="after")
    def _place_only_for_crown_dependency(self) -> Self:
        if (self.nation == "crown-dependency") != (self.place is not None):
            raise ValueError("place is named for a Crown dependency and for no other nation")
        return self

    # No return annotation on purpose: one would replace the model's schema in the contract.
    @model_serializer(mode="wrap")
    def _leave_out_empty_place(self, handler: SerializerFunctionWrapHandler):  # type: ignore[no-untyped-def]
        data: dict[str, Any] = handler(self)
        if data.get("place") is None:
            data.pop("place", None)
        return data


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
def area_check(
    body: AreaCheckRequest, request: Request
) -> Found | NotFound | NotCovered | Retired | NoLocation:
    # A plain `def`: FastAPI runs it in its thread pool, so a slow database read never blocks the
    # event loop (and /healthz keeps answering).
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
    store: area_store.AreaStore = request.app.state.area_store
    lookup_failed = False
    answer: area_store.AreaAnswer | None = None
    try:
        answer = store.check(body.postcode)
    except PostcodeLookupFailed:
        lookup_failed = True
    if lookup_failed or answer is None:
        # Raised outside the `except` block: the problem carries no cause, no context and no
        # postcode (decisions 0014 and 0046).
        raise postcode_lookup_unavailable()
    match answer:
        case area_store.NotFound():
            return NotFound(state="notFound")
        case area_store.NotCovered(nation=nation, place=place):
            return NotCovered(state="notCovered", nation=nation, place=place)
        case area_store.Retired(retired_on=retired_on):
            return Retired(state="retired", retiredOn=retired_on)
        case area_store.NoLocation():
            return NoLocation(state="noLocation")
        case area_store.Found():
            return Found(
                state="found",
                postcode=answer.postcode,
                nation="england",
                place=Place.model_validate(answer.place),
                sources=[SourceUse.model_validate(s) for s in answer.sources],
                result=answer.result,
                records=answer.records,
            )
        case _:
            assert_never(answer)
