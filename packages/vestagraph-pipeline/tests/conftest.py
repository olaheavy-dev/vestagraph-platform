# The fixtures live in pipeline_support.py: mypy refuses two modules named "conftest" in one run.
from pipeline_support import database_url, pg_url

__all__ = ["database_url", "pg_url"]
