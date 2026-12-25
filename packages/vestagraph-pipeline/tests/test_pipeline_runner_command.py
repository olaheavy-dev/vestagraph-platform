"""The `migrate` and `load` commands (R10 runner, DA-59): the first load from the command line.

The tests run as a superuser. The owner-not-superuser path on Neon (the CREATEROLE right for
migration 0002, the postgis extension) is checked by hand at R10.
"""

from dataclasses import replace
from pathlib import Path
from typing import Any

import psycopg
import pytest
from botocore.exceptions import ClientError
from edition_support import SOURCE, record
from sqlalchemy.engine import make_url
from vestagraph_pipeline.__main__ import main
from vestagraph_pipeline.run import Adapter, FetchError, TidyResult
from vestagraph_pipeline.runner import (
    FIRST_LOAD_ORDER,
    MissingSettingError,
    _describe_error,
    default_adapters,
)

Conn = psycopg.Connection[Any]
REGISTER = {SOURCE: record()}
DUMMY_URL = "postgresql://nobody:hunter2-secret@127.0.0.1:1/none?connect_timeout=2"


class _Fake:
    def __init__(self) -> None:
        self.fetches = 0

    def fetch(self, dest: Path) -> None:
        self.fetches += 1
        dest.write_bytes(b"alpha\nbeta\n")

    def tidy(self, raw: Path) -> TidyResult:
        lines = raw.read_bytes().decode().splitlines()
        return TidyResult(columns=("code",), rows=((line,) for line in lines), publisher_date=None)


def _adapters(fake: Adapter) -> Any:
    return {SOURCE: lambda _url: fake}


@pytest.fixture(autouse=True)
def _clean_env(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in (
        "DATABASE_URL_DIRECT",
        "R2_BUCKET",
        "R2_ENDPOINT",
        "AWS_ACCESS_KEY_ID",
        "AWS_SECRET_ACCESS_KEY",
        "GITHUB_ACTIONS_READ_TOKEN_FILE",
    ):
        monkeypatch.delenv(name, raising=False)


def test_main_migrate_creates_area_schema_and_upgrades(
    pg_url: str, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    name = "t_runner_migrate"
    with psycopg.connect(pg_url, autocommit=True) as admin:
        admin.execute(f"DROP DATABASE IF EXISTS {name} WITH (FORCE)")
        admin.execute(f"CREATE DATABASE {name}")
    try:
        url = make_url(pg_url).set(database=name).render_as_string(hide_password=False)
        monkeypatch.setenv("DATABASE_URL_DIRECT", url)
        assert main(["migrate"]) == 0
        assert main(["migrate"]) == 0  # running it again finds nothing to do
        with psycopg.connect(url) as inside:
            tables = {
                row[0]
                for row in inside.execute(
                    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'area'"
                )
            }
        assert {"editions", "source_state", "alembic_version"} <= tables
        assert "hunter2" not in capsys.readouterr().out
    finally:
        with psycopg.connect(pg_url, autocommit=True) as admin:
            admin.execute(f"DROP DATABASE IF EXISTS {name} WITH (FORCE)")


def test_main_migrate_missing_database_url_exits_2(capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["migrate"]) == 2
    assert "DATABASE_URL_DIRECT is not set" in capsys.readouterr().err


def test_main_load_unknown_source_exits_2(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DATABASE_URL_DIRECT", DUMMY_URL)
    fake = _Fake()
    raw = ["--raw-dir", str(tmp_path)]
    # Not in the register at all, and in the register without an adapter.
    assert main(["load", "nope", *raw], register=REGISTER, adapters={}) == 2
    assert main(["load", SOURCE, *raw], register=REGISTER, adapters={}) == 2
    assert main(["load", "nope", *raw], register=REGISTER, adapters=_adapters(fake)) == 2
    assert fake.fetches == 0


def test_main_load_missing_database_url_exits_2_without_printing_secrets(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    fake = _Fake()
    code = main(
        ["load", SOURCE, "--raw-dir", str(tmp_path)], register=REGISTER, adapters=_adapters(fake)
    )
    shown = capsys.readouterr()
    assert code == 2
    assert "DATABASE_URL_DIRECT is not set" in shown.err
    assert fake.fetches == 0


def test_main_load_missing_r2_settings_exits_2(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("DATABASE_URL_DIRECT", DUMMY_URL)
    fake = _Fake()
    assert main(["load", SOURCE], register=REGISTER, adapters=_adapters(fake)) == 2
    assert "R2_BUCKET is not set" in capsys.readouterr().err
    monkeypatch.setenv("R2_BUCKET", "bucket")
    assert main(["load", SOURCE], register=REGISTER, adapters=_adapters(fake)) == 2
    assert "R2_ENDPOINT is not set" in capsys.readouterr().err
    assert fake.fetches == 0


def test_main_load_missing_adapter_setting_exits_2(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("DATABASE_URL_DIRECT", DUMMY_URL)

    def needs_setting(_url: str) -> Adapter:
        raise MissingSettingError("SOME_SETTING")

    code = main(
        ["load", SOURCE, "--raw-dir", str(tmp_path)],
        register=REGISTER,
        adapters={SOURCE: needs_setting},
    )
    assert code == 2
    assert "SOME_SETTING is not set" in capsys.readouterr().err


def test_main_load_not_cleared_source_exits_2_before_fetch(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("DATABASE_URL_DIRECT", DUMMY_URL)
    blocked = {SOURCE: replace(record(), status="blocked")}
    fake = _Fake()
    code = main(
        ["load", SOURCE, "--raw-dir", str(tmp_path)], register=blocked, adapters=_adapters(fake)
    )
    assert code == 2
    assert fake.fetches == 0
    assert "not cleared" in capsys.readouterr().err


def test_main_load_fake_source_goes_live_and_prints_outcome(
    psycopg_url: str,
    conn: Conn,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    monkeypatch.setenv("DATABASE_URL_DIRECT", psycopg_url)
    fake = _Fake()
    argv = ["load", SOURCE, "--raw-dir", str(tmp_path / "raw")]
    assert main(argv, register=REGISTER, adapters=_adapters(fake)) == 0
    assert f"source={SOURCE} status=live edition=1 rows=2" in capsys.readouterr().out
    row = conn.execute(
        "SELECT status FROM area.editions WHERE source = %s AND edition = 1", (SOURCE,)
    ).fetchone()
    assert row == ("live",)
    # The same bytes again: nothing new, still exit 0.
    assert main(argv, register=REGISTER, adapters=_adapters(fake)) == 0
    assert "status=unchanged edition=1 rows=2" in capsys.readouterr().out


def test_main_load_failed_run_exits_1(
    psycopg_url: str,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    class Broken(_Fake):
        def fetch(self, dest: Path) -> None:
            raise FetchError("https://secret.example/file")

    monkeypatch.setenv("DATABASE_URL_DIRECT", psycopg_url)
    code = main(
        ["load", SOURCE, "--raw-dir", str(tmp_path)],
        register=REGISTER,
        adapters=_adapters(Broken()),
    )
    shown = capsys.readouterr()
    assert code == 1
    assert "status=failed failure=fetch-error" in shown.out
    assert "secret.example" not in shown.out + shown.err


def test_main_load_list_prints_first_load_order(capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["load", "--list"]) == 0
    lines = capsys.readouterr().out.split()
    assert lines == list(FIRST_LOAD_ORDER)
    assert lines[0] == "ons-postcode-directory"
    assert lines[-3:] == ["naptan-stops", "dfe-schools", "openstreetmap-england"]
    assert set(lines) == set(default_adapters())


def test_main_load_osm_without_token_file_setting_exits_2(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("DATABASE_URL_DIRECT", DUMMY_URL)
    code = main(["load", "openstreetmap-england", "--raw-dir", str(tmp_path)])
    assert code == 2
    assert "GITHUB_ACTIONS_READ_TOKEN_FILE is not set" in capsys.readouterr().err


def test_main_output_never_contains_the_database_url(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("DATABASE_URL_DIRECT", DUMMY_URL)
    fake = _Fake()
    code = main(
        ["load", SOURCE, "--raw-dir", str(tmp_path)], register=REGISTER, adapters=_adapters(fake)
    )
    shown = capsys.readouterr()
    assert code == 1  # the database is not reachable
    assert "hunter2" not in shown.out + shown.err
    assert "127.0.0.1" not in shown.out + shown.err
    assert main(["migrate"]) == 1
    shown = capsys.readouterr()
    assert "hunter2" not in shown.out + shown.err
    assert "127.0.0.1" not in shown.out + shown.err


def test_main_load_checks_failed_prints_failed_check_names_only(
    psycopg_url: str,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    class Empty(_Fake):
        def fetch(self, dest: Path) -> None:
            dest.write_bytes(b"")

    monkeypatch.setenv("DATABASE_URL_DIRECT", psycopg_url)
    code = main(
        ["load", SOURCE, "--raw-dir", str(tmp_path)],
        register=REGISTER,
        adapters=_adapters(Empty()),
    )
    out = capsys.readouterr().out
    assert code == 1
    assert "status=failed failure=checks-failed failed_checks=" in out
    assert "rows" not in out.split("failed_checks=")[1]  # names only, no details


def test_main_load_rejected_content_exits_1(
    psycopg_url: str,
    conn: Conn,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    import hashlib

    monkeypatch.setenv("DATABASE_URL_DIRECT", psycopg_url)
    sha = hashlib.sha256(b"alpha\nbeta\n").hexdigest()
    conn.execute(
        "INSERT INTO area.editions (source, edition, fetched_at, raw_sha256, checks, status) "
        "VALUES (%s, 1, now(), %s, '[]'::jsonb, 'rejected')",
        (SOURCE, sha),
    )
    code = main(
        ["load", SOURCE, "--raw-dir", str(tmp_path)],
        register=REGISTER,
        adapters=_adapters(_Fake()),
    )
    out = capsys.readouterr().out
    assert code == 1
    assert "status=rejected-content failure=rejected-content:" in out


@pytest.mark.parametrize("missing", ["AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY"])
def test_main_load_missing_aws_key_exits_2(
    missing: str, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("DATABASE_URL_DIRECT", DUMMY_URL)
    monkeypatch.setenv("R2_BUCKET", "bucket")
    monkeypatch.setenv("R2_ENDPOINT", "https://example.invalid")
    for name in ("AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY"):
        if name != missing:
            monkeypatch.setenv(name, "x")
    assert main(["load", SOURCE], register=REGISTER, adapters=_adapters(_Fake())) == 2
    assert f"{missing} is not set" in capsys.readouterr().err


def test_main_load_non_https_r2_endpoint_exits_2(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("DATABASE_URL_DIRECT", DUMMY_URL)
    monkeypatch.setenv("R2_BUCKET", "bucket")
    monkeypatch.setenv("R2_ENDPOINT", "http://secret-host.example")
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "x")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "x")
    assert main(["load", SOURCE], register=REGISTER, adapters=_adapters(_Fake())) == 2
    shown = capsys.readouterr()
    assert "secret-host" not in shown.out + shown.err


def test_main_load_database_unreachable_prints_class_name_only(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("DATABASE_URL_DIRECT", DUMMY_URL)
    main(
        ["load", SOURCE, "--raw-dir", str(tmp_path)], register=REGISTER, adapters=_adapters(_Fake())
    )
    assert "load failed (OperationalError)" in capsys.readouterr().err


def test_describe_error_names_sqlstate_and_client_error_code_only() -> None:
    sql_error = psycopg.errors.UndefinedTable("relation x leaked-value does not exist")
    assert _describe_error(sql_error) == "UndefinedTable sqlstate=42P01"

    class WrapperError(Exception):
        orig = sql_error

    assert (
        _describe_error(WrapperError("postgresql://user:pw@host/db"))
        == "UndefinedTable sqlstate=42P01"
    )
    client = ClientError({"Error": {"Code": "AccessDenied", "Message": "https://host/key"}}, "Put")
    assert _describe_error(client) == "ClientError code=AccessDenied"
