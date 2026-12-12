"""The area check's one database engine (batch 3, R7): a small SQLAlchemy pool over the read-only
role's connection string.

Settings follow the official documentation for `create_engine` and the connection pool
(https://docs.sqlalchemy.org/en/21/core/engines.html and
https://docs.sqlalchemy.org/en/21/core/pooling.html):

- `hide_parameters=True`: SQL parameters (the typed postcode) are never put in a log line or an
  exception message by SQLAlchemy;
- `pool_size=3`, `max_overflow=0`: at most three connections, because the route is a plain `def`
  that runs in FastAPI's thread pool and Neon's pooler has its own limit;
- `pool_timeout=1`: a request waits at most one second for a free connection, then gets the
  503 `postcode-lookup-unavailable` rather than queueing behind slow checks;
- `pool_pre_ping=True`: a pooled connection that Neon closed while the service slept is tested at
  checkout and replaced;
- `connect_args={"connect_timeout": CONNECT_TIMEOUT_SECONDS}`: libpq's own limit on opening a
  connection.

The store itself takes psycopg connections, so `connect` hands it the driver connection of a pooled
one and gives it back to the pool on exit (its rollback leaves nothing open). A pool timeout or any
other SQLAlchemy error becomes the fixed-message `PostcodeLookupFailed` from outside the `except`
block, so no cause, context or parameter reaches a log or a response (decisions 0014 and 0046).
"""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager
from typing import Any

import psycopg
from pydantic import SecretStr
from sqlalchemy import create_engine
from sqlalchemy.engine import Engine, make_url
from sqlalchemy.exc import SQLAlchemyError
from vestagraph_area_read.database_store import ConnectionFactory
from vestagraph_area_read.postcodes import PostcodeLookupFailed

CONNECT_TIMEOUT_SECONDS = 5


def build_engine(connection_string: SecretStr) -> Engine:
    """One engine for the process. The string is a `postgresql://` URL for the read-only role."""
    url = make_url(connection_string.get_secret_value())
    if url.drivername in ("postgres", "postgresql"):
        url = url.set(drivername="postgresql+psycopg")
    return create_engine(
        url,
        hide_parameters=True,
        pool_size=3,
        max_overflow=0,
        pool_timeout=1,
        pool_pre_ping=True,
        connect_args={"connect_timeout": CONNECT_TIMEOUT_SECONDS},
    )


def connection_factory(engine: Engine) -> ConnectionFactory:
    @contextmanager
    def connect() -> Iterator[psycopg.Connection[Any]]:
        failed = False
        pooled: Any = None
        try:
            pooled = engine.raw_connection()
        except SQLAlchemyError, psycopg.Error:
            failed = True
        if failed or pooled is None:
            raise PostcodeLookupFailed("postcode lookup failed")
        try:
            driver: psycopg.Connection[Any] = pooled.driver_connection
            yield driver
        finally:
            pooled.close()  # back to the pool, after a rollback

    return connect
