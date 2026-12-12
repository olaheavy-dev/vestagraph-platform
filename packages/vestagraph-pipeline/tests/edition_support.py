"""Helpers for the edition and check tests: a migrated database and small sources."""

from collections.abc import Iterator
from typing import Any

import psycopg
import pytest
from sqlalchemy.engine import make_url
from vestagraph_pipeline.db import engine_from_url
from vestagraph_pipeline.migrate import upgrade
from vestagraph_pipeline.register import FieldSpec, SourceRecord

SOURCE = "test-source"


@pytest.fixture
def psycopg_url(database_url: str) -> str:
    """The migrated test database as a plain psycopg URL."""
    engine = engine_from_url(database_url)
    upgrade(engine)
    engine.dispose()
    return make_url(database_url).set(drivername="postgresql").render_as_string(hide_password=False)


@pytest.fixture
def conn(psycopg_url: str) -> Iterator[psycopg.Connection[Any]]:
    with psycopg.connect(psycopg_url, autocommit=True) as connection:
        yield connection


def record(
    fields: tuple[FieldSpec, ...] | None = (FieldSpec("code", "string"),),
    *,
    big: bool = False,
    empty_ok: bool = False,
    limit: float | None = 0.2,
    source: str = SOURCE,
) -> SourceRecord:
    return SourceRecord(
        id=source,
        name="Test source",
        status="cleared",
        feature_switch=f"source:{source}",
        cadence="monthly",
        allowed_age="P45D",
        big_source=big,
        empty_is_valid=empty_ok,
        row_change_limit=limit,
        fields=fields,
    )
