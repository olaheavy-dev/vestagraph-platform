"""The area schema, PostGIS, and the pipeline's two bookkeeping tables (decisions 0061 and 0062).

Revision ID: 0001
Revises:
Create Date: 2026-12-08
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB
from vestagraph_pipeline.tables import EDITION_STATUSES

revision: str = "0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    connection = op.get_bind()
    # Look the schema up first: PostgreSQL may check the database CREATE privilege before
    # "IF NOT EXISTS", and the role vestagraph_app may not hold it on Neon, where group A
    # creates the schema.
    exists = connection.execute(
        sa.text("SELECT 1 FROM pg_namespace WHERE nspname = 'area'")
    ).first()
    if exists is None:
        op.execute("CREATE SCHEMA area")
    op.execute("CREATE EXTENSION IF NOT EXISTS postgis")
    op.create_table(
        "editions",
        sa.Column("source", sa.Text, nullable=False),
        sa.Column("edition", sa.Integer, nullable=False),
        sa.Column("fetched_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("publisher_date", sa.Date, nullable=True),
        sa.Column("row_count", sa.Integer, nullable=True),
        sa.Column("raw_sha256", sa.Text, nullable=False),
        sa.Column("run_ref", sa.Text, nullable=True),
        sa.Column("checks", JSONB, nullable=False),
        sa.Column("status", sa.Text, nullable=False),
        sa.PrimaryKeyConstraint("source", "edition"),
        sa.CheckConstraint(
            "status IN (" + ", ".join(f"'{s}'" for s in EDITION_STATUSES) + ")",
            name="editions_status_check",
        ),
        schema="area",
    )
    op.create_table(
        "source_state",
        sa.Column("source", sa.Text, nullable=False),
        sa.Column("last_confirmed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_run_ok", sa.Boolean, nullable=True),
        sa.Column("last_failure", sa.Text, nullable=True),
        sa.PrimaryKeyConstraint("source"),
        schema="area",
    )


def downgrade() -> None:
    # Only the two tables: the schema and the extension belong to group A and may hold
    # other objects.
    op.drop_table("source_state", schema="area")
    op.drop_table("editions", schema="area")
