"""Names of the per-edition tables and the `_current` views (decision 0061).

Identifiers are built with `psycopg.sql.Identifier` from register ids mapped to `[a-z0-9_]`,
never by string formatting.
"""

import re

from psycopg import sql

# The register's id pattern (source-register.schema.json): lower-case, digits and hyphens,
# 2 to 41 characters.
_SOURCE_ID = re.compile(r"^[a-z][a-z0-9-]{1,40}$")


def _slug(source_id: str) -> str:
    if not _SOURCE_ID.fullmatch(source_id):
        # The id is a register id, not personal data, so naming the rule here is safe.
        raise ValueError("source id must match ^[a-z][a-z0-9-]{1,40}$")
    return source_id.replace("-", "_")


def table_name(source_id: str, edition: int) -> sql.Identifier:
    """`police-uk-crime`, 7 gives `police_uk_crime_e7`."""
    if edition < 1:
        raise ValueError("edition must be 1 or more")
    return sql.Identifier(f"{_slug(source_id)}_e{edition}")


def index_name(source_id: str, edition: int, suffix: str) -> sql.Identifier:
    """`police-uk-crime`, 7, `uq` gives `police_uk_crime_e7_uq` (at most 52 bytes, under 63)."""
    if edition < 1:
        raise ValueError("edition must be 1 or more")
    return sql.Identifier(f"{_slug(source_id)}_e{edition}_{suffix}")


def view_name(source_id: str) -> sql.Identifier:
    """`police-uk-crime` gives `police_uk_crime_current`."""
    return sql.Identifier(f"{_slug(source_id)}_current")


_COLUMN = re.compile(r"^[a-z_][a-z0-9_]{0,62}$")


def qualified_table(source_id: str, edition: int) -> sql.Composed:
    """`area.police_uk_crime_e7`, ready to put in a statement."""
    return sql.SQL("{}.{}").format(sql.Identifier("area"), table_name(source_id, edition))


def qualified_view(source_id: str) -> sql.Composed:
    """`area.police_uk_crime_current`, ready to put in a statement."""
    return sql.SQL("{}.{}").format(sql.Identifier("area"), view_name(source_id))


def column_name(name: str) -> sql.Identifier:
    """A column name from a Table Schema or an adapter: lower-case letters, digits, `_`."""
    if not _COLUMN.fullmatch(name):
        raise ValueError("column name must match ^[a-z_][a-z0-9_]{0,62}$")
    return sql.Identifier(name)
