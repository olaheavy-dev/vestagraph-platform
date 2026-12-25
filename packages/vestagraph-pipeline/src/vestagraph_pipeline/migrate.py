"""Run the migrations from Python (the tests and the pipeline use this)."""

from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import Connection, Engine, text

_MIGRATIONS = Path(__file__).parent / "migrations"


def _config(connection: object) -> Config:
    config = Config()
    config.set_main_option("script_location", str(_MIGRATIONS))
    # No database URL in any file or message: env.py takes the open connection from here.
    config.attributes["connection"] = connection
    return config


# The API and the pipeline both run migrations. A transaction-level advisory lock on this name
# makes the second one wait until the first commits, then find nothing left to do. The lock is
# released by the commit or rollback of the migration's own transaction.
MIGRATION_LOCK_NAME = "vestagraph-migrations"


def _lock(connection: Connection) -> None:
    connection.execute(
        text("SELECT pg_advisory_xact_lock(hashtextextended(:name, 0))"),
        {"name": MIGRATION_LOCK_NAME},
    )


def upgrade(engine: Engine, revision: str = "head", *, create_schema: bool = False) -> None:
    """Run the migrations. `create_schema` makes schema `area` first (the runner's `migrate`),
    inside the same lock, so two runs cannot race to create it."""
    with engine.begin() as connection:
        _lock(connection)
        if create_schema:
            connection.execute(text("CREATE SCHEMA IF NOT EXISTS area"))
        command.upgrade(_config(connection), revision)


def downgrade(engine: Engine, revision: str = "base") -> None:
    with engine.begin() as connection:
        _lock(connection)
        command.downgrade(_config(connection), revision)
