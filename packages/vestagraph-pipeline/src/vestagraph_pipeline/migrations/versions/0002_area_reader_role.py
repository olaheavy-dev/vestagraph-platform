"""The read-only role the API's area check connects as (batch 3, R7; design, "A separate read-only
database role for the API").

`vestagraph_area_reader` can log in (the founder sets its password in Neon and SOPS; none is set
here), reads only `area.editions` and the `_current` views, and has
`default_transaction_read_only = on`. It is given no grant on the edition tables behind the views,
on `source_state`, or on any other schema (`personal` included), so it cannot read them or write
anything. The views are dropped and made again with each edition switch, which loses their grants,
so `vestagraph_pipeline.editions` grants each view again when it makes it; this migration grants
the views that exist now.

A role belongs to the whole server, not to one database, so downgrading takes the grants away but
leaves the role: other databases on the server may use it.

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-12
"""

from collections.abc import Sequence

from alembic import op
from vestagraph_pipeline.identifiers import AREA_READER_ROLE

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_ROLE = AREA_READER_ROLE


def upgrade() -> None:
    op.execute(
        f"""
        DO $$
        BEGIN
            IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '{_ROLE}') THEN
                CREATE ROLE {_ROLE} LOGIN;
            END IF;
        END
        $$
        """
    )
    # A role that already has the setting is left alone: altering a role needs rights over it, and
    # the server may hold it from another database's migration.
    op.execute(
        f"""
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT FROM pg_roles WHERE rolname = '{_ROLE}'
                AND rolconfig @> ARRAY['default_transaction_read_only=on']
            ) THEN
                ALTER ROLE {_ROLE} SET default_transaction_read_only = on;
            END IF;
        END
        $$
        """
    )
    op.execute(f"GRANT USAGE ON SCHEMA area TO {_ROLE}")
    op.execute(f"GRANT SELECT ON area.editions TO {_ROLE}")
    op.execute(
        f"""
        DO $$
        DECLARE view_name text;
        BEGIN
            FOR view_name IN
                SELECT viewname FROM pg_views
                WHERE schemaname = 'area' AND right(viewname, 8) = '_current'
            LOOP
                EXECUTE format('GRANT SELECT ON area.%I TO {_ROLE}', view_name);
            END LOOP;
        END
        $$
        """  # noqa: S608 - a constant role name
    )


def downgrade() -> None:
    op.execute(
        f"""
        DO $$
        DECLARE view_name text;
        BEGIN
            IF EXISTS (SELECT FROM pg_roles WHERE rolname = '{_ROLE}') THEN
                FOR view_name IN
                    SELECT viewname FROM pg_views
                    WHERE schemaname = 'area' AND right(viewname, 8) = '_current'
                LOOP
                    EXECUTE format('REVOKE SELECT ON area.%I FROM {_ROLE}', view_name);
                END LOOP;
                REVOKE SELECT ON area.editions FROM {_ROLE};
                REVOKE USAGE ON SCHEMA area FROM {_ROLE};
            END IF;
        END
        $$
        """  # noqa: S608 - a constant role name
    )
