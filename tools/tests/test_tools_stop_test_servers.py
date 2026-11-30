"""Tests for tools/stop_test_servers.py: which processes it may stop (register line WW-27)."""

from pathlib import Path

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


def test_select_only_servers_under_frontend_and_never_itself() -> None:
    processes = [
        (1, "next-server (v1", "/repo/frontend"),
        (2, "node", "/repo/frontend/.next (deleted)"),
        (3, "node", "/elsewhere"),
        (4, "python3", "/repo/frontend"),
        (5, "node", "/repo/frontend"),
    ]
    assert stop_test_servers.select(processes, ROOT, excluded=frozenset({5})) == [1, 2]


def test_select_nothing_matches_returns_empty() -> None:
    assert (
        stop_test_servers.select([(9, "bash", "/repo/frontend")], ROOT, excluded=frozenset({1}))
        == []
    )


def test_select_ancestor_node_under_frontend_is_not_selected() -> None:
    processes = [
        (10, "node", "/repo/frontend"),  # pnpm or an agent CLI that started this command
        (11, "make", "/repo"),
        (12, "python3", "/repo"),
        (20, "next-server (v1", "/repo/frontend"),
    ]
    assert stop_test_servers.select(processes, ROOT, excluded=frozenset({10, 11, 12})) == [20]


def test_protected_pids_contains_own_pid_and_parent() -> None:
    import os

    pids = stop_test_servers.protected_pids()
    assert os.getpid() in pids
    assert os.getppid() in pids
