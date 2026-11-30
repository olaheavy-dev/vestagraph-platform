"""The conflict-marker check (#372): leftover merge-conflict markers fail `make check`."""

import subprocess
from pathlib import Path

import pytest
from conflict_markers import find_markers, main


def _repository(tmp_path: Path, files: dict[str, bytes]) -> Path:
    subprocess.run(["git", "init", "-q", str(tmp_path)], check=True)  # noqa: S603, S607 - git on PATH
    for name, content in files.items():
        path = tmp_path / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
    return tmp_path


@pytest.mark.parametrize(
    "line",
    ["<<<<<<< HEAD", "=======", ">>>>>>> feat/x", "<<<<<<<", "=======  "],
)
def test_find_markers_marker_line_is_reported(tmp_path: Path, line: str) -> None:
    root = _repository(tmp_path, {"docs/a.md": f"# Title\n{line}\ntext\n".encode()})

    assert find_markers(root) == [f"docs/a.md:2: {line.rstrip()}"]


@pytest.mark.parametrize(
    "line",
    ["========", "<<<<<<<<", "a <<<<<<< b", " =======", "=======x", "==="],
)
def test_find_markers_lines_that_are_not_markers_pass(tmp_path: Path, line: str) -> None:
    # Eight or more characters, text before or right after the marker, or a leading space.
    root = _repository(tmp_path, {"a.md": f"{line}\n".encode()})

    assert find_markers(root) == []


def test_find_markers_ignored_and_binary_files_are_skipped(tmp_path: Path) -> None:
    root = _repository(
        tmp_path,
        {
            ".gitignore": b"build/\n",
            "build/out.txt": b"<<<<<<< HEAD\n",
            "image.png": b"\x89PNG\x00\n=======\n",
        },
    )

    assert find_markers(root) == []


def test_find_markers_crlf_marker_line_is_reported(tmp_path: Path) -> None:
    root = _repository(tmp_path, {"a.txt": b"one\r\n=======\r\ntwo\r\n"})

    assert find_markers(root) == ["a.txt:2: ======="]


def test_find_markers_deleted_tracked_file_is_skipped(tmp_path: Path) -> None:
    root = _repository(tmp_path, {"gone.md": b"fine\n"})
    subprocess.run(["git", "add", "gone.md"], cwd=root, check=True)  # noqa: S607
    (root / "gone.md").unlink()

    assert find_markers(root) == []


def test_find_markers_symlink_is_skipped(tmp_path: Path) -> None:
    outside = tmp_path / "outside.txt"
    outside.write_bytes(b"<<<<<<< HEAD\n")
    root = _repository(tmp_path / "repo", {"a.md": b"fine\n"})
    (root / "link.txt").symlink_to(outside)

    assert find_markers(root) == []


def test_find_markers_untracked_file_is_checked(tmp_path: Path) -> None:
    root = _repository(tmp_path, {"new.py": b"x = 1\n>>>>>>> main\n"})

    assert find_markers(root) == ["new.py:2: >>>>>>> main"]


def test_main_markers_found_exits_1_and_lists_them(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    root = _repository(tmp_path, {"a.md": b"=======\n"})

    assert main([str(root)]) == 1
    assert "a.md:1: =======" in capsys.readouterr().out


def test_main_no_markers_exits_0(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    root = _repository(tmp_path, {"a.md": b"fine\n"})

    assert main([str(root)]) == 0
    assert "no merge-conflict markers" in capsys.readouterr().out
