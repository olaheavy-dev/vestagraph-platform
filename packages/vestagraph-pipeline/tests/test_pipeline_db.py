import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError, OperationalError, ProgrammingError
from vestagraph_pipeline.db import engine_from_url


def test_engine_from_url_statement_error_parameters_hidden(database_url: str) -> None:
    engine = engine_from_url(database_url)
    with pytest.raises(ProgrammingError) as caught, engine.connect() as connection:
        connection.execute(
            text("SELECT * FROM area.no_such_table WHERE postcode = :postcode"),
            {"postcode": "NB1 4XY"},
        )
    engine.dispose()
    assert "NB1 4XY" not in str(caught.value)
    assert "NB1 4XY" not in repr(caught.value)
    assert "NB1 4XY" not in "".join(map(str, caught.value.args))


def test_engine_from_url_plain_postgresql_url_uses_psycopg(database_url: str) -> None:
    plain = database_url.replace("postgresql+psycopg://", "postgresql://", 1)
    engine = engine_from_url(plain)
    assert engine.dialect.driver == "psycopg"
    with engine.connect() as connection:
        assert connection.execute(text("SELECT 1")).scalar_one() == 1
    engine.dispose()


def test_engine_from_url_connection_failure_password_hidden() -> None:
    engine = engine_from_url("postgresql://someone:s3cret-pass@127.0.0.1:1/nodb?connect_timeout=2")
    with pytest.raises(OperationalError) as caught, engine.connect():
        pass
    engine.dispose()
    assert "s3cret-pass" not in str(caught.value)
    assert "s3cret-pass" not in repr(caught.value)


def test_engine_from_url_server_error_is_dbapi_error(database_url: str) -> None:
    engine = engine_from_url(database_url)
    with pytest.raises(DBAPIError), engine.connect() as connection:
        connection.execute(text("SELECT 1/0"))
    engine.dispose()
