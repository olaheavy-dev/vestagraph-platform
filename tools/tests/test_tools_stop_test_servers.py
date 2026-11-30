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
    assert stop_test_servers.select(processes, ROOT, own_pid=5) == [1, 2]


def test_select_nothing_matches_returns_empty() -> None:
    assert stop_test_servers.select([(9, "bash", "/repo/frontend")], ROOT, own_pid=1) == []
