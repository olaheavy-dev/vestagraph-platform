from sqlalchemy import MetaData, inspect, text
from sqlalchemy.engine import Engine
from vestagraph_pipeline.db import engine_from_url
from vestagraph_pipeline.migrate import downgrade, upgrade


def _tables(engine: Engine, schema: str) -> set[str]:
    return set(inspect(engine).get_table_names(schema=schema))


def test_migrations_upgrade_head_tables_created(database_url: str) -> None:
    engine = engine_from_url(database_url)
    upgrade(engine)
    assert _tables(engine, "area") == {"editions", "source_state"}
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
    assert _tables(engine, "area") == {"editions", "source_state"}
    engine.dispose()


def test_migrations_upgrade_schema_already_exists_kept(database_url: str) -> None:
    # On Neon group A creates the schema and the extension first; the migration must cope.
    engine = engine_from_url(database_url)
    with engine.begin() as connection:
        connection.execute(text("CREATE SCHEMA area"))
        connection.execute(text("CREATE EXTENSION postgis"))
    upgrade(engine)
    assert _tables(engine, "area") == {"editions", "source_state"}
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
    assert _tables(engine, "area") == set()
    engine.dispose()


def test_migrations_upgrade_head_matches_declared_tables(database_url: str) -> None:
    from alembic.autogenerate import compare_metadata
    from alembic.migration import MigrationContext
    from vestagraph_pipeline.alembic_filters import include_name
    from vestagraph_pipeline.tables import metadata

    engine = engine_from_url(database_url)
    upgrade(engine)
    with engine.connect() as connection:
        context = MigrationContext.configure(
            connection, opts={"include_schemas": True, "include_name": include_name}
        )
        assert compare_metadata(context, metadata) == []
    engine.dispose()


def test_alembic_autogenerate_edition_tables_ignored(database_url: str) -> None:
    from alembic.autogenerate import compare_metadata
    from alembic.migration import MigrationContext
    from vestagraph_pipeline.alembic_filters import include_name
    from vestagraph_pipeline.tables import metadata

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
    with engine.connect() as connection:
        context = MigrationContext.configure(
            connection,
            opts={"include_schemas": True, "include_name": include_name},
        )
        diff = compare_metadata(context, metadata)
    removed = {op[1].name for op in diff if op[0] == "remove_table"}
    # The edition table is ignored; an ordinary unknown table is still reported.
    assert removed == {"some_other_table"}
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
