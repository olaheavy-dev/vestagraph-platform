"""Fails when a file still holds a merge-conflict marker (#372).

Checks every file git tracks, plus untracked files that are not ignored, for a line that is
exactly seven ``<``, ``=`` or ``>`` followed by a space or the end of the line. Binary files
(any NUL byte) and symbolic links (git stores only the link's target path) are skipped. A
Markdown heading underlined with exactly seven ``=`` also counts, as in ``git diff --check``:
use a ``#`` heading instead. Run from ``make check``: ``python tools/conflict_markers.py [root]``.
Standard library only.
"""

import os
import re
import subprocess
import sys
from collections.abc import Sequence
from pathlib import Path

_MARKER = re.compile(rb"^(<{7}|={7}|>{7})(?: |$)")


def _files(root: Path) -> list[str]:
    listing = subprocess.run(
        ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"],  # noqa: S607
        cwd=root,
        capture_output=True,
        check=True,
    ).stdout
    return sorted({os.fsdecode(name) for name in listing.split(b"\0") if name})


def find_markers(root: Path) -> list[str]:
    """Each marker as ``path:line: text``, in file order."""
    found: list[str] = []
    for name in _files(root):
        path = root / name
        # A symbolic link, a file deleted but still in the index, or a submodule.
        if path.is_symlink() or not path.is_file():
            continue
        content = path.read_bytes()
        if b"\0" in content:
            continue
        for number, line in enumerate(content.splitlines(), start=1):
            if _MARKER.match(line):
                text = line.decode(errors="replace").rstrip()
                found.append(f"{name}:{number}: {text}")
    return found


def main(arguments: Sequence[str] | None = None) -> int:
    given = list(sys.argv[1:] if arguments is None else arguments)
    root = Path(given[0]) if given else Path.cwd()
    found = find_markers(root)
    if found:
        print("Merge-conflict markers found; resolve them:")  # noqa: T201
        for line in found:
            print(f"  {line}")  # noqa: T201
        return 1
    print("Conflict markers: no merge-conflict markers found.")  # noqa: T201
    return 0


if __name__ == "__main__":
    sys.exit(main())
