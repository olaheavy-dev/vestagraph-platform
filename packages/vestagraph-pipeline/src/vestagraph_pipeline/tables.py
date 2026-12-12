"""The pipeline's two bookkeeping tables, declared so Alembic can compare them with the database."""

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    Integer,
    MetaData,
    Table,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB

SCHEMA = "area"
EDITION_STATUSES = ("candidate", "live", "failed", "retired", "rejected")

metadata = MetaData()

editions = Table(
    "editions",
    metadata,
    Column("source", Text, primary_key=True),
    Column("edition", Integer, primary_key=True),
    Column("fetched_at", DateTime(timezone=True), nullable=False),
    Column("publisher_date", Date, nullable=True),
    Column("row_count", Integer, nullable=True),
    Column("raw_sha256", Text, nullable=False),
    Column("run_ref", Text, nullable=True),
    Column("checks", JSONB, nullable=False),
    Column("status", Text, nullable=False),
    CheckConstraint(
        "status IN (" + ", ".join(f"'{s}'" for s in EDITION_STATUSES) + ")",
        name="editions_status_check",
    ),
    schema=SCHEMA,
)

source_state = Table(
    "source_state",
    metadata,
    Column("source", Text, primary_key=True),
    Column("last_confirmed_at", DateTime(timezone=True), nullable=True),
    Column("last_run_ok", Boolean, nullable=True),
    Column("last_failure", Text, nullable=True),
    schema=SCHEMA,
)
