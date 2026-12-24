"""Release gate (#706): the two checks that stand in for the founder's approval of a release.

`ci`     waits until the CI workflow has passed on main for the commit, and fails if it did not.
`order`  reads which commit is live now and refuses to replace it with an older one. A manual run
         (`--manual`) may go back: that is the rollback. It writes `live_commit` to GITHUB_OUTPUT,
         so a failed release can wait for that commit to be live again.

The release workflows run this on the runner's own python3 (3.12). Standard library only.
"""

import argparse
import http.client
import json
import os
import re
import subprocess
import sys
import time
import urllib.request
from collections.abc import Callable, Sequence
from pathlib import Path
from typing import Any

REQUEST_TIMEOUT_S = 10
FULL_SHA = re.compile(r"[0-9a-f]{40}")


def _say(message: str, *, error: bool = False) -> None:
    (sys.stderr if error else sys.stdout).write(message + "\n")


def fetch_json(url: str, token: str | None = None) -> Any:
    """Fetch JSON. The headers stop Cloudflare's browser checks from challenging the request."""
    headers = {"Cache-Control": "no-cache", "User-Agent": "vestagraph-release-gate"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    request = urllib.request.Request(url, headers=headers)  # noqa: S310 - the URL comes from the workflow
    with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT_S) as response:  # noqa: S310
        return json.loads(response.read())


def ci_result(data: Any, commit: str) -> str | None:
    """The conclusion of the newest CI run for `commit`, or None while there is none or it runs."""
    runs = data.get("workflow_runs") if isinstance(data, dict) else None
    ours = [
        run
        for run in runs or []
        if run.get("head_sha") == commit
        and run.get("event") == "push"
        and run.get("head_branch") == "main"
    ]
    if not ours:
        return None
    newest = max(ours, key=lambda run: int(run["run_number"]))
    return str(newest.get("conclusion")) if newest.get("status") == "completed" else None


def wait_for_ci(
    fetch: Callable[[], Any], commit: str, timeout_s: float, interval_s: float
) -> str | None:
    """Poll (at least once) until CI has finished for `commit`; None if `timeout_s` passes."""
    deadline = time.monotonic() + timeout_s
    while True:
        try:
            result = ci_result(fetch(), commit)
        except (OSError, http.client.HTTPException, ValueError):
            result = None  # A failed request counts as "not finished yet".
        if result is not None:
            return result
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            return None
        time.sleep(max(0.0, min(interval_s, remaining)))


def live_commit(fetch: Callable[[], Any]) -> str | None:
    """The full commit the live health page reports, or None if it cannot be read."""
    try:
        data = fetch()
    except (OSError, http.client.HTTPException, ValueError):
        return None
    commit = data.get("commit") if isinstance(data, dict) else None
    return commit if isinstance(commit, str) and FULL_SHA.fullmatch(commit) else None


def is_ancestor(older: str, newer: str) -> bool:
    """True if `older` is `newer` or comes before it in the git history."""
    command = ["git", "merge-base", "--is-ancestor", older, newer]
    return subprocess.run(command, check=False, capture_output=True).returncode == 0  # noqa: S603


def refusal(
    commit: str, live: str | None, *, manual: bool, ancestor: Callable[[str, str], bool]
) -> str | None:
    """Why this release must stop, or None if it may go on."""
    if manual:
        return None
    if live is None:
        return "The live commit cannot be read, so the order cannot be checked."
    if not ancestor(live, commit):
        return f"The live commit {live} is not part of {commit}: this release is older."
    return None


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    ci = commands.add_parser("ci", help="wait for CI on main")
    ci.add_argument("--repo", required=True, help="owner/name")
    ci.add_argument("--commit", required=True)
    ci.add_argument("--timeout", type=int, default=2400, help="seconds to wait (default 2400)")
    ci.add_argument("--interval", type=int, default=20, help="seconds between polls (default 20)")
    order = commands.add_parser("order", help="never replace the live commit with an older one")
    order.add_argument("--url", required=True, help="live health page URL")
    order.add_argument("--commit", required=True)
    order.add_argument("--manual", action="store_true", help="a manual run: may go back")
    args = parser.parse_args(argv)

    if args.command == "ci":
        url = (
            f"https://api.github.com/repos/{args.repo}/actions/workflows/ci.yml/runs"
            f"?head_sha={args.commit}&branch=main&event=push"
        )
        token = os.environ.get("GH_TOKEN")
        result = wait_for_ci(
            lambda: fetch_json(url, token), args.commit, args.timeout, args.interval
        )
        if result == "success":
            _say(f"CI passed on main for {args.commit}")
            return 0
        reason = f"ended as {result}" if result else f"did not finish within {args.timeout} s"
        _say(f"CI {reason} for {args.commit}. Nothing was released.", error=True)
        return 1

    live = live_commit(lambda: fetch_json(args.url))
    stop = refusal(args.commit, live, manual=args.manual, ancestor=is_ancestor)
    if stop:
        _say(
            f"{stop} Nothing was released. To release it anyway, run this workflow by hand "
            "with the commit.",
            error=True,
        )
        return 1
    _say(f"Live now: {live or 'unknown'}. Releasing {args.commit}.")
    output = os.environ.get("GITHUB_OUTPUT")
    if output:
        with Path(output).open("a", encoding="utf-8") as file:
            file.write(f"live_commit={live or ''}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
