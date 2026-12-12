"""Report a problem (BE-50): ``GET /api/report-problem/challenge`` and ``POST /api/report-problem``.

A visitor says a fact looks wrong, out of date or missing, and the API adds one to that fact's count
for the day. The API never learns who sent it: the body holds no postcode, time, free text or client
key, and nothing about a report is logged (decision 0014). Limiting one person is Cloudflare's
existing ``/api/`` rule (60 per 10 seconds per address, infrastructure D9) plus the bot check below;
the API adds an overall cap for the whole site.

The bot check is ALTCHA's proof of work, version 2: the server signs a challenge with
``ALTCHA_HMAC_SECRET``, the browser finds a counter whose PBKDF2 key starts with the signed prefix,
and the server checks both. ``create_challenge`` and ``verify_solution`` are from the ``altcha``
package ([altcha-lib-py](https://github.com/altcha-org/altcha-lib-py), 2.5.0; ALTCHA's own
description of the protocol is at https://altcha.org/docs/v2/). ``verify_solution`` checks, in
order, the expiry, the signature and the solution; every value that sets the work (algorithm, cost,
prefix, expiry) is inside the signed parameters, so a client cannot change one.

Checks, in this order: closed (503), body schema (422), overall cap (429), bot check (400), proof
not used before (400), record exists (400), count (204). The cap counts each request that passes the
bot check, so an attacker cannot use it up without doing the proof of work, and the store of used
proofs never holds more than the cap. A 400 never says which check failed.

The route is closed (503, before the body is read) until ``REPORT_PROBLEM_OPEN`` is on and
``ALTCHA_HMAC_SECRET`` is set. FastAPI: a ``status_code`` of 204 sends no body
(https://fastapi.tiangolo.com/advanced/response-change-status-code/ and the release notes for
0.79.0), and ``responses`` adds documented answers to the OpenAPI description
(https://fastapi.tiangolo.com/advanced/additional-responses/).
"""

from __future__ import annotations

import re
from collections.abc import Callable, Coroutine
from dataclasses import dataclass
from datetime import date, datetime
from typing import Annotated, Any, Literal

import structlog
from altcha import Payload, create_challenge, verify_solution
from fastapi import APIRouter, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.routing import APIRoute
from pydantic import BaseModel, ConfigDict, Field, field_validator
from vestagraph_area_read.sample_store import AreaData

from vestagraph_api.problems import (
    MEDIA_TYPE,
    Problem,
    ProblemDetails,
    ValidationProblem,
    problem_schema,
)
from vestagraph_api.report_store import (
    OverallCap,
    Reason,
    ReportCounts,
    ReportKey,
    UsedProofs,
    build_index,
    read_record_sources,
)
from vestagraph_api.settings import Settings

log = structlog.get_logger()

Clock = Callable[[], datetime]

# The challenge (design, ticket C): PBKDF2 with SHA-256, cost 5,000 (REPORT_PROBLEM_COST), ten
# minutes to answer.
ALGORITHM = "PBKDF2/SHA-256"
CHALLENGE_SECONDS = 600

# Values copied from the counts contract (problem-report-counts); a test checks they match.
SourceKey = Literal[
    "bank-of-england",
    "bgs-ukhsa-radon",
    "bus-open-data-service",
    "census-2021",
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
    "ofsted",
    "ons-affordability",
    "ons-population",
    "ons-private-rents",
    "openstreetmap",
    "planning-data-platform",
    "police-uk",
    "uk-house-price-index",
]
TopicKey = Literal[
    "getting-around",
    "everyday-places",
    "places-of-worship",
    "schools",
    "planning-nearby",
    "flood",
    "crime",
    "sold-nearby",
    "broadband",
    "air-quality",
    "radon",
    "council-tax-by-band",
    "housing-affordability",
    "deprivation",
    "transport-connectivity",
    "green-space",
]


_POSTCODE_SHAPE = re.compile(r"[A-Z]{1,2}[0-9][A-Z0-9]?-?[0-9][A-Z]{2}")


class ReportRequest(BaseModel):
    """Exactly these keys and nothing else (REPORT-20): no postcode, date, time, free text or
    client key. The day is stamped by the server."""

    model_config = ConfigDict(extra="forbid")

    source: SourceKey
    topic: TopicKey
    # The source's own identifier for a place, or null. No record in our data carries one yet
    # (#349), so any value is refused later by the record check; the pattern and length are the
    # schema's backstop (factRecordId).
    record_id: Annotated[
        str | None,
        Field(alias="recordId", max_length=32, pattern=r"^[A-Z0-9]+(-[A-Z0-9]+)*$"),
    ]
    # A council code, or null where our data holds none. Not a neighbourhood (E01) or output area
    # (E00) code: the third character must be 2 to 9 (the schema's localAuthority).
    council: Annotated[str | None, Field(pattern=r"^[EWSN]0[2-9][0-9]{6}$")]
    reason: Reason
    altcha: Annotated[str, Field(max_length=4096)]

    @field_validator("record_id")
    @classmethod
    def _no_postcode_in_a_record_id(cls, value: str | None) -> str | None:
        # The schema's `not` pattern (factRecordId): a postcode-shaped fragment is refused.
        if value is not None and _POSTCODE_SHAPE.search(value):
            message = "A record ID never holds a postcode."
            raise ValueError(message)
        return value


class ChallengeParameters(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    algorithm: str
    cost: int
    key_length: int = Field(alias="keyLength")
    key_prefix: str = Field(alias="keyPrefix")
    nonce: str
    salt: str
    expires_at: int = Field(alias="expiresAt")


class ChallengeResponse(BaseModel):
    parameters: ChallengeParameters
    signature: str


@dataclass(slots=True)
class ReportState:
    """Everything Report a problem keeps in memory; lost on a restart (BE-50)."""

    clock: Clock
    index: frozenset[ReportKey]
    counts: ReportCounts
    cap: OverallCap
    proofs: UsedProofs


def build_state(settings: Settings, data: AreaData, clock: Clock) -> ReportState:
    if settings.report_problem_open and settings.altcha_hmac_secret is None:
        log.warning("report_problem_open_without_secret")
    sources = read_record_sources(settings.fixtures_dir / "data" / "record-sources.json")

    def today() -> date:
        return clock().date()

    def seconds() -> float:
        return clock().timestamp()

    return ReportState(
        clock=clock,
        index=build_index(data.registry, data.area, sources),
        counts=ReportCounts(today),
        cap=OverallCap(
            settings.report_problem_limit, settings.report_problem_window_seconds, seconds
        ),
        proofs=UsedProofs(seconds),
    )


def log_counts(state: ReportState, *, include_today: bool = False) -> None:
    """Writes the finished days' counts to the log, each day once (agent's call 6). A count holds
    a day, a source, a topic, a council and a reason, and nothing about a person."""
    finished = state.counts.take_finished_days(include_today=include_today)
    if finished:
        log.info("problem_report_counts", counts=finished)


class ClosedUntilReportsOpen(APIRoute):
    """Answers 503 before FastAPI reads or parses the body, while the switch is off or the secret
    is unset."""

    def get_route_handler(self) -> Callable[[Request], Coroutine[Any, Any, Response]]:
        handler = super().get_route_handler()

        async def guarded(request: Request) -> Response:
            settings: Settings = request.app.state.settings
            if not settings.report_problem_open or settings.altcha_hmac_secret is None:
                raise Problem(
                    503,
                    type_="https://vestagraph.com/problems/not-available-yet",
                    title="Not available yet",
                )
            return await handler(request)

        return guarded


router = APIRouter(
    prefix="/api/report-problem", tags=["report"], route_class=ClosedUntilReportsOpen
)

_NOT_OPEN = {
    "description": "Reports are not open yet (title: Not available yet).",
    "content": {MEDIA_TYPE: {"schema": problem_schema(ProblemDetails)}},
}


@router.get("/challenge", response_model=ChallengeResponse, responses={503: _NOT_OPEN})
async def challenge(request: Request) -> dict[str, Any]:
    settings: Settings = request.app.state.settings
    state: ReportState = request.app.state.reports
    assert settings.altcha_hmac_secret is not None  # noqa: S101 - the route is closed without it
    created = create_challenge(
        ALGORITHM,
        settings.report_problem_cost,
        expires_at=int(state.clock().timestamp()) + CHALLENGE_SECONDS,
        hmac_secret=settings.altcha_hmac_secret.get_secret_value(),
    )
    result: dict[str, Any] = created.to_dict()
    return result


def _not_accepted() -> Problem:
    # One answer for a failed bot check, a used proof and a failed record check: no detail.
    return Problem(
        400,
        type_="https://vestagraph.com/problems/report-not-accepted",
        title="Report not accepted",
    )


def _too_many(settings: Settings) -> Problem:
    return Problem(
        429,
        type_="https://vestagraph.com/problems/too-many-reports",
        title="Too many reports",
        headers={"Retry-After": str(settings.report_problem_window_seconds)},
    )


def _proof_signature(proof: str, secret: str, cost: int) -> tuple[str, float | None] | None:
    """The challenge signature and expiry of a proof that verifies and is one of ours (our
    algorithm and cost), otherwise None. Nothing the client sends can make this raise. It does
    the proof-of-work check, so it runs in a worker thread."""
    try:
        payload = Payload.from_base64(proof)
        result = verify_solution(payload, secret)
    except ValueError, TypeError, KeyError, AttributeError, RecursionError:
        return None
    signature = payload.challenge.signature
    if not result.verified or not signature:
        return None
    parameters = payload.challenge.parameters
    if parameters.algorithm != ALGORITHM or parameters.cost != cost:
        return None
    expires_at = parameters.expires_at
    return signature, float(expires_at) if isinstance(expires_at, int | float) else None


@router.post(
    "",
    status_code=204,
    response_class=Response,
    responses={
        400: {
            "description": (
                "Not accepted: the bot check failed, the proof was used before, or the report "
                "names something our data does not hold (title: Report not accepted)."
            ),
            "content": {MEDIA_TYPE: {"schema": problem_schema(ProblemDetails)}},
        },
        422: {
            "description": "The request is not valid: says where and why, never the value.",
            "content": {MEDIA_TYPE: {"schema": problem_schema(ValidationProblem)}},
        },
        429: {
            "description": "The overall cap is reached (title: Too many reports).",
            "headers": {
                "Retry-After": {
                    "description": "Seconds to wait: the length of the cap's window.",
                    "schema": {"type": "string"},
                }
            },
            "content": {MEDIA_TYPE: {"schema": problem_schema(ProblemDetails)}},
        },
        503: _NOT_OPEN,
    },
)
async def report_problem(body: ReportRequest, request: Request) -> Response:
    settings: Settings = request.app.state.settings
    state: ReportState = request.app.state.reports
    secret = settings.altcha_hmac_secret
    assert secret is not None  # noqa: S101 - the route is closed without it
    if not state.cap.has_room():  # a cheap early refusal
        raise _too_many(settings)
    # The proof check is the only `await`: it runs in a worker thread so it does not stop the
    # server. Everything after it (cap, used proof, count) has no `await`, so no other request
    # runs in between (the API runs as one process).
    proof = await run_in_threadpool(
        _proof_signature, body.altcha, secret.get_secret_value(), settings.report_problem_cost
    )
    if proof is None:
        raise _not_accepted()
    if not state.cap.has_room():  # others may have used the room while this one was checked
        raise _too_many(settings)
    signature, expires_at = proof
    now = state.clock().timestamp()
    expiry = expires_at if expires_at else now + CHALLENGE_SECONDS
    # The bot check read the expiry a moment ago, and the used-proof store drops a signature once
    # it has expired. Checking the expiry again on the store's clock closes the gap between the two:
    # a replay checked just before the expiry cannot reach the store just after it and pass as new.
    if expiry <= now or not state.proofs.use(signature, expiry):
        raise _not_accepted()
    state.cap.record()
    key = ReportKey(body.source, body.topic, body.record_id, body.council)
    if key not in state.index:
        raise _not_accepted()
    state.counts.add(key, body.reason)
    log_counts(state)
    return Response(status_code=204)
