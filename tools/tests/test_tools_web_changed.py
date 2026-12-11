"""The change check for `make check-fast` (#542, WW-36): browser tests only on web changes."""

import subprocess
from pathlib import Path

import pytest
from web_changed import SKIP, changed_paths, main, web_app_changed


def _git(root: Path, *args: str) -> None:
    subprocess.run(["git", *args], cwd=root, check=True, capture_output=True)  # noqa: S603, S607 - git on PATH


def _write(root: Path, name: str, text: str = "x\n") -> None:
    path = root / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text)


@pytest.fixture
def repo(tmp_path: Path) -> Path:
    """A clone whose `origin/main` holds a web file, a spec and a Python file; HEAD branches off."""
    origin = tmp_path / "origin"
    origin.mkdir()
    _git(origin, "init", "-q", "-b", "main")
    _git(origin, "config", "user.email", "test@example.invalid")
    _git(origin, "config", "user.name", "Test")
    _write(origin, "frontend/src/page.tsx")
    _write(origin, "docs/specs/a.feature")
    _write(origin, "packages/p/x.py")
    _git(origin, "add", "-A")
    _git(origin, "commit", "-qm", "base")
    clone = tmp_path / "clone"
    _git(tmp_path, "clone", "-q", str(origin), str(clone))
    _git(clone, "config", "user.email", "test@example.invalid")
    _git(clone, "config", "user.name", "Test")
    _git(clone, "switch", "-q", "-c", "feat/x")
    return clone


@pytest.mark.parametrize("path", ["frontend/src/page.tsx", "frontend/package.json"])
def test_web_app_changed_frontend_path_is_true(path: str) -> None:
    assert web_app_changed(["packages/p/x.py", path]) is True


def test_web_app_changed_spec_path_is_true() -> None:
    assert web_app_changed(["docs/specs/pilot/area-glance.feature"]) is True


def test_web_app_changed_python_only_is_false() -> None:
    assert web_app_changed(["packages/p/x.py", "docs/planning/status.md", "tools/x.py"]) is False


@pytest.mark.parametrize("path", ["Makefile", ".node-version"])
def test_web_app_changed_root_build_file_is_true(path: str) -> None:
    assert web_app_changed([path]) is True


@pytest.mark.parametrize("path", ["docs/Makefile", ".node-version.bak", "Makefile.local"])
def test_web_app_changed_similar_root_name_is_false(path: str) -> None:
    assert web_app_changed([path]) is False


@pytest.mark.parametrize("path", ["frontend-notes.md", "docs/specsheet.md", "docs/frontend/a.md"])
def test_web_app_changed_similar_prefix_is_false(path: str) -> None:
    assert web_app_changed([path]) is False


def test_web_app_changed_empty_is_false() -> None:
    assert web_app_changed([]) is False


def test_changed_paths_committed_change_is_listed(repo: Path) -> None:
    _write(repo, "packages/p/x.py", "y\n")
    _git(repo, "commit", "-qam", "change")

    assert changed_paths(repo) == ["packages/p/x.py"]


def test_changed_paths_uncommitted_change_is_listed(repo: Path) -> None:
    _write(repo, "frontend/src/page.tsx", "y\n")

    assert changed_paths(repo) == ["frontend/src/page.tsx"]


def test_changed_paths_untracked_spec_is_listed(repo: Path) -> None:
    _write(repo, "docs/specs/new.feature")

    assert changed_paths(repo) == ["docs/specs/new.feature"]


def test_changed_paths_deleted_frontend_file_is_listed(repo: Path) -> None:
    _git(repo, "rm", "-q", "frontend/src/page.tsx")
    _git(repo, "commit", "-qm", "delete")

    assert changed_paths(repo) == ["frontend/src/page.tsx"]


def test_changed_paths_rename_out_of_frontend_lists_old_path(repo: Path) -> None:
    (repo / "docs/notes").mkdir(parents=True)
    _git(repo, "mv", "frontend/src/page.tsx", "docs/notes/page.tsx")
    _git(repo, "commit", "-qm", "move")

    paths = changed_paths(repo)

    assert paths == ["docs/notes/page.tsx", "frontend/src/page.tsx"]
    assert web_app_changed(paths) is True


def test_changed_paths_ignored_file_is_not_listed(repo: Path) -> None:
    _write(repo, ".gitignore", "frontend/.next/\n")
    _git(repo, "add", ".gitignore")
    _git(repo, "commit", "-qm", "ignore")
    _write(repo, "frontend/.next/build.txt")

    assert changed_paths(repo) == [".gitignore"]


def test_changed_paths_no_base_ref_returns_none(repo: Path) -> None:
    assert changed_paths(repo, base_ref="origin/missing") is None


def test_main_web_change_returns_0(repo: Path, capsys: pytest.CaptureFixture[str]) -> None:
    _write(repo, "frontend/src/page.tsx", "y\n")

    assert main([str(repo)]) == 0
    assert "Web app changed (1 file," in capsys.readouterr().out


def test_main_python_change_returns_skip(repo: Path, capsys: pytest.CaptureFixture[str]) -> None:
    _write(repo, "packages/p/x.py", "y\n")

    assert main([str(repo)]) == SKIP
    assert "browser tests skipped" in capsys.readouterr().out


def test_main_no_base_ref_says_run(repo: Path, capsys: pytest.CaptureFixture[str]) -> None:
    _git(repo, "update-ref", "-d", "refs/remotes/origin/main")

    assert main([str(repo)]) == 0
    assert "Could not compare with origin/main" in capsys.readouterr().out


def test_skip_code_is_not_a_crash_code() -> None:
    # Python exits 1 on an uncaught exception; make runs the browser tests on any code but SKIP.
    assert SKIP not in (0, 1, 2)
