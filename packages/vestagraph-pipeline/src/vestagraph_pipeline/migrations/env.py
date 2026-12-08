"""Alembic's environment: one migration history for the pipeline (and later the API).

It runs on a connection that `vestagraph_pipeline.migrate` passes in, so the database URL is
never written in a file.
"""

from alembic import context
from sqlalchemy import Connection
from vestagraph_pipeline.alembic_filters import include_name
from vestagraph_pipeline.tables import metadata

config = context.config


def run_migrations(connection: Connection) -> None:
    context.configure(
        connection=connection,
        target_metadata=metadata,
        include_schemas=True,
        include_name=include_name,
        version_table_schema="area",
    )
    with context.begin_transaction():
        context.run_migrations()


connection = config.attributes.get("connection")
if connection is None:
    raise RuntimeError("Run migrations through vestagraph_pipeline.migrate (no connection given).")
run_migrations(connection)
