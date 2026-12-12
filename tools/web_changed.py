"""Says whether the web app changed, for ``make check-fast``'s browser tests (#542, WW-36).

Compares the working tree with the merge base of HEAD and ``origin/main``: committed and
uncommitted changes (``git diff --name-only --no-renames``, so a file moved out of a folder
still counts for the old folder), deletions, and untracked files that are not ignored. The web
app is anything under ``frontend/`` or ``docs/specs/`` (the scenarios the browser tests run),
plus the root ``Makefile`` (the ``frontend-e2e`` recipe) and ``.node-version``. Exit ``SKIP``
(10) means skip the browser tests; any other code, including a crash's 1, runs them. When git
cannot compare (no ``origin/main``, for example), it says so and exits 0: it never skips on a
guess. CI never uses
this: it runs the full ``make check``. Run from ``make check-fast``:
``python tools/web_changed.py [root]``. Standard library only.
"""

import os
import subprocess
import sys
from collections.abc import Iterable, Sequence
from pathlib import Path

WEB_PREFIXES: tuple[str, ...] = ("frontend/", "docs/specs/")
WEB_ROOT_FILES: frozenset[str] = frozenset({"Makefile", ".node-version"})
SKIP = 10
BASE_REF = "origin/main"


def web_app_changed(paths: Iterable[str]) -> bool:
    """True when any path is under ``frontend/`` or ``docs/specs/``, or is a root build file."""
    return any(path.startswith(WEB_PREFIXES) or path in WEB_ROOT_FILES for path in paths)


def _git(root: Path, *args: str) -> bytes:
    return subprocess.run(  # noqa: S603 - fixed git arguments, no shell
        ["git", *args],  # noqa: S607 - git on PATH
        cwd=root,
        capture_output=True,
        check=True,
    ).stdout


def _names(listing: bytes) -> set[str]:
    return {os.fsdecode(name) for name in listing.split(b"\0") if name}


def changed_paths(root: Path, base_ref: str = BASE_REF) -> list[str] | None:
    """Paths that differ from the merge base with ``base_ref``, sorted; None if there is none."""
    try:
        base = _git(root, "merge-base", "HEAD", base_ref).decode().strip()
        diff = _git(root, "diff", "--name-only", "--no-renames", "-z", base)
        untracked = _git(root, "ls-files", "-z", "--others", "--exclude-standard")
    except subprocess.CalledProcessError, OSError:
        return None
    return sorted(_names(diff) | _names(untracked))


def main(argv: Sequence[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else list(argv)
    root = Path(args[0]) if args else Path.cwd()
    paths = changed_paths(root)
    if paths is None:
        print(  # noqa: T201
            f"Could not compare with {BASE_REF} (no merge base; run 'git fetch'): "
            "running the browser tests."
        )
        return 0
    web = [path for path in paths if web_app_changed([path])]
    if web:
        files = "file" if len(web) == 1 else "files"
        print(  # noqa: T201
            f"Web app changed ({len(web)} {files}, under frontend/ or docs/specs/ or root build): "
            "running the browser tests in one variant."
        )
        return 0
    print(  # noqa: T201
        f"No web app change (frontend/, docs/specs/, Makefile, .node-version) since {BASE_REF}: "
        "browser tests skipped (CI runs them all)."
    )
    return SKIP


if __name__ == "__main__":
    sys.exit(main())
