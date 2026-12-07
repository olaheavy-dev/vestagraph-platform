"""GET /api/report-problem/challenge and POST /api/report-problem (BE-50, REPORT-13, REPORT-19,
REPORT-20, REPORT-31): the closed switch, the bot check, the record check, the overall cap and the
counts. Proofs are made here with ``create_challenge`` (cost 10, signed with the test key) so a
test does not wait for the real cost of 5,000; one test solves the challenge the API itself gives.

The shared vector in ``frontend/src/lib/report/altcha-vector.test-data.json`` was made once with
``create_challenge("PBKDF2/SHA-256", 10, hmac_secret=secret)`` and ``solve_challenge`` from the
``altcha`` package (solution time left out) and saved as ``secret``, ``challenge``, ``solution``
and ``payload`` (``Payload(...).to_base64()``). The web app's test solves the same challenge in the
browser's way and must get the same solution, so the two implementations cannot drift.
"""

from __future__ import annotations

import base64
import json
import time
from collections.abc import AsyncIterator
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

import anyio
import httpx
import pytest
import structlog
from altcha import Challenge, Payload, create_challenge, solve_challenge, verify_solution
from asgi_lifespan import LifespanManager
from fastapi import FastAPI
from jsonschema import Draft202012Validator
from pydantic import ValidationError
from referencing import Registry, Resource
from referencing.jsonschema import DRAFT202012
from vestagraph_api.main import create_app
from vestagraph_api.report_problem import ReportRequest
from vestagraph_api.settings import Settings

pytestmark = pytest.mark.anyio

FIXTURES = Path(__file__).resolve().parents[2] / "fixtures"
VECTOR = (
    Path(__file__).resolve().parents[3] / "frontend/src/lib/report/altcha-vector.test-data.json"
)
SECRET = "test-only-key-for-report-tests-00000001"  # noqa: S105 - a test-only key
OTHER_SECRET = "another-servers-key-for-tests-0000002"  # noqa: S105 - a test-only key
LONDON = ZoneInfo("Europe/London")
NB1_COUNCIL = "E06999001"
GOOD: dict[str, Any] = {
    "source": "naptan",
    "topic": "getting-around",
    "recordId": None,
    "council": NB1_COUNCIL,
    "reason": "out-of-date",
}


class Clock:
    """Starts at the real time (altcha checks expiry against the real clock) and stands still
    until the test moves it."""

    def __init__(self) -> None:
        self.now = datetime.now(LONDON)

    def __call__(self) -> datetime:
        return self.now


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


@pytest.fixture
def clock() -> Clock:
    return Clock()


def _settings(**changes: Any) -> Settings:
    values: dict[str, Any] = {
        "app_env": "test",
        "area_check_open": True,
        "report_problem_open": True,
        "report_problem_cost": 10,  # tests sign cheap proofs; the real cost is 5,000
        "altcha_hmac_secret": SECRET,
        **changes,
    }
    return Settings(_env_file=None, **values)


async def _serve(app: FastAPI) -> AsyncIterator[httpx.AsyncClient]:
    async with LifespanManager(app) as manager:
        transport = httpx.ASGITransport(app=manager.app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            yield client


@pytest.fixture
async def app(clock: Clock) -> FastAPI:
    return create_app(_settings(), clock=clock)


@pytest.fixture
async def client(app: FastAPI) -> AsyncIterator[httpx.AsyncClient]:
    async for client in _serve(app):
        yield client


# Long enough for the tests that move the app's clock forward (a day at most): the API checks the
# expiry on the real clock (altcha) and again on its own.
PROOF_SECONDS = 3 * 24 * 3600


def _proof(
    secret: str = SECRET, expires_in: int | None = PROOF_SECONDS, cost: int = 10, sign: bool = True
) -> str:
    """A solved proof as the web app sends it (base64 of challenge and solution)."""
    expires_at = int(time.time()) + expires_in if expires_in is not None else None
    challenge = create_challenge(
        "PBKDF2/SHA-256", cost, expires_at=expires_at, hmac_secret=secret if sign else None
    )
    solution = solve_challenge(challenge)
    assert solution is not None
    return Payload(challenge, solution).to_base64()


def _body(**changes: Any) -> dict[str, Any]:
    return {**GOOD, "altcha": _proof(), **changes}


def _counts(app: FastAPI) -> list[dict[str, object]]:
    return app.state.reports.counts.export()  # type: ignore[no-any-return]


# ---- closed until open (REPORT-17) ----


@pytest.mark.parametrize("path", ["/api/report-problem/challenge", "/api/report-problem"])
async def test_report_problem_closed_by_default_answers_503_on_both_routes(path: str) -> None:
    app = create_app(
        Settings(_env_file=None, app_env="test", altcha_hmac_secret=SECRET), clock=Clock()
    )
    async for client in _serve(app):
        response = await (
            client.get(path) if path.endswith("challenge") else client.post(path, content=b"{not")
        )
        assert response.status_code == 503
        assert response.json()["title"] == "Not available yet"


async def test_report_problem_open_without_a_secret_answers_503_on_both_routes() -> None:
    app = create_app(_settings(altcha_hmac_secret=None), clock=Clock())
    async for client in _serve(app):
        assert (await client.get("/api/report-problem/challenge")).status_code == 503
        assert (await client.post("/api/report-problem", json=_body())).status_code == 503


async def test_report_problem_open_without_a_secret_logs_a_warning_at_start() -> None:
    app = create_app(_settings(altcha_hmac_secret=None), clock=Clock())
    with structlog.testing.capture_logs() as logs:
        async for _ in _serve(app):
            pass
    assert [e for e in logs if e["event"] == "report_problem_open_without_secret"]


def test_settings_a_short_secret_is_refused_at_start() -> None:
    with pytest.raises(ValidationError) as caught:
        Settings(_env_file=None, altcha_hmac_secret="too-short")  # noqa: S106 - a test-only value
    assert "too-short" not in str(caught.value)


def test_settings_defaults_are_closed_with_a_cap_of_60_an_hour() -> None:
    settings = Settings(_env_file=None)
    assert settings.report_problem_open is False
    assert settings.altcha_hmac_secret is None
    assert settings.report_problem_limit == 60
    assert settings.report_problem_window_seconds == 3600


@pytest.mark.parametrize("name", ["report_problem_limit", "report_problem_window_seconds"])
def test_settings_a_cap_of_zero_is_refused(name: str) -> None:
    changes: dict[str, Any] = {name: 0}
    with pytest.raises(ValidationError):
        Settings(_env_file=None, **changes)


# ---- the challenge ----


async def test_challenge_gives_a_signed_pbkdf2_challenge_that_expires_in_ten_minutes(
    clock: Clock,
) -> None:
    app = create_app(_settings(report_problem_cost=5000), clock=clock)
    async for client in _serve(app):
        await _check_challenge(client, clock)


async def _check_challenge(client: httpx.AsyncClient, clock: Clock) -> None:
    response = await client.get("/api/report-problem/challenge")
    assert response.status_code == 200
    body = response.json()
    assert body["parameters"]["algorithm"] == "PBKDF2/SHA-256"
    assert body["parameters"]["cost"] == 5000
    assert body["parameters"]["expiresAt"] == int(clock().timestamp()) + 600
    assert body["signature"]
    assert response.headers["cache-control"] == "no-store"


async def test_challenge_given_by_the_api_can_be_solved_and_reported(clock: Clock) -> None:
    app = create_app(_settings(report_problem_cost=5000), clock=clock)
    async for client in _serve(app):
        await _solve_and_report(client, app)


async def _solve_and_report(client: httpx.AsyncClient, app: FastAPI) -> None:
    challenge = Challenge.from_dict((await client.get("/api/report-problem/challenge")).json())
    solution = solve_challenge(challenge)
    assert solution is not None
    response = await client.post(
        "/api/report-problem", json={**GOOD, "altcha": Payload(challenge, solution).to_base64()}
    )
    assert response.status_code == 204
    assert len(_counts(app)) == 1


# ---- a report is counted (REPORT-13, REPORT-21) ----


async def test_report_valid_is_counted_by_day_source_topic_council_and_reason(
    client: httpx.AsyncClient, app: FastAPI, clock: Clock
) -> None:
    response = await client.post("/api/report-problem", json=_body())
    assert response.status_code == 204
    assert response.content == b""
    assert _counts(app) == [
        {
            "date": clock().date().isoformat(),
            "source": "naptan",
            "reason": "out-of-date",
            "count": 1,
            "topic": "getting-around",
            "localAuthority": NB1_COUNCIL,
        }
    ]


async def test_report_without_a_council_for_a_gap_with_no_council_is_counted(
    client: httpx.AsyncClient, app: FastAPI
) -> None:
    # REPORT-11: NB7 1RR's sold price is a gap, and our data holds no council for it.
    body = _body(
        source="hm-land-registry", topic="sold-nearby", council=None, reason="missing-something"
    )
    assert (await client.post("/api/report-problem", json=body)).status_code == 204
    assert "localAuthority" not in _counts(app)[0]


async def test_report_counts_validate_against_the_counts_schema(
    client: httpx.AsyncClient, app: FastAPI
) -> None:
    await client.post("/api/report-problem", json=_body())
    registry: Registry[Any] = Registry()
    for path in (FIXTURES / "schema").glob("*.schema.json"):
        document = json.loads(path.read_text(encoding="utf-8"))
        registry = registry.with_resource(
            document["$id"], Resource.from_contents(document, DRAFT202012)
        )
    Draft202012Validator(
        {"$ref": "https://vestagraph.invalid/schema/problem-report-counts.schema.json"},
        registry=registry,
    ).validate({"retentionDays": 90, "counts": _counts(app)})


# ---- the bot check (Review Focus 5) ----


async def test_report_the_same_proof_twice_is_refused_the_second_time(
    client: httpx.AsyncClient, app: FastAPI
) -> None:
    body = _body()
    assert (await client.post("/api/report-problem", json=body)).status_code == 204
    response = await client.post("/api/report-problem", json=body)
    assert response.status_code == 400
    assert response.json()["title"] == "Report not accepted"
    assert _counts(app)[0]["count"] == 1


async def test_report_a_replay_once_the_store_has_dropped_its_proof_is_refused(
    client: httpx.AsyncClient, app: FastAPI, clock: Clock
) -> None:
    # The store drops a used signature when its challenge expires on the app's clock, while altcha
    # checks the expiry on the real clock a moment earlier; the app's own check closes that gap.
    body = _body(altcha=_proof(expires_in=600))
    assert (await client.post("/api/report-problem", json=body)).status_code == 204
    expires_at = json.loads(base64.b64decode(body["altcha"]))["challenge"]["parameters"][
        "expiresAt"
    ]
    clock.now = datetime.fromtimestamp(expires_at, LONDON)
    response = await client.post("/api/report-problem", json=body)
    assert response.status_code == 400
    assert sum(int(str(count["count"])) for count in _counts(app)) == 1


@pytest.mark.parametrize(
    "proof",
    [
        pytest.param(_proof(secret=OTHER_SECRET), id="another-servers-key"),
        pytest.param(_proof(sign=False), id="unsigned"),
        pytest.param(_proof(expires_in=-10), id="expired"),
        pytest.param("not base64 at all", id="garbage"),
        pytest.param("e30=", id="empty-object"),
    ],
)
async def test_report_a_proof_that_does_not_verify_is_refused_and_nothing_is_counted(
    client: httpx.AsyncClient, app: FastAPI, proof: str
) -> None:
    response = await client.post("/api/report-problem", json=_body(altcha=proof))
    assert response.status_code == 400
    assert response.json()["title"] == "Report not accepted"
    assert _counts(app) == []


async def test_report_a_wrong_solution_is_refused(client: httpx.AsyncClient) -> None:
    payload = json.loads(base64.b64decode(_proof()))  # a good proof, then break its solution
    payload["solution"]["counter"] += 1
    broken = base64.b64encode(json.dumps(payload).encode()).decode()
    assert (await client.post("/api/report-problem", json=_body(altcha=broken))).status_code == 400


# ---- the record check (REPORT-31) ----


@pytest.mark.parametrize(
    "changes",
    [
        pytest.param({"source": "ofcom"}, id="source-for-another-topic"),
        pytest.param({"recordId": "490000077E"}, id="record-id-nothing-carries"),
        pytest.param({"council": "E06999999"}, id="council-our-data-does-not-hold"),
        pytest.param({"topic": "broadband"}, id="topic-with-another-source"),
    ],
)
async def test_report_that_names_something_we_do_not_hold_is_refused_and_not_counted(
    client: httpx.AsyncClient, app: FastAPI, changes: dict[str, Any]
) -> None:
    response = await client.post("/api/report-problem", json=_body(**changes))
    assert response.status_code == 400
    assert response.json()["title"] == "Report not accepted"
    assert _counts(app) == []


# ---- the body schema (422, never echoing a value) ----


@pytest.mark.parametrize(
    "changes",
    [
        pytest.param({"topic": "family-view"}, id="not-a-counted-topic"),
        pytest.param({"reason": "rude-SENTINEL"}, id="unknown-reason"),
        pytest.param({"postcode": "NB1 4XY"}, id="extra-key"),
        pytest.param({"council": "E01999011"}, id="neighbourhood-code"),
        pytest.param({"council": "E00999011"}, id="output-area-code"),
        pytest.param({"source": "made-up-SENTINEL"}, id="unknown-source"),
        pytest.param({"recordId": "NB1-4XY"}, id="record-id-with-a-postcode"),
        pytest.param({"recordId": "A" * 33}, id="record-id-too-long"),
        pytest.param({"altcha": "A" * 4097}, id="proof-too-long"),
    ],
)
async def test_report_that_does_not_match_the_schema_gives_422_with_none_of_the_values(
    client: httpx.AsyncClient, app: FastAPI, changes: dict[str, Any]
) -> None:
    body = _body(**changes)
    response = await client.post("/api/report-problem", json=body)
    assert response.status_code == 422
    for value in body.values():
        if isinstance(value, str) and len(value) > 3:
            assert value not in response.text
    assert _counts(app) == []


@pytest.mark.parametrize("missing", ["source", "topic", "recordId", "council", "reason", "altcha"])
async def test_report_with_a_key_left_out_gives_422(
    client: httpx.AsyncClient, missing: str
) -> None:
    body = _body()
    del body[missing]
    assert (await client.post("/api/report-problem", json=body)).status_code == 422


def test_report_request_literals_equal_the_counts_schema() -> None:
    schema = json.loads(
        (FIXTURES / "schema" / "problem-report-counts.schema.json").read_text(encoding="utf-8")
    )
    defs = schema["$defs"]
    properties = ReportRequest.model_json_schema()["properties"]
    assert set(properties["source"]["enum"]) == set(defs["source"]["enum"])
    assert set(properties["topic"]["enum"]) == set(defs["topicKey"]["enum"])
    assert set(properties["reason"]["enum"]) == set(defs["reason"]["enum"])


# ---- the overall cap (429) ----


async def test_report_over_the_cap_gives_429_with_retry_after_and_a_failed_check_does_not_use_it(
    clock: Clock,
) -> None:
    app = create_app(_settings(report_problem_limit=2), clock=clock)
    async for client in _serve(app):
        post = client.post
        assert (await post("/api/report-problem", json=_body(altcha="garbage"))).status_code == 400
        assert (await post("/api/report-problem", json=_body())).status_code == 204
        assert (await post("/api/report-problem", json=_body())).status_code == 204
        response = await post("/api/report-problem", json=_body())
        assert response.status_code == 429
        assert response.headers["retry-after"] == "3600"
        assert response.json()["title"] == "Too many reports"
        assert _counts(app)[0]["count"] == 2
        clock.now += timedelta(seconds=3601)
        assert (await post("/api/report-problem", json=_body())).status_code == 204


async def test_report_cap_does_not_count_a_replayed_proof(clock: Clock) -> None:
    app = create_app(_settings(report_problem_limit=2), clock=clock)
    async for client in _serve(app):
        body = _body()
        assert (await client.post("/api/report-problem", json=body)).status_code == 204
        assert (await client.post("/api/report-problem", json=body)).status_code == 400
        assert (await client.post("/api/report-problem", json=_body())).status_code == 204


async def test_report_used_proofs_never_outnumber_the_cap(clock: Clock) -> None:
    app = create_app(_settings(report_problem_limit=3), clock=clock)
    async for client in _serve(app):
        for _ in range(8):
            await client.post("/api/report-problem", json=_body())
        assert len(app.state.reports.proofs) == 3


# ---- what is logged (REPORT-20) ----


async def test_report_access_log_holds_the_route_and_status_but_no_body_value(
    client: httpx.AsyncClient, capsys: pytest.CaptureFixture[str], caplog: pytest.LogCaptureFixture
) -> None:
    body = _body()
    await client.post("/api/report-problem", json=body)
    logged = capsys.readouterr().out + caplog.text
    assert "/api/report-problem" in logged
    for value in (body["altcha"], NB1_COUNCIL, "out-of-date", "naptan", "getting-around"):
        assert value not in logged


async def test_report_refused_reports_log_nothing_about_the_report(
    client: httpx.AsyncClient, capsys: pytest.CaptureFixture[str], caplog: pytest.LogCaptureFixture
) -> None:
    body = _body(source="ofcom")
    await client.post("/api/report-problem", json=body)
    logged = capsys.readouterr().out + caplog.text
    assert "problem_report_counts" not in logged
    for value in (body["altcha"], "ofcom", "getting-around"):
        assert value not in logged


# ---- the daily log of counts (agent's call 6) ----


async def test_report_new_day_logs_the_finished_days_counts_once(
    app: FastAPI, clock: Clock
) -> None:
    first_day = clock().date().isoformat()
    async for client in _serve(app):
        await client.post("/api/report-problem", json=_body())
        with structlog.testing.capture_logs() as same_day:
            await client.post("/api/report-problem", json=_body())
        assert not [e for e in same_day if e["event"] == "problem_report_counts"]
        clock.now += timedelta(days=1)
        with structlog.testing.capture_logs() as next_day:
            await client.post("/api/report-problem", json=_body())
        logged = [e for e in next_day if e["event"] == "problem_report_counts"]
        assert len(logged) == 1
        assert [(c["date"], c["count"]) for c in logged[0]["counts"]] == [(first_day, 2)]
        with structlog.testing.capture_logs() as later:
            await client.post("/api/report-problem", json=_body())
        assert not [e for e in later if e["event"] == "problem_report_counts"]


async def test_report_shutdown_logs_the_open_days_counts(app: FastAPI, clock: Clock) -> None:
    with structlog.testing.capture_logs() as logs:
        async for client in _serve(app):
            await client.post("/api/report-problem", json=_body())
    logged = [e for e in logs if e["event"] == "problem_report_counts"]
    assert len(logged) == 1
    assert [(c["date"], c["count"]) for c in logged[0]["counts"]] == [
        (clock().date().isoformat(), 1)
    ]


async def test_report_shutdown_with_no_counts_logs_nothing(app: FastAPI) -> None:
    with structlog.testing.capture_logs() as logs:
        async for _ in _serve(app):
            pass
    assert not [e for e in logs if e["event"] == "problem_report_counts"]


# ---- the shared vector and the contract ----


def test_vector_payload_verifies_with_the_vector_secret() -> None:
    vector = json.loads(VECTOR.read_text(encoding="utf-8"))
    result = verify_solution(vector["payload"], vector["secret"])
    assert result.verified
    decoded = Payload.from_base64(vector["payload"]).to_dict()
    assert decoded["challenge"] == vector["challenge"]
    assert decoded["solution"] == vector["solution"]


async def test_openapi_lists_both_report_paths(client: httpx.AsyncClient) -> None:
    paths = (await client.get("/openapi.json")).json()["paths"]
    assert "get" in paths["/api/report-problem/challenge"]
    post = paths["/api/report-problem"]["post"]
    assert {"204", "400", "422", "429", "503"} <= set(post["responses"])
    assert "Retry-After" in post["responses"]["429"]["headers"]


# ---- the proof must be the one we issue (algorithm and cost are signed, but ours to require) ----


@pytest.mark.parametrize(
    "proof",
    [
        pytest.param(_proof(cost=11), id="cost-lower-than-ours"),
    ],
)
async def test_report_a_signed_proof_with_another_cost_is_refused(
    client: httpx.AsyncClient, app: FastAPI, proof: str
) -> None:
    response = await client.post("/api/report-problem", json=_body(altcha=proof))
    assert response.status_code == 400
    assert response.json()["title"] == "Report not accepted"
    assert _counts(app) == []


async def test_report_a_signed_proof_with_another_algorithm_is_refused(
    client: httpx.AsyncClient, app: FastAPI
) -> None:
    challenge = create_challenge(
        "SHA-256", 10, expires_at=int(time.time()) + 600, hmac_secret=SECRET
    )
    solution = solve_challenge(challenge)
    assert solution is not None
    proof = Payload(challenge, solution).to_base64()
    assert (await client.post("/api/report-problem", json=_body(altcha=proof))).status_code == 400
    assert _counts(app) == []


# ---- verification does not block the server ----


async def test_report_verification_runs_off_the_event_loop(
    client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    from vestagraph_api import report_problem as module

    real = verify_solution

    def slow(*args: Any, **kwargs: Any) -> Any:
        time.sleep(0.5)
        return real(*args, **kwargs)

    monkeypatch.setattr(module, "verify_solution", slow)
    finished: list[str] = []

    async def report() -> None:
        await client.post("/api/report-problem", json=_body())
        finished.append("report")

    async def health() -> None:
        await anyio.sleep(0.1)
        await client.get("/healthz")
        finished.append("health")

    async with anyio.create_task_group() as group:
        group.start_soon(report)
        group.start_soon(health)
    assert finished == ["health", "report"]
