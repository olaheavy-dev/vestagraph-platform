import threading
import uuid

import psycopg
import pytest
from psycopg import sql
from sqlalchemy import MetaData, inspect, text
from sqlalchemy.engine import Engine, make_url
from vestagraph_pipeline.db import engine_from_url
from vestagraph_pipeline.migrate import MIGRATION_LOCK_NAME, _config, downgrade, upgrade


def _tables(engine: Engine, schema: str) -> set[str]:
    return set(inspect(engine).get_table_names(schema=schema))


def test_migrations_upgrade_head_tables_created(database_url: str) -> None:
    engine = engine_from_url(database_url)
    upgrade(engine)
    assert _tables(engine, "area") == {"editions", "source_state", "alembic_version"}
    with engine.connect() as connection:
        extensions = set(connection.execute(text("SELECT extname FROM pg_extension")).scalars())
        constraint = connection.execute(
            text(
                "SELECT pg_get_constraintdef(oid) FROM pg_constraint "
                "WHERE conrelid = 'area.editions'::regclass AND contype = 'c'"
            )
        ).scalar_one()
    assert "postgis" in extensions
    for status in ("candidate", "live", "failed", "retired", "rejected"):
        assert status in constraint
    columns = {c["name"]: c for c in inspect(engine).get_columns("editions", schema="area")}
    assert list(columns) == [
        "source",
        "edition",
        "fetched_at",
        "publisher_date",
        "row_count",
        "raw_sha256",
        "run_ref",
        "checks",
        "status",
    ]
    assert columns["publisher_date"]["nullable"] is True
    assert columns["raw_sha256"]["nullable"] is False
    assert inspect(engine).get_pk_constraint("editions", schema="area")["constrained_columns"] == [
        "source",
        "edition",
    ]
    state = {c["name"]: c for c in inspect(engine).get_columns("source_state", schema="area")}
    assert list(state) == ["source", "last_confirmed_at", "last_run_ok", "last_failure"]
    engine.dispose()


def test_migrations_upgrade_twice_nothing_changes(database_url: str) -> None:
    engine = engine_from_url(database_url)
    upgrade(engine)
    upgrade(engine)
    assert _tables(engine, "area") == {"editions", "source_state", "alembic_version"}
    engine.dispose()


def test_migrations_upgrade_app_role_neon_privileges_succeeds(
    pg_url: str, database_url: str
) -> None:
    # On Neon (PostgreSQL 15+) the app role owns schema area but has no CREATE on the database or
    # on public, so Alembic's version table must live in area (BE-52). Roles made in Neon's console
    # can create roles (CREATEROLE), which migration 0002 needs to make the API's read-only role;
    # confirm this on the real project before the first migration there (R7 report).
    role = f"app_{uuid.uuid4().hex[:12]}"
    password = "app_pw"  # noqa: S105  # a throwaway role on a throwaway test database
    admin_url = make_url(database_url).set(drivername="postgresql")
    with psycopg.connect(admin_url.render_as_string(hide_password=False), autocommit=True) as admin:
        admin.execute("CREATE EXTENSION postgis")
        admin.execute(
            sql.SQL("CREATE ROLE {} LOGIN CREATEROLE PASSWORD {}").format(
                sql.Identifier(role), sql.Literal(password)
            )
        )
        admin.execute(sql.SQL("ALTER SCHEMA area OWNER TO {}").format(sql.Identifier(role)))
        admin.execute("REVOKE CREATE ON SCHEMA public FROM PUBLIC")
        admin.execute(
            sql.SQL("REVOKE CREATE ON DATABASE {} FROM PUBLIC").format(
                sql.Identifier(str(admin_url.database))
            )
        )
    try:
        app_url = make_url(database_url).set(username=role, password=password)
        engine = engine_from_url(app_url.render_as_string(hide_password=False))
        upgrade(engine)
        assert _tables(engine, "area") == {"editions", "source_state", "alembic_version"}
        engine.dispose()
    finally:
        # The role owns objects in the test database, so drop the database first.
        with psycopg.connect(pg_url, autocommit=True) as admin:
            admin.execute(
                sql.SQL("DROP DATABASE IF EXISTS {} WITH (FORCE)").format(
                    sql.Identifier(str(admin_url.database))
                )
            )
            admin.execute(sql.SQL("DROP ROLE IF EXISTS {}").format(sql.Identifier(role)))


def test_migrations_upgrade_extension_already_exists_kept(database_url: str) -> None:
    # On Neon group A creates the extension first; the migration must cope.
    engine = engine_from_url(database_url)
    with engine.begin() as connection:
        connection.execute(text("CREATE EXTENSION postgis"))
    upgrade(engine)
    assert _tables(engine, "area") == {"editions", "source_state", "alembic_version"}
    engine.dispose()


def test_migrations_downgrade_base_schemas_kept(database_url: str) -> None:
    engine = engine_from_url(database_url)
    upgrade(engine)
    downgrade(engine)
    with engine.connect() as connection:
        schemas = set(connection.execute(text("SELECT nspname FROM pg_namespace")).scalars())
        extensions = set(connection.execute(text("SELECT extname FROM pg_extension")).scalars())
    assert "area" in schemas
    assert "postgis" in extensions
    # Downgrade to base drops the pipeline's tables; the schema, the extension and the (now empty)
    # version table in area stay, because the app role cannot recreate them on Neon.
    assert _tables(engine, "area") == {"alembic_version"}
    with engine.connect() as connection:
        assert connection.execute(text("SELECT count(*) FROM area.alembic_version")).scalar() == 0
    engine.dispose()


def test_migrations_upgrade_head_matches_declared_tables(database_url: str) -> None:
    # `alembic check` runs env.py's own settings (include_name, version table schema), so removing
    # either from env.py makes this fail.
    from alembic import command

    engine = engine_from_url(database_url)
    upgrade(engine)
    with engine.connect() as connection:
        command.check(_config(connection))
    engine.dispose()


def test_alembic_autogenerate_edition_tables_ignored(database_url: str) -> None:
    from alembic import command
    from alembic.util import AutogenerateDiffsDetected

    engine = engine_from_url(database_url)
    upgrade(engine)
    with engine.begin() as connection:
        connection.execute(text("CREATE TABLE area.police_uk_crime_e7 (id int)"))
        connection.execute(text("CREATE TABLE area.some_other_table (id int)"))
        connection.execute(
            text(
                "CREATE VIEW area.police_uk_crime_current AS SELECT * FROM area.police_uk_crime_e7"
            )
        )
    with engine.connect() as connection, pytest.raises(AutogenerateDiffsDetected) as raised:
        command.check(_config(connection))
    message = str(raised.value)
    # The edition table and view are ignored; an ordinary unknown table is still reported, and
    # Alembic's own version table is not.
    assert "some_other_table" in message
    assert "police_uk_crime" not in message
    assert "alembic_version" not in message
    engine.dispose()


def test_include_name_edition_and_view_names_excluded() -> None:
    from vestagraph_pipeline.alembic_filters import include_name

    area = {"schema_name": "area"}
    assert include_name("police_uk_crime_e7", "table", area) is False
    assert include_name("police_uk_crime_e10", "table", area) is False
    assert include_name("police_uk_crime_current", "table", area) is False
    assert include_name("editions", "table", area) is True
    assert include_name("source_state", "table", area) is True
    assert include_name("area", "schema", {}) is True
    assert include_name("public", "schema", {}) is False
    assert include_name("place_e", "table", area) is True  # not "_e" plus digits


def test_tables_metadata_declared_tables_listed() -> None:
    from vestagraph_pipeline.tables import metadata

    assert isinstance(metadata, MetaData)
    assert {t.fullname for t in metadata.sorted_tables} == {"area.editions", "area.source_state"}


def test_migrations_upgrade_lock_held_waits_then_runs(database_url: str) -> None:
    # Someone else (the API, say) holds the migration lock: upgrade must wait, not run beside it.
    plain = (
        make_url(database_url).set(drivername="postgresql").render_as_string(hide_password=False)
    )
    engine = engine_from_url(database_url)
    finished = threading.Event()

    def migrate() -> None:
        upgrade(engine)
        finished.set()

    with psycopg.connect(plain, autocommit=True) as holder:
        holder.execute("SELECT pg_advisory_lock(hashtextextended(%s, 0))", (MIGRATION_LOCK_NAME,))
        thread = threading.Thread(target=migrate)
        thread.start()
        assert not finished.wait(timeout=1.5)
        assert "editions" not in _tables(engine, "area")
        holder.execute("SELECT pg_advisory_unlock(hashtextextended(%s, 0))", (MIGRATION_LOCK_NAME,))
        assert finished.wait(timeout=30)
        thread.join()
    assert _tables(engine, "area") == {"editions", "source_state", "alembic_version"}
    engine.dispose()


def test_migrations_upgrade_two_at_once_both_succeed(database_url: str) -> None:
    engines = [engine_from_url(database_url) for _ in range(2)]
    errors: list[BaseException] = []

    def migrate(engine: Engine) -> None:
        try:
            upgrade(engine)
        except BaseException as error:  # surfaced by the assertion below
            errors.append(error)

    threads = [threading.Thread(target=migrate, args=(e,)) for e in engines]
    for t in threads:
        t.start()
    for t in threads:
        t.join(timeout=60)
    assert errors == []
    assert _tables(engines[0], "area") == {"editions", "source_state", "alembic_version"}
    for engine in engines:
        engine.dispose()


def test_migrations_downgrade_lock_held_waits_then_runs(database_url: str) -> None:
    # Downgrade takes the same lock as upgrade, so it never runs beside another migration.
    plain = (
        make_url(database_url).set(drivername="postgresql").render_as_string(hide_password=False)
    )
    engine = engine_from_url(database_url)
    upgrade(engine)
    finished = threading.Event()

    def migrate() -> None:
        downgrade(engine)
        finished.set()

    with psycopg.connect(plain, autocommit=True) as holder:
        holder.execute("SELECT pg_advisory_lock(hashtextextended(%s, 0))", (MIGRATION_LOCK_NAME,))
        thread = threading.Thread(target=migrate)
        thread.start()
        assert not finished.wait(timeout=1.5)
        assert "editions" in _tables(engine, "area")
        holder.execute("SELECT pg_advisory_unlock(hashtextextended(%s, 0))", (MIGRATION_LOCK_NAME,))
        assert finished.wait(timeout=30)
        thread.join()
    assert "editions" not in _tables(engine, "area")
    engine.dispose()
