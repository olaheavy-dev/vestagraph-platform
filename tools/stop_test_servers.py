"""Stop leftover Next.js test servers started from this repository's `frontend/` folder (WW-27).

Run it with `make stop-test-servers`. It stops ONLY `next-server` and `node` processes whose
working directory is inside `<repository>/frontend` (a "(deleted)" suffix on the directory is
ignored, because a rebuilt `.next` folder can leave it). It prints each PID it stops, or
"No leftover test servers.".

Linux reads /proc. macOS has no /proc, so it falls back to `lsof -a -d cwd -p <pid>`: best effort,
not tested in CI. Other processes are never touched.
"""

import os
import signal
import subprocess
import sys
from pathlib import Path

FRONTEND = Path(__file__).resolve().parents[1] / "frontend"


def is_server_name(name: str) -> bool:
    """True for the process names this script may stop (the kernel cuts names to 15 characters)."""
    return name == "node" or name.startswith("next-server")


def is_under(cwd: str, root: Path) -> bool:
    """True when `cwd` (as /proc or lsof prints it) is `root` or a folder inside it."""
    cleaned = cwd.removesuffix(" (deleted)")
    path = Path(cleaned)
    return path == root or root in path.parents


def select(
    processes: list[tuple[int, str, str]], root: Path, excluded: frozenset[int]
) -> list[int]:
    """PIDs of (pid, name, cwd) entries that are servers working under `root`.

    `excluded` holds this script's PID and every ancestor's, so it never stops its caller.
    """
    return [
        pid
        for pid, name, cwd in processes
        if pid not in excluded and is_server_name(name) and is_under(cwd, root)
    ]


def _parent_of(pid: int) -> int:
    """The parent PID of `pid`, or 0 when it cannot be read."""
    if Path("/proc/self").exists():
        try:
            for line in Path(f"/proc/{pid}/status").read_text(encoding="utf-8").splitlines():
                if line.startswith("PPid:"):
                    return int(line.split()[1])
        except OSError, ValueError, IndexError:
            return 0
        return 0
    out = subprocess.run(  # noqa: S603
        ["ps", "-o", "ppid=", "-p", str(pid)],  # noqa: S607
        capture_output=True,
        text=True,
        check=False,
    ).stdout.strip()
    return int(out) if out.isdigit() else 0


def protected_pids() -> frozenset[int]:
    """This process and its whole parent chain up to PID 1."""
    chain: set[int] = set()
    pid = os.getpid()
    while pid > 0 and pid not in chain:
        chain.add(pid)
        pid = _parent_of(pid)
    return frozenset(chain)


def _linux_processes() -> list[tuple[int, str, str]]:
    found: list[tuple[int, str, str]] = []
    for entry in Path("/proc").iterdir():
        if not entry.name.isdigit():
            continue
        try:
            name = (entry / "comm").read_text(encoding="utf-8").strip()
            cwd = os.readlink(entry / "cwd")
        except OSError:
            continue
        found.append((int(entry.name), name, cwd))
    return found


def _macos_processes() -> list[tuple[int, str, str]]:
    listing = subprocess.run(
        ["ps", "-axo", "pid=,comm="],  # noqa: S607
        capture_output=True,
        text=True,
        check=False,
    ).stdout
    found: list[tuple[int, str, str]] = []
    for line in listing.splitlines():
        pid_text, _, comm = line.strip().partition(" ")
        name = Path(comm.strip()).name
        if not pid_text.isdigit() or not is_server_name(name):
            continue
        lsof = subprocess.run(  # noqa: S603
            ["lsof", "-a", "-d", "cwd", "-Fn", "-p", pid_text],  # noqa: S607
            capture_output=True,
            text=True,
            check=False,
        ).stdout
        cwd = next((row[1:] for row in lsof.splitlines() if row.startswith("n")), "")
        found.append((int(pid_text), name, cwd))
    return found


def main() -> int:
    processes = _linux_processes() if Path("/proc/self").exists() else _macos_processes()
    pids = select(processes, FRONTEND, protected_pids())
    for pid in pids:
        try:
            os.kill(pid, signal.SIGTERM)
        except ProcessLookupError:
            continue
        sys.stdout.write(f"Stopped test server {pid}\n")
    if not pids:
        sys.stdout.write("No leftover test servers.\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
