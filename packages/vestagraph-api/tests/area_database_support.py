"""Fixtures for the API's database tests: the pipeline's own migrated PostGIS test database with
the synthetic postcode directory loaded through the pipeline's own load and switch.

The API never imports the pipeline in its source; only its tests do.
"""

from edition_support import conn, psycopg_url
from onspd_support import Conn, loaded
from pipeline_support import database_url, pg_url

__all__ = ["Conn", "conn", "database_url", "loaded", "pg_url", "psycopg_url"]
