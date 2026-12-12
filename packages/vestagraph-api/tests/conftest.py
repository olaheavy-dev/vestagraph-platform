"""Test setup: turn the .env file off before any vestagraph_api code loads, so a developer's real
.env (keys included) never reaches the tests. settings.py reads ENV_FILE once, at import."""

import os

os.environ["ENV_FILE"] = ""

# The database fixtures of the pipeline's tests (a PostGIS container, the migrated database and the
# synthetic postcode directory), for test_area_database.py. Listed here so every test can ask for
# them by name; mypy refuses two modules named "conftest", so the fixtures live in
# area_database_support.py.
from area_database_support import (
    Conn,
    conn,
    database_url,
    loaded,
    pg_url,
    psycopg_url,
)

__all__ = ["Conn", "conn", "database_url", "loaded", "pg_url", "psycopg_url"]
