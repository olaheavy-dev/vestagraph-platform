"""The `state-file` command (batch 3, R10b, DA-47): writes the file the API reads."""

import json
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import psycopg
import pytest
from edition_support import SOURCE, record
from vestagraph_area_read.state import StateFile
from vestagraph_pipeline.__main__ import _REGISTER_PATH, main
from vestagraph_pipeline.checks import run_checks
from vestagraph_pipeline.editions import load_candidate, switch_live
from vestagraph_pipeline.register import load_register

Conn = psycopg.Connection[Any]
CONFIRMED = datetime(2026, 12, 1, 0, 0, tzinfo=UTC)
NOW = datetime(2026, 12, 12, 0, 0, tzinfo=UTC)
REGISTER = {SOURCE: record()}
LEAK_CHECK_VALUE = "row-value-that-must-not-leak"


def _live(conn: Conn) -> None:
    edition = load_candidate(conn, SOURCE, [(LEAK_CHECK_VALUE,)], ("code",), "a" * 64, None, None)
    assert all(r.passed for r in run_checks(conn, SOURCE, edition, record()))
    switch_live(conn, SOURCE, edition, big_source=False)
    conn.execute(
        "INSERT INTO area.source_state (source, last_confirmed_at, last_run_ok, last_failure) "
        "VALUES (%s, %s, true, NULL) ON CONFLICT (source) DO UPDATE SET "
        "last_confirmed_at = EXCLUDED.last_confirmed_at, last_run_ok = true",
        (SOURCE, CONFIRMED),
    )


def test_state_file_command_writes_live_sources(
    conn: Conn, psycopg_url: str, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    _live(conn)
    monkeypatch.setenv("DATABASE_URL_DIRECT", psycopg_url)
    target = tmp_path / "state.json"
    assert main(["state-file", str(target)], register=REGISTER, now=NOW) == 0
    document = json.loads(target.read_text(encoding="utf-8"))
    assert list(document) == [SOURCE]
    assert document[SOURCE]["state"] == "fresh"
    assert document[SOURCE]["late"] is False
    assert LEAK_CHECK_VALUE not in target.read_text(encoding="utf-8")
    assert list(tmp_path.iterdir()) == [target]  # no temporary file left


def test_state_file_command_database_unreadable_writes_nothing(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv(
        "DATABASE_URL_DIRECT", "postgresql://nobody:hunter2@127.0.0.1:1/none?connect_timeout=2"
    )
    target = tmp_path / "state.json"
    assert main(["state-file", str(target)], register=REGISTER, now=NOW) != 0
    assert list(tmp_path.iterdir()) == []
    shown = capsys.readouterr()
    assert "hunter2" not in shown.out + shown.err
    assert "state file not written" in shown.err


def test_state_file_command_output_read_by_api_state_reader(
    conn: Conn, psycopg_url: str, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    _live(conn)
    monkeypatch.setenv("DATABASE_URL_DIRECT", psycopg_url)
    target = tmp_path / "state.json"
    assert main(["state-file", str(target)], register=REGISTER, now=NOW) == 0
    states = StateFile(target)()
    assert states is not None
    entry = states[SOURCE]
    assert entry.state == "fresh"
    assert entry.edition == 1
    assert entry.last_confirmed_at == CONFIRMED


def test_state_file_command_default_register_is_bundled_register() -> None:
    assert _REGISTER_PATH.is_file()
    assert any(r.status == "cleared" for r in load_register(_REGISTER_PATH).values())


def test_state_file_command_no_live_sources_writes_nothing(
    psycopg_url: str,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    monkeypatch.setenv("DATABASE_URL_DIRECT", psycopg_url)
    target = tmp_path / "state.json"
    assert main(["state-file", str(target)], register=REGISTER, now=NOW) == 1
    assert list(tmp_path.iterdir()) == []
    assert "no live sources found" in capsys.readouterr().err


def test_state_file_command_url_unset_says_so(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.delenv("DATABASE_URL_DIRECT", raising=False)
    assert main(["state-file", str(tmp_path / "s.json")], register=REGISTER, now=NOW) == 1
    assert "DATABASE_URL_DIRECT is not set" in capsys.readouterr().err


def test_state_file_command_missing_folder_says_so(
    conn: Conn,
    psycopg_url: str,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    _live(conn)
    monkeypatch.setenv("DATABASE_URL_DIRECT", psycopg_url)
    target = tmp_path / "missing" / "state.json"
    assert main(["state-file", str(target)], register=REGISTER, now=NOW) == 1
    assert "folder does not exist" in capsys.readouterr().err
