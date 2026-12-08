"""The database connection (decision 0062).

Every engine hides statement parameters, so a searched postcode never reaches a log or an
error message (decision 0046). The pipeline and the migrations use the direct (unpooled)
connection, `DATABASE_URL_DIRECT`.
"""

from sqlalchemy import Engine, create_engine
from sqlalchemy.engine import make_url


def engine_from_url(url: str) -> Engine:
    """Make an engine for a PostgreSQL URL, using the psycopg 3 driver.

    A plain `postgresql://` URL is accepted and means psycopg 3. Parameters are never shown in
    an error (`hide_parameters=True`). This module never puts the URL in a message.
    """
    parsed = make_url(url)
    if parsed.drivername == "postgresql":
        parsed = parsed.set(drivername="postgresql+psycopg")
    return create_engine(parsed, hide_parameters=True)
