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


# A fake `docker`: containers are (id, labels); `ps` applies the --filter label=... itself.
Container = tuple[str, dict[str, str]]
THIS_DIR = "/repo/frontend"


def _fake_docker(
    containers: list[Container],
    rm_calls: list[list[str]] | None = None,
    ps_code: int = 0,
    failing: frozenset[str] = frozenset(),
) -> Callable[..., subprocess.CompletedProcess[str]]:
    def run(command: list[str], **_: object) -> subprocess.CompletedProcess[str]:
        if command[:2] == ["docker", "ps"]:
            wanted = [command[i + 1] for i, a in enumerate(command) if a == "--filter"]
            lines = []
            for cid, labels in containers:
                if all(
                    w.removeprefix("label=") in [f"{k}={v}" for k, v in labels.items()]
                    for w in wanted
                ):
                    lines.append(f"{cid} {labels.get('vestagraph-e2e.pid', '')}")
            return subprocess.CompletedProcess(command, ps_code, "\n".join(lines) + "\n", "")
        if rm_calls is not None:
            rm_calls.append(command)
        code = 1 if command[-1] in failing else 0
        return subprocess.CompletedProcess(command, code, "", "")

    return run


def _labels(directory: str = THIS_DIR, pid: int = 4242) -> dict[str, str]:
    return {
        "vestagraph-e2e": "1",
        "vestagraph-e2e.dir": directory,
        "vestagraph-e2e.pid": str(pid),
    }


def _dead(_pid: int) -> bool:
    return False


def _remove(
    run: Callable[..., subprocess.CompletedProcess[str]],
    alive: Callable[[int], bool] = _dead,
) -> tuple[list[str], list[str]]:
    return stop_test_servers.remove_e2e_containers(Path(THIS_DIR), run, alive)


def test_remove_e2e_containers_leftover_with_dead_pid_is_removed() -> None:
    rm_calls: list[list[str]] = []
    run = _fake_docker([("abc123", _labels()), ("def456", _labels())], rm_calls)
    assert _remove(run) == (["abc123", "def456"], [])
    assert rm_calls == [["docker", "rm", "-f", "abc123"], ["docker", "rm", "-f", "def456"]]


def test_remove_e2e_containers_other_checkouts_container_is_never_removed() -> None:
    rm_calls: list[list[str]] = []
    run = _fake_docker([("other1", _labels("/elsewhere/frontend"))], rm_calls)
    assert _remove(run) == ([], [])
    assert rm_calls == []


def test_remove_e2e_containers_running_script_is_not_removed() -> None:
    rm_calls: list[list[str]] = []
    run = _fake_docker([("live1", _labels(pid=111)), ("old1", _labels(pid=222))], rm_calls)
    assert _remove(run, alive=lambda pid: pid == 111) == (["old1"], [])
    assert rm_calls == [["docker", "rm", "-f", "old1"]]


def test_remove_e2e_containers_no_pid_label_is_treated_as_a_leftover() -> None:
    labels = _labels()
    del labels["vestagraph-e2e.pid"]
    assert _remove(_fake_docker([("nopid", labels)])) == (["nopid"], [])


def test_remove_e2e_containers_none_found_removes_nothing() -> None:
    rm_calls: list[list[str]] = []
    assert _remove(_fake_docker([], rm_calls)) == ([], [])
    assert rm_calls == []


def test_remove_e2e_containers_partial_failure_reports_both_lists() -> None:
    run = _fake_docker([("good1", _labels()), ("bad1", _labels())], failing=frozenset({"bad1"}))
    assert _remove(run) == (["good1"], ["bad1"])


def test_remove_e2e_containers_docker_missing_is_not_an_error() -> None:
    def run(command: list[str], **_: object) -> subprocess.CompletedProcess[str]:
        raise FileNotFoundError

    assert _remove(run) == ([], [])


def test_remove_e2e_containers_daemon_not_answering_is_not_an_error() -> None:
    assert _remove(_fake_docker([("a", _labels())], ps_code=1)) == ([], [])


def test_pid_is_alive_own_pid_true_and_unused_pid_false() -> None:
    import os

    assert stop_test_servers.pid_is_alive(os.getpid())
    assert not stop_test_servers.pid_is_alive(2**22 + 12345)
