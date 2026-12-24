"""Release gate (#706): the checks that stand in for the founder's approval of a release.

`ci`        waits until the CI workflow has passed on main for the commit, and fails if it did not.
`order`     reads which commit is live now and refuses to replace it with an older one. A manual run
            (`--manual`, which the founder approves) may go back: that is the rollback. It writes
            `live_commit` to GITHUB_OUTPUT.
`previous`  finds the image of the live commit, so a failed release can be undone. It fails, before
            anything is pushed, if that image cannot be read. It writes `digest` to GITHUB_OUTPUT.
`undo`      points the `production` tag back at that image and checks that it did.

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
import urllib.error
import urllib.request
from collections.abc import Callable, Sequence
from pathlib import Path
from typing import Any

REQUEST_TIMEOUT_S = 10
REGISTRY_TRIES = 3
FULL_SHA = re.compile(r"[0-9a-f]{40}")
DIGEST = re.compile(r"sha256:[0-9a-f]{64}")
# GitHub's answers that waiting does not change: a wrong token, missing rights or a wrong address.
PERMANENT_ERRORS = {401, 403, 404}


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
        except urllib.error.HTTPError as error:
            if error.code in PERMANENT_ERRORS:
                return f"unknown (GitHub answered {error.code})"
            result = None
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


def wait_for_live_commit(
    fetch: Callable[[], Any], timeout_s: float, interval_s: float
) -> str | None:
    """Poll (at least once) until the live page reports a commit; None if `timeout_s` passes."""
    deadline = time.monotonic() + timeout_s
    while True:
        commit = live_commit(fetch)
        remaining = deadline - time.monotonic()
        if commit is not None or remaining <= 0:
            return commit
        time.sleep(max(0.0, min(interval_s, remaining)))


def docker_imagetools(*args: str) -> str | None:
    """Run `docker buildx imagetools`; its output, or None if it failed (its error is shown)."""
    command = ["docker", "buildx", "imagetools", *args]
    done = subprocess.run(command, check=False, stdout=subprocess.PIPE, text=True)  # noqa: S603
    return done.stdout.strip() if done.returncode == 0 else None


def read_digest(image: str, run: Callable[..., str | None], pause_s: float) -> str | None:
    """The digest a tag points to, or None if it cannot be read in three tries."""
    for attempt in range(REGISTRY_TRIES):
        if attempt:
            time.sleep(pause_s)
        digest = run("inspect", "--format", "{{.Manifest.Digest}}", image)
        if digest and DIGEST.fullmatch(digest):
            return digest
    return None


def put_back(image: str, digest: str, run: Callable[..., str | None], pause_s: float) -> bool:
    """Point `image`'s production tag at `digest`; True only if the registry then shows it."""
    tag = f"{image}:production"
    for attempt in range(REGISTRY_TRIES):
        if attempt:
            time.sleep(pause_s)
        # Without --prefer-index=false, buildx may write a new index with another digest.
        run("create", "--prefer-index=false", "-t", tag, f"{image}@{digest}")
        if run("inspect", "--format", "{{.Manifest.Digest}}", tag) == digest:
            return True
    return False


def _output(name: str, value: str) -> None:
    path = os.environ.get("GITHUB_OUTPUT")
    if path:
        with Path(path).open("a", encoding="utf-8") as file:
            file.write(f"{name}={value}\n")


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
    if live == commit:
        return f"{commit} is already live."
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
    order.add_argument("--timeout", type=int, default=90, help="seconds to wait (default 90)")
    previous = commands.add_parser("previous", help="find the image to go back to")
    previous.add_argument("--image", required=True, help="image name without a tag")
    previous.add_argument("--live-commit", required=True)
    undo = commands.add_parser("undo", help="put the previous image back")
    undo.add_argument("--image", required=True, help="image name without a tag")
    undo.add_argument("--digest", required=True)
    args = parser.parse_args(argv)

    if args.command == "previous":
        # The image of the commit that is live, not whatever `production` points to: after an undo
        # that failed, `production` can hold an image that never ran.
        digest = read_digest(f"{args.image}:sha-{args.live_commit}", docker_imagetools, 5)
        if digest is None:
            _say(
                "The live image cannot be read, so a failed release could not be undone.",
                error=True,
            )
            _say("Nothing was released. Re-run this job.", error=True)
            return 1
        _say(f"To go back to, if this release fails: {digest}")
        _output("digest", digest)
        return 0

    if args.command == "undo":
        if put_back(args.image, args.digest, docker_imagetools, 5):
            _say("::error::This release failed. The previous image is back in the registry.")
            _say("Fix or revert the change on main, or the next release brings it back.")
            return 0
        _say("::error::This release failed AND the previous image could not be put back.")
        _say("Run this workflow by hand with an earlier commit; the founder approves that run.")
        return 1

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

    live = wait_for_live_commit(lambda: fetch_json(args.url), args.timeout, 10)
    stop = refusal(args.commit, live, manual=args.manual, ancestor=is_ancestor)
    if stop:
        _say(
            f"{stop} Nothing was released. To release it anyway, run this workflow by hand "
            "with the commit; the founder approves that run.",
            error=True,
        )
        return 1
    _say(f"Live now: {live or 'unknown'}. Releasing {args.commit}.")
    if live == args.commit:
        _say("It is live already, so the last step cannot show that the server took the new build.")
    _output("live_commit", live or "")
    return 0


if __name__ == "__main__":
    sys.exit(main())
