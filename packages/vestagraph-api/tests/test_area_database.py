"""POST /api/area-check on the database source (batch 3, R7), against the pipeline's PostGIS test
database with the synthetic postcode directory and synthetic batch 2 rows, connecting as the real
read-only role `vestagraph_area_reader` (a password is set for it in the test).

Covers the engine's settings (a busy pool, a connect timeout, a dead pooled connection), the plain
`def` route, and an answer that validates against the committed `openapi.json`.
"""

from __future__ import annotations

import asyncio
import inspect
import json
import socket
import time
from collections.abc import AsyncIterator, Iterator
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

import httpx
import jsonschema
import pytest
from area_read_topics_support import (
    REGISTER_FILE,
    load_batch_2,
    load_places,
    school_row,
    stop_row,
)
from asgi_lifespan import LifespanManager
from fastapi import FastAPI
from pydantic import SecretStr
from sqlalchemy.engine import make_url
from vestagraph_api import area, area_database
from vestagraph_api.main import create_app
from vestagraph_api.settings import Settings
from vestagraph_area_read import store as area_store
from vestagraph_pipeline.freshness import source_states, write_state_file
from vestagraph_pipeline.identifiers import AREA_READER_ROLE
from vestagraph_pipeline.register import load_register

pytestmark = pytest.mark.anyio

PACKAGE = Path(__file__).resolve().parents[1]
LOOKUP_UNAVAILABLE = "https://vestagraph.com/problems/postcode-lookup-unavailable"
_PASSWORD = "area_reader_test"  # noqa: S105  # a throwaway role password on a throwaway database


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


@pytest.fixture
def reader_url(conn: Any, psycopg_url: str) -> Iterator[str]:
    """The test database's URL for the read-only role, with a password set for the test."""
    conn.execute(f"ALTER ROLE {AREA_READER_ROLE} PASSWORD '{_PASSWORD}'")
    try:
        yield (
            make_url(psycopg_url)
            .set(username=AREA_READER_ROLE, password=_PASSWORD)
            .render_as_string(hide_password=False)
        )
    finally:
        conn.execute(f"ALTER ROLE {AREA_READER_ROLE} PASSWORD NULL")


def _state_file(conn: Any, directory: Path) -> Path:
    """The state file the pipeline writes after a run, for every live source (R8)."""
    path = directory / "data-state.json"
    write_state_file(path, source_states(conn, load_register(REGISTER_FILE), datetime.now(UTC)))
    return path


def _app(url: str, state_file: Path | None = None) -> FastAPI:
    return create_app(
        Settings(
            _env_file=None,
            app_env="test",
            area_check_open=True,
            area_data_source="database",
            area_reader_database_url=SecretStr(url),
            data_state_file=state_file,
        )
    )


@pytest.fixture
async def client(
    loaded: Any, tmp_path: Path, reader_url: str
) -> AsyncIterator[tuple[httpx.AsyncClient, FastAPI]]:
    load_batch_2(loaded, tmp_path)
    app = _app(reader_url, _state_file(loaded, tmp_path))
    async with LifespanManager(app) as manager:
        transport = httpx.ASGITransport(app=manager.app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as http:
            yield http, app


async def _post(http: httpx.AsyncClient, postcode: str = "NB1 4XY") -> httpx.Response:
    return await http.post("/api/area-check", json={"postcode": postcode})


async def test_found_answer_validates_against_openapi(
    client: tuple[httpx.AsyncClient, FastAPI],
) -> None:
    """The route answers from the live editions as the read-only role, and the whole body is a
    `Found` of the committed contract (`openapi.json`), with `place` and `sources` required."""
    http, _ = client
    response = await _post(http, " nb1  4xy")
    assert response.status_code == 200
    body = response.json()
    assert body["state"] == "found"
    assert body["postcode"] == "NB1 4XY"
    assert body["place"] == {
        "name": "Northbridge",
        "council": {"code": "E06999001", "name": "Northbridge"},
    }
    assert body["result"]["crossesBorder"] is True
    openapi = json.loads((PACKAGE / "openapi.json").read_text(encoding="utf-8"))
    found = openapi["components"]["schemas"]["Found"]
    assert {"place", "sources"} <= set(found["required"])
    jsonschema.Draft202012Validator(
        {"$ref": "#/components/schemas/Found", "components": openapi["components"]}
    ).validate(body)


async def test_place_exactly_at_the_postcode_point_is_0_m_and_passes_the_contract(
    loaded: Any, tmp_path: Path, reader_url: str
) -> None:
    """#670: a stop and a school exactly on the postcode's grid point are 0 m away (the straight
    line between two equal points is 0; the exact distance is rounded to whole metres, 0 included).
    The contract refused 0 for these topics before; the whole answer now validates against the
    committed `Found` schema, with each place's `distanceMetres` 0."""
    load_batch_2(loaded, tmp_path)
    load_places(
        loaded, tmp_path, "naptan-stops", [stop_row("490000001A", 0, 0)], date(2026, 12, 14)
    )
    load_places(loaded, tmp_path, "dfe-schools", [school_row("900001", 0, 0)])
    app = _app(reader_url, _state_file(loaded, tmp_path))
    async with LifespanManager(app) as manager:
        transport = httpx.ASGITransport(app=manager.app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as http:
            response = await _post(http)
    assert response.status_code == 200
    body = response.json()
    places = [r for r in body["records"] if r["topic"] in ("transport-stop", "school")]
    # The route reads the real clock and the editions are loaded at a fixed date (9 Dec 2026), so
    # the 3-day schools source may read late (`stale`, DA-54) by the time this runs: statuses
    # depend on the real clock. This test is the contract check; the area-read test
    # `test_found_places_at_the_postcode_point_are_recorded_at_0_m` pins `recorded` with the
    # clock fixed. Either way each place holds its value and its 0 m.
    assert [r["status"] in ("recorded", "stale") for r in places] == [True, True]
    assert [r["value"]["distanceMetres"] for r in places] == [0, 0]
    assert body["result"]["heldPlaces"]["count"] == 2
    openapi = json.loads((PACKAGE / "openapi.json").read_text(encoding="utf-8"))
    jsonschema.Draft202012Validator(
        {"$ref": "#/components/schemas/Found", "components": openapi["components"]}
    ).validate(body)


async def test_database_source_other_answers_through_the_role(
    client: tuple[httpx.AsyncClient, FastAPI],
) -> None:
    http, _ = client
    assert (await _post(http, "NB1 9ZZ")).json() == {"state": "notFound"}
    assert (await _post(http, "NB6 1AA")).json() == {"state": "notCovered", "nation": "wales"}
    assert (await _post(http, "NB2 1AA")).json() == {"state": "retired", "retiredOn": "2020-03"}


def test_area_check_route_is_a_plain_def() -> None:
    """A plain `def` runs in FastAPI's thread pool, so a slow database read never blocks the
    event loop."""
    assert not inspect.iscoroutinefunction(area.area_check)


async def test_area_check_pool_busy_503_lookup_unavailable(
    client: tuple[httpx.AsyncClient, FastAPI], caplog: pytest.LogCaptureFixture
) -> None:
    """The pool holds three connections and waits one second: with all three checked out, the next
    check gets the 503 `postcode-lookup-unavailable` (a SQLAlchemy pool timeout), not a 500."""
    http, app = client
    engine = app.state.area_engine
    held = [engine.raw_connection() for _ in range(3)]
    try:
        caplog.set_level("DEBUG")
        started = time.monotonic()
        response = await _post(http)
        waited = time.monotonic() - started
    finally:
        for connection in held:
            connection.close()
    assert response.status_code == 503
    assert response.json()["type"] == LOOKUP_UNAVAILABLE
    assert 0.9 <= waited < 4
    assert "NB1" not in response.text + caplog.text
    # The pool is usable again once the connections are back.
    assert (await _post(http)).status_code == 200


async def test_area_check_connect_timeout_503_lookup_unavailable(
    loaded: Any, reader_url: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A server that accepts the connection and never answers: libpq's connect timeout ends the
    wait, and the check answers 503 `postcode-lookup-unavailable`."""
    monkeypatch.setattr(area_database, "CONNECT_TIMEOUT_SECONDS", 1)
    with socket.socket() as silent:
        silent.bind(("127.0.0.1", 0))
        silent.listen()
        port = silent.getsockname()[1]
        url = make_url(reader_url).set(host="127.0.0.1", port=port).render_as_string(False)
        app = _app(url)
        async with LifespanManager(app) as manager:
            transport = httpx.ASGITransport(app=manager.app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as http:
                started = time.monotonic()
                response = await _post(http)
                waited = time.monotonic() - started
    assert response.status_code == 503
    assert response.json()["type"] == LOOKUP_UNAVAILABLE
    assert waited < 4
    assert "NB1" not in response.text


async def test_area_check_wrong_password_503_lookup_unavailable(
    loaded: Any, reader_url: str
) -> None:
    """Any connection error from the pool, not only a timeout, is the 503."""
    url = make_url(reader_url).set(password="not-the-password").render_as_string(False)  # noqa: S106
    app = _app(url)
    async with LifespanManager(app) as manager:
        transport = httpx.ASGITransport(app=manager.app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as http:
            response = await _post(http)
    assert response.status_code == 503
    assert response.json()["type"] == LOOKUP_UNAVAILABLE
    assert "not-the-password" not in response.text


async def test_area_check_dead_pooled_connection_replaced(
    client: tuple[httpx.AsyncClient, FastAPI], conn: Any
) -> None:
    """Neon closes idle connections while the service sleeps. The pool's pre-ping finds the dead
    one at checkout and opens a fresh one, so the next check still answers."""
    http, _ = client
    assert (await _post(http)).status_code == 200  # one pooled connection now exists
    ended = conn.execute(
        "SELECT count(pg_terminate_backend(pid)) FROM pg_stat_activity WHERE usename = %s",
        (AREA_READER_ROLE,),
    ).fetchone()
    assert ended == (1,)
    response = await _post(http)
    assert response.status_code == 200
    assert response.json()["state"] == "found"


async def test_healthz_answers_while_area_check_slow() -> None:
    """The route is a plain `def`, so a check that takes 1.5 seconds runs in the thread pool and
    /healthz answers at once."""

    class _Slow:
        def check(self, typed: str) -> Any:
            time.sleep(1.5)
            return area_store.NotFound()

    app = create_app(Settings(_env_file=None, app_env="test", area_check_open=True))
    async with LifespanManager(app) as manager:
        app.state.area_store = _Slow()
        transport = httpx.ASGITransport(app=manager.app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as http:
            started = time.monotonic()
            check = asyncio.create_task(_post(http))
            await asyncio.sleep(0.2)  # the check is running
            health = await http.get("/healthz")
            health_took = time.monotonic() - started
            answer = await check
            check_took = time.monotonic() - started
    assert health.status_code == 200
    assert health_took < 1.0
    assert check_took >= 1.5
    assert answer.json() == {"state": "notFound"}


async def test_area_check_error_building_the_answer_503_without_postcode_or_record_id(
    client: tuple[httpx.AsyncClient, FastAPI],
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    caplog: pytest.LogCaptureFixture,
) -> None:
    """Review I2: an error after the lookup (here the record reader, whose own messages carry the
    record id and so the postcode) is the fixed 503, and neither the response nor any log line
    holds the postcode or a record id built from it."""
    from vestagraph_area.records import InvalidAreaDataError
    from vestagraph_area_read import database_store

    def broken(raw: dict[str, Any]) -> Any:
        raise InvalidAreaDataError(f"record '{raw['id']}': a broken record")

    monkeypatch.setattr(database_store, "area_record", broken)
    http, _ = client
    caplog.set_level("DEBUG")
    response = await _post(http)
    assert response.status_code == 503
    assert response.json()["type"] == LOOKUP_UNAVAILABLE
    logged = capsys.readouterr().out + caplog.text
    assert "/api/area-check" in logged  # the access line is there: the capture works
    # One fixed event with the exception's class name: no message, no traceback (review N4).
    assert "area_check_failed kind=InvalidAreaDataError" in logged
    assert "Traceback" not in logged
    assert "a broken record" not in logged
    for text in (response.text, logged):
        assert "NB1" not in text
        assert "4XY" not in text
        assert "AREA-" not in text
