"""The FastAPI app. uvicorn runs it with --factory (no app is built at import).

create_app builds a fresh app (tests build one per test); resources that live as long as the
process are opened and closed in lifespan.
"""

from __future__ import annotations

from collections.abc import AsyncIterator, Callable, MutableMapping
from contextlib import asynccontextmanager
from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.telemetry import TelemetryConfig
from sqlalchemy.engine import Engine
from vestagraph_area_read.counter import DailyNoDataCounter
from vestagraph_area_read.database_store import DatabaseAreaStore
from vestagraph_area_read.reference import load_reference
from vestagraph_area_read.sample_store import SampleAreaStore
from vestagraph_area_read.state import StateFile
from vestagraph_area_read.store import AreaStore

from vestagraph_api import area, health, report_problem
from vestagraph_api.area_database import build_engine, connection_factory
from vestagraph_api.limits import BodyLimit, SecurityHeaders
from vestagraph_api.log import REQUEST_ID_HEADER, configure_logging, log, request_context
from vestagraph_api.problems import UnhandledErrors, install_problem_handlers
from vestagraph_api.settings import Settings, get_settings


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings: Settings = app.state.settings
    sample = SampleAreaStore(settings.fixtures_dir)
    engine: Engine | None = None
    counter: DailyNoDataCounter | None = None
    store: AreaStore = sample
    if settings.area_data_source == "database":
        if settings.area_reader_database_url is None:
            # Stop at start rather than answer from the wrong source.
            raise RuntimeError(
                "AREA_DATA_SOURCE=database needs the read-only role's connection string "
                "(the secret file /run/secrets/area_reader_database_url)"
            )
        engine = build_engine(settings.area_reader_database_url)
        counter = DailyNoDataCounter(lambda: app.state.clock().date())
        states = StateFile(settings.data_state_file)
        if states() is None:
            # Not fatal (every topic then reads "Not known right now", rule 7), but said once:
            # `/healthz/data`, which alerts on this, comes with R13.
            log.warning("area_state_file_unreadable")
        store = DatabaseAreaStore(
            connection_factory(engine),
            reference=load_reference(settings.fixtures_dir),
            states=states,
            counter=counter,
        )
    app.state.area_engine = engine
    app.state.area_store = store
    # The report-a-problem index still reads the sample data's registry and records.
    app.state.area = sample.data
    app.state.reports = report_problem.build_state(
        app.state.settings, app.state.area, app.state.clock
    )
    try:
        yield
    finally:
        if engine is not None:
            engine.dispose()
    # The open day's counts would be lost with the process, so they go to the log now.
    if counter is not None:
        counter.flush(include_today=True)
    report_problem.log_counts(app.state.reports, include_today=True)


def _not_health(scope: MutableMapping[str, Any]) -> bool:
    # Probes hit the health routes every few seconds; their spans would drown the real traffic.
    path = str(scope.get("path", ""))
    return path == "/healthz" or path.startswith("/health/")


# Always off, whatever the environment says (an explicit value beats FASTAPI_OTEL_AUTO_CONFIGURE):
# exported spans carry the URL path and query, and no request data may leave the process (0014).
TELEMETRY: TelemetryConfig = {"auto_configure": False, "exclude": _not_health}


def _london_now() -> datetime:
    return datetime.now(ZoneInfo("Europe/London"))


def create_app(
    settings: Settings | None = None, clock: Callable[[], datetime] | None = None
) -> FastAPI:
    """``clock`` (an aware datetime) is for tests: the report counts take their day from it."""
    settings = settings or get_settings()
    configure_logging(settings)
    docs = settings.docs_on
    app = FastAPI(
        title="Vestagraph API",
        version="0.1.0",
        lifespan=lifespan,
        docs_url="/docs" if docs else None,
        redoc_url=None,
        openapi_url="/openapi.json",
        telemetry=TELEMETRY,
    )
    app.state.settings = settings
    app.state.clock = clock or _london_now
    app.state.readiness_checks = {}
    install_problem_handlers(app)
    # Registered before request_context, which therefore wraps it: a 413 still gets an access line.
    app.add_middleware(BodyLimit, max_bytes=settings.max_request_bytes)
    app.middleware("http")(request_context)
    # Outside request_context (so it knows the request id), inside CORS and the headers (so an
    # unexpected 500 still carries them).
    app.add_middleware(UnhandledErrors)
    # Outermost, in this order: hosts are checked first, then CORS answers preflights.
    app.add_middleware(SecurityHeaders)
    if settings.cors_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_origins,
            allow_credentials=False,
            allow_methods=["*"],
            allow_headers=["*"],
            expose_headers=[REQUEST_ID_HEADER, "Retry-After"],
        )
    if settings.allowed_hosts != ["*"]:
        app.add_middleware(TrustedHostMiddleware, allowed_hosts=settings.allowed_hosts)
    app.include_router(health.router)
    app.include_router(health.root_router)
    app.include_router(area.router)
    app.include_router(report_problem.router)
    return app
