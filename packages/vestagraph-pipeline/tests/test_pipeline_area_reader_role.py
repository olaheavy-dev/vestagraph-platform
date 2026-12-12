"""The read-only role the API's area check connects as (batch 3, R7; migration 0002).

The tests act as the role with `SET ROLE` from the test database's administrator, which checks
what the role is granted. (The role has no password, so these tests do not log in as it; the API's
tests do, with a password set for the test.) `SET ROLE` does not apply the role's own settings,
so `default_transaction_read_only` is checked in `pg_roles`.
"""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager
from typing import Any

import psycopg
import pytest
from edition_support import SOURCE, record
from vestagraph_pipeline.checks import run_checks
from vestagraph_pipeline.editions import load_candidate, switch_live
from vestagraph_pipeline.identifiers import AREA_READER_ROLE

Conn = psycopg.Connection[Any]


@contextmanager
def _as_reader(conn: Conn) -> Iterator[None]:
    conn.execute(f"SET ROLE {AREA_READER_ROLE}")
    try:
        yield
    finally:
        conn.execute("RESET ROLE")


def _live(conn: Conn) -> int:
    edition = load_candidate(conn, SOURCE, [("a",)], ("code",), "a" * 64, None, "run-1")
    assert all(r.passed for r in run_checks(conn, SOURCE, edition, record()))
    switch_live(conn, SOURCE, edition, big_source=False)
    return edition


def test_reader_role_created_login_read_only_by_default(conn: Conn) -> None:
    row = conn.execute(
        "SELECT a.rolcanlogin, a.rolsuper, a.rolcreatedb, a.rolcreaterole, a.rolpassword IS NULL, "
        "r.rolconfig FROM pg_roles r JOIN pg_authid a ON a.oid = r.oid WHERE r.rolname = %s",
        (AREA_READER_ROLE,),
    ).fetchone()
    assert row is not None
    can_login, superuser, create_db, create_role, no_password, config = row
    assert (can_login, superuser, create_db, create_role) == (True, False, False, False)
    assert no_password is True  # the founder sets the password in Neon, never in a migration
    assert "default_transaction_read_only=on" in config


def test_reader_role_cannot_write(conn: Conn) -> None:
    _live(conn)
    with _as_reader(conn):
        for statement in (
            "INSERT INTO area.editions (source, edition, fetched_at, raw_sha256, checks, status) "
            "VALUES ('x', 1, now(), 'x', '[]'::jsonb, 'live')",
            "UPDATE area.editions SET status = 'failed'",
            "DELETE FROM area.editions",
            "UPDATE area.test_source_current SET code = 'x'",
            "CREATE TABLE area.reader_made_this (a integer)",
            "TRUNCATE area.editions",
        ):
            with pytest.raises(psycopg.errors.InsufficientPrivilege):
                conn.execute(statement)


def test_reader_role_cannot_read_personal_schema(conn: Conn) -> None:
    conn.execute("CREATE SCHEMA personal")
    conn.execute("CREATE TABLE personal.people (name text)")
    conn.execute("INSERT INTO personal.people VALUES ('synthetic')")
    with _as_reader(conn):
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            conn.execute("SELECT * FROM personal.people")
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            conn.execute("CREATE TABLE personal.reader_made_this (a integer)")


def test_reader_role_reads_editions_and_views_only(conn: Conn) -> None:
    edition = _live(conn)
    with _as_reader(conn):
        assert conn.execute("SELECT count(*) FROM area.editions").fetchone() == (1,)
        assert conn.execute("SELECT edition, code FROM area.test_source_current").fetchall() == [
            (edition, "a")
        ]
        # Not the edition table behind the view, not the bookkeeping of the pipeline's runs.
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            conn.execute(f"SELECT * FROM area.test_source_e{edition}")  # noqa: S608
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            conn.execute("SELECT * FROM area.source_state")


def test_reader_role_can_read_view_after_switch(conn: Conn) -> None:
    """A switch drops and makes the view again, which loses its grants; the pipeline gives the
    role its `SELECT` again in the switch's own transaction (B2-3 review)."""
    first = _live(conn)
    with _as_reader(conn):
        assert conn.execute("SELECT edition FROM area.test_source_current").fetchone() == (first,)
    second = load_candidate(conn, SOURCE, [("b",)], ("code",), "b" * 64, None, "run-2")
    assert all(r.passed for r in run_checks(conn, SOURCE, second, record()))
    switch_live(conn, SOURCE, second, big_source=False)
    with _as_reader(conn):
        assert conn.execute("SELECT edition, code FROM area.test_source_current").fetchall() == [
            (second, "b")
        ]
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            conn.execute(f"SELECT * FROM area.test_source_e{second}")  # noqa: S608
