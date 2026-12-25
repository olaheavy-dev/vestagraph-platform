"""A real PostGIS database for the pipeline's tests (decision 0062).

`pg_url` is the only place that starts a database. In CI the job's PostGIS service is used
(`VESTAGRAPH_TEST_DATABASE_URL`); otherwise `docker run` starts the pinned image on 127.0.0.1
only and the fixture removes it at the end of the session. Each test that needs a database asks
for `database_url`, which creates an empty database of its own on that server and drops it
afterwards, so tests never see each other's tables.
"""

import os
import subprocess
import time
import uuid
from collections.abc import Iterator

import psycopg
import pytest
from psycopg import sql
from sqlalchemy.engine import make_url

# Pinned to an exact tag and its digest. The tag was pushed on 26 Oct 2026 (older than 7 days;
# PostGIS 3.6 on PostgreSQL 18, the same major version as the Neon project, #715). The CI service container in .github/workflows/ci.yml uses the
# same reference.
POSTGIS_IMAGE = (
    "postgis/postgis:18-3.6@sha256:4a43e3c3e5d55b9208240fc71db543b79c638766280c625a425bd0a2390989c4"
)
_PASSWORD = "vestagraph_test"  # noqa: S105  # a throwaway container bound to 127.0.0.1, never a real secret


def _docker(*args: str) -> str:
    try:
        result = subprocess.run(  # noqa: S603
            ["docker", *args],  # noqa: S607
            check=True,
            capture_output=True,
            text=True,
            timeout=300,
        )
    except FileNotFoundError:
        raise RuntimeError(
            "The pipeline's database tests need Docker (decision 0062): install and start it, "
            "or set VESTAGRAPH_TEST_DATABASE_URL to a PostGIS server."
        ) from None
    except subprocess.CalledProcessError as failed:
        # Docker's own message (say, "Cannot connect to the Docker daemon") is the useful part.
        raise RuntimeError(f"docker {args[0]} failed: {failed.stderr.strip()}") from None
    return result.stdout.strip()


def _wait_until_ready(url: str) -> None:
    deadline = time.monotonic() + 90
    while True:
        try:
            with psycopg.connect(url, connect_timeout=2) as connection:
                connection.execute("SELECT 1")
            return
        except psycopg.OperationalError:
            if time.monotonic() > deadline:
                raise
            time.sleep(0.5)


@pytest.fixture(scope="session")
def pg_url() -> Iterator[str]:
    """The administrator URL of a PostGIS server (psycopg form: `postgresql://...`)."""
    given = os.environ.get("VESTAGRAPH_TEST_DATABASE_URL")
    if given:
        yield given
        return
    container = _docker(
        "run",
        "--detach",
        "--rm",
        "--label",
        "vestagraph-test-db=1",
        "--env",
        f"POSTGRES_PASSWORD={_PASSWORD}",
        "--publish",
        "127.0.0.1::5432",
        # The image is published for linux/amd64 only; without this, Docker on an Arm machine (an
        # Apple silicon Mac) finds no matching manifest. Docker Desktop runs it under emulation.
        "--platform",
        "linux/amd64",
        POSTGIS_IMAGE,
    )
    try:
        port = _docker("port", container, "5432/tcp").splitlines()[0].rsplit(":", 1)[1]
        url = f"postgresql://postgres:{_PASSWORD}@127.0.0.1:{port}/postgres"
        _wait_until_ready(url)
        yield url
    finally:
        # --volumes: the image's data volume would otherwise be left behind on every run.
        remove = ["docker", "rm", "--force", "--volumes", container]
        subprocess.run(remove, check=False, capture_output=True)  # noqa: S603


@pytest.fixture
def database_url(pg_url: str) -> Iterator[str]:
    """An empty database of its own, as a SQLAlchemy URL for the psycopg driver."""
    name = f"t_{uuid.uuid4().hex}"
    with psycopg.connect(pg_url, autocommit=True) as admin:
        admin.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(name)))
    # Alembic's version table lives in schema area (BE-52), so the schema must exist before the
    # migrations run. On Neon, group A creates it.
    with psycopg.connect(
        make_url(pg_url).set(database=name).render_as_string(hide_password=False), autocommit=True
    ) as inside:
        inside.execute("CREATE SCHEMA area")
    full = (
        make_url(pg_url)
        .set(drivername="postgresql+psycopg", database=name)
        .render_as_string(hide_password=False)
    )
    try:
        yield full
    finally:
        with psycopg.connect(pg_url, autocommit=True) as admin:
            admin.execute(
                sql.SQL("DROP DATABASE IF EXISTS {} WITH (FORCE)").format(sql.Identifier(name))
            )
