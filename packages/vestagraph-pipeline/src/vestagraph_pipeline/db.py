"""The database connection (decision 0062).

Every engine hides statement parameters from SQLAlchemy's error messages and logs (decision
0046). That alone does not keep a value private: the error object still holds the parameters
(`exc.params`), and PostgreSQL's own message can repeat a bad value (for example "invalid input
syntax for type integer"). Code that queries with personal data, such as a searched postcode,
must also catch the error and raise its own without the original (group B plan, Task 7). The
pipeline and the migrations use the direct (unpooled) connection, `DATABASE_URL_DIRECT`.
"""

from sqlalchemy import Engine, create_engine
from sqlalchemy.engine import make_url


def engine_from_url(url: str) -> Engine:
    """Make an engine for a PostgreSQL URL, using the psycopg 3 driver.

    A plain `postgresql://` URL is accepted and means psycopg 3. SQLAlchemy's error text leaves
    the parameters out (`hide_parameters=True`; see the module note for what it does not cover).
    This module never puts the URL in a message.
    """
    parsed = make_url(url)
    if parsed.drivername == "postgresql":
        parsed = parsed.set(drivername="postgresql+psycopg")
    return create_engine(parsed, hide_parameters=True)
