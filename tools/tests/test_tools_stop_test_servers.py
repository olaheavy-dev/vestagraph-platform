"""Tests for tools/stop_test_servers.py: which processes it may stop (register line WW-27)."""

import subprocess
from collections.abc import Callable
from pathlib import Path

import pytest
import stop_test_servers

ROOT = Path("/repo/frontend")


def test_is_under_cwd_inside_frontend_is_true() -> None:
    assert stop_test_servers.is_under("/repo/frontend", ROOT)
    assert stop_test_servers.is_under("/repo/frontend/.next/standalone", ROOT)


def test_is_under_deleted_suffix_is_ignored() -> None:
    assert stop_test_servers.is_under("/repo/frontend/.next (deleted)", ROOT)


def test_is_under_other_folders_are_false() -> None:
    assert not stop_test_servers.is_under("/repo", ROOT)
    assert not stop_test_servers.is_under("/repo/frontend-other", ROOT)
    assert not stop_test_servers.is_under("/other/frontend", ROOT)


STANDALONE = "/repo/frontend/.next/standalone"
SERVER_JS = "node .next/standalone/server.js"


def test_select_only_standalone_servers_under_frontend_and_never_itself() -> None:
    processes = [
        (1, "next-server (v1", STANDALONE, "next-server (v16.4.6)"),
        (2, "next-server (v1", STANDALONE + " (deleted)", "next-server (v16.4.6)"),
        (3, "node", "/repo/frontend", SERVER_JS),
        (4, "node", "/elsewhere", SERVER_JS),
        (5, "python3", STANDALONE, "python3 x.py"),
        (6, "node", "/repo/frontend", SERVER_JS),
    ]
    assert stop_test_servers.select(processes, ROOT, excluded=frozenset({6})) == [1, 2, 3]


def test_select_next_dev_server_is_not_selected() -> None:
    # `next dev` also renames its server `next-server`, but runs from frontend/ itself.
    processes = [
        (1, "next-server (v1", "/repo/frontend", "next-server (v16.4.6)"),
        (2, "node", "/repo/frontend", "node /repo/frontend/node_modules/.bin/next dev"),
    ]
    assert stop_test_servers.select(processes, ROOT, excluded=frozenset()) == []


def test_select_vitest_and_pnpm_node_processes_are_not_selected() -> None:
    processes = [
        (1, "node", "/repo/frontend", "node /repo/frontend/node_modules/vitest/vitest.mjs run"),
        (2, "node", "/repo/frontend", "node /usr/local/bin/pnpm --dir frontend test"),
    ]
    assert stop_test_servers.select(processes, ROOT, excluded=frozenset()) == []


def test_select_standalone_server_js_is_selected() -> None:
    processes = [(7, "node", "/repo/frontend", "node .next/standalone/server.js")]
    assert stop_test_servers.select(processes, ROOT, excluded=frozenset()) == [7]


def test_select_nothing_matches_returns_empty() -> None:
    assert (
        stop_test_servers.select(
            [(9, "bash", "/repo/frontend", "bash")], ROOT, excluded=frozenset({1})
        )
        == []
    )


def test_select_ancestor_node_under_frontend_is_not_selected() -> None:
    processes = [
        (10, "node", "/repo/frontend", SERVER_JS),  # an ancestor that happens to match
        (11, "make", "/repo", "make"),
        (20, "next-server (v1", STANDALONE, "next-server (v16.4.6)"),
    ]
    assert stop_test_servers.select(processes, ROOT, excluded=frozenset({10, 11})) == [20]


def test_stop_permission_error_is_reported_and_skipped(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    def fake_kill(pid: int, sig: int) -> None:
        if pid == 1:
            raise PermissionError
        if pid == 2:
            raise ProcessLookupError

    monkeypatch.setattr("os.kill", fake_kill)
    assert stop_test_servers.stop([1, 2, 3]) == [3]
    assert "Not allowed to stop process 1" in capsys.readouterr().out


def test_protected_pids_contains_own_pid_and_parent() -> None:
    import os

    pids = stop_test_servers.protected_pids()
    assert os.getpid() in pids
    assert os.getppid() in pids


def _fake_docker(
    ps_out: str = "", ps_code: int = 0, rm_calls: list[list[str]] | None = None
) -> Callable[..., subprocess.CompletedProcess[str]]:

    def run(command: list[str], **_: object) -> subprocess.CompletedProcess[str]:
        if command[:2] == ["docker", "ps"]:
            assert command == ["docker", "ps", "-aq", "--filter", "label=vestagraph-e2e=1"]
            return subprocess.CompletedProcess(command, ps_code, ps_out, "")
        if rm_calls is not None:
            rm_calls.append(command)
        return subprocess.CompletedProcess(command, 0, "", "")

    return run


def test_remove_e2e_containers_removes_each_labelled_container() -> None:
    rm_calls: list[list[str]] = []
    run = _fake_docker("abc123\ndef456\n", rm_calls=rm_calls)
    assert stop_test_servers.remove_e2e_containers(run) == ["abc123", "def456"]
    assert rm_calls == [["docker", "rm", "-f", "abc123", "def456"]]


def test_remove_e2e_containers_none_found_removes_nothing() -> None:
    rm_calls: list[list[str]] = []
    assert stop_test_servers.remove_e2e_containers(_fake_docker("\n", rm_calls=rm_calls)) == []
    assert rm_calls == []


def test_remove_e2e_containers_docker_missing_is_not_an_error() -> None:
    def run(command: list[str], **_: object) -> subprocess.CompletedProcess[str]:
        raise FileNotFoundError

    assert stop_test_servers.remove_e2e_containers(run) == []


def test_remove_e2e_containers_daemon_not_answering_is_not_an_error() -> None:
    assert stop_test_servers.remove_e2e_containers(_fake_docker("", ps_code=1)) == []
