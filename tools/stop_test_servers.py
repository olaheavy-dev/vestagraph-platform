"""Stop the leftover Playwright e2e web server from this repository's `frontend/` folder (WW-27).

Run it with `make stop-test-servers`. Playwright starts `node .next/standalone/server.js` from
`frontend/` (see `frontend/playwright.config.ts`); the server changes into `.next/standalone` and
renames itself `next-server`. This script stops only:

- a process named `next-server*` whose working directory is inside
  `<repository>/frontend/.next/standalone`, or
- a `node` process whose command line contains `.next/standalone/server.js` and whose working
  directory is inside `<repository>/frontend`.

It never stops `next dev` (its working directory is `frontend/` itself), Vitest, pnpm or any other
process, and never this script's own parent chain. A "(deleted)" suffix on the directory is ignored,
because a rebuilt `.next` folder can leave it. A process it may not signal is reported and skipped.
It prints each PID it stops, or "No leftover test servers.".

It also removes this checkout's leftover browser containers from `E2E_DOCKER=1` runs.
`frontend/scripts/e2e-docker.sh` labels each one `vestagraph-e2e=1`, `vestagraph-e2e.dir=<this
frontend folder>` and `vestagraph-e2e.pid=<the script's PID>`; a container is removed (`docker rm
-f`) only when its folder is this one and that PID is no longer running, so another checkout's
container, or one a running test run uses, is never touched. It prints each removed container id,
and does nothing, with no error, when Docker is not installed, does not answer or has none.
"""

import os
import signal
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path

FRONTEND = Path(__file__).resolve().parents[1] / "frontend"


STANDALONE_SERVER = ".next/standalone/server.js"

# (pid, process name, working directory, command line)
Process = tuple[int, str, str, str]


def is_under(cwd: str, root: Path) -> bool:
    """True when `cwd` (as /proc or lsof prints it) is `root` or a folder inside it."""
    cleaned = cwd.removesuffix(" (deleted)")
    path = Path(cleaned)
    return path == root or root in path.parents


def is_e2e_server(name: str, cwd: str, cmdline: str, root: Path) -> bool:
    """True for Playwright's standalone Next.js server and nothing else."""
    if name.startswith("next-server"):
        return is_under(cwd, root / ".next" / "standalone")
    return name == "node" and STANDALONE_SERVER in cmdline and is_under(cwd, root)


def select(processes: list[Process], root: Path, excluded: frozenset[int]) -> list[int]:
    """PIDs of the e2e servers among `processes`, never one in `excluded`.

    `excluded` holds this script's PID and every ancestor's, so it never stops its caller.
    """
    return [
        pid
        for pid, name, cwd, cmdline in processes
        if pid not in excluded and is_e2e_server(name, cwd, cmdline, root)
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


def _linux_processes() -> list[Process]:
    found: list[Process] = []
    for entry in Path("/proc").iterdir():
        if not entry.name.isdigit():
            continue
        try:
            name = (entry / "comm").read_text(encoding="utf-8").strip()
            cwd = os.readlink(entry / "cwd")
            cmdline = (entry / "cmdline").read_bytes().replace(b"\0", b" ").decode(errors="replace")
        except OSError:
            continue
        found.append((int(entry.name), name, cwd, cmdline))
    return found


def _macos_processes() -> list[Process]:
    listing = subprocess.run(
        ["ps", "-axo", "pid=,command="],  # noqa: S607
        capture_output=True,
        text=True,
        check=False,
    ).stdout
    found: list[Process] = []
    for line in listing.splitlines():
        pid_text, _, command = line.strip().partition(" ")
        command = command.strip()
        name = Path(command.split(" ")[0]).name
        if not pid_text.isdigit() or not (
            name.startswith("next-server") or (name == "node" and STANDALONE_SERVER in command)
        ):
            continue
        lsof = subprocess.run(  # noqa: S603
            ["lsof", "-a", "-d", "cwd", "-Fn", "-p", pid_text],  # noqa: S607
            capture_output=True,
            text=True,
            check=False,
        ).stdout
        cwd = next((row[1:] for row in lsof.splitlines() if row.startswith("n")), "")
        found.append((int(pid_text), name, cwd, command))
    return found


def stop(pids: list[int]) -> list[int]:
    """Send SIGTERM to each PID; return those stopped. A PID that is gone or not ours is skipped."""
    stopped: list[int] = []
    for pid in pids:
        try:
            os.kill(pid, signal.SIGTERM)
        except ProcessLookupError:
            continue
        except PermissionError:
            sys.stdout.write(f"Not allowed to stop process {pid}; skipped.\n")
            continue
        stopped.append(pid)
    return stopped


E2E_LABEL = "vestagraph-e2e=1"
E2E_DIR_LABEL = "vestagraph-e2e.dir"
E2E_PID_LABEL = "vestagraph-e2e.pid"


def pid_is_alive(pid: int) -> bool:
    """True when a process with this PID exists (/proc on Linux, `os.kill(pid, 0)` elsewhere)."""
    if Path("/proc/self").exists():
        return Path(f"/proc/{pid}").exists()
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    return True


def remove_e2e_containers(
    frontend: Path = FRONTEND,
    run: Callable[..., subprocess.CompletedProcess[str]] = subprocess.run,
    alive: Callable[[int], bool] = pid_is_alive,
) -> tuple[list[str], list[str]]:
    """Remove this checkout's leftover E2E_DOCKER browser containers; return (removed, failed).

    Only a container labelled `vestagraph-e2e=1` and `vestagraph-e2e.dir=<this frontend folder>`,
    whose `vestagraph-e2e.pid` (the `e2e-docker.sh` process) is no longer running, is removed:
    another checkout's container, or one a running script still uses, is left alone.
    """
    try:
        listing = run(
            [
                "docker",
                "ps",
                "-a",
                "--filter",
                f"label={E2E_LABEL}",
                "--filter",
                f"label={E2E_DIR_LABEL}={frontend}",
                "--format",
                '{{.ID}} {{.Label "' + E2E_PID_LABEL + '"}}',
            ],
            capture_output=True,
            text=True,
            check=False,
        )
    except OSError:  # Docker is not installed
        return [], []
    if listing.returncode != 0:
        return [], []
    removed: list[str] = []
    failed: list[str] = []
    for line in listing.stdout.splitlines():
        container, _, pid_text = line.strip().partition(" ")
        if not container or (pid_text.strip().isdigit() and alive(int(pid_text))):
            continue
        result = run(["docker", "rm", "-f", container], capture_output=True, text=True, check=False)
        (removed if result.returncode == 0 else failed).append(container)
    return removed, failed


def main() -> int:
    processes = _linux_processes() if Path("/proc/self").exists() else _macos_processes()
    stopped = stop(select(processes, FRONTEND, protected_pids()))
    for pid in stopped:
        sys.stdout.write(f"Stopped test server {pid}\n")
    removed, failed = remove_e2e_containers()
    for container in removed:
        sys.stdout.write(f"Removed test browser container {container}\n")
    for container in failed:
        sys.stdout.write(f"Could not remove test browser container {container}\n")
    if not stopped and not removed and not failed:
        sys.stdout.write("No leftover test servers.\n")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
