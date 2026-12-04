"""Web smoke check (#86): prove a built web image serves what the end-to-end tests cannot see.

The end-to-end tests copy `public/` and `.next/static` into the standalone server themselves, so a
web image that forgot either copy would still pass them while every photo or style file answered
404. This tool runs against the image itself, started on the runner, and fails unless:

- `/` answers 200 with HTML;
- the first `/_next/static/` file `/` links to answers 200;
- the photo `/images/01-terraced-street-800.jpg` answers 200 with an image type;
- `/health/live` answers 200 with `Cache-Control: no-store` (so no cache can hand the release check
  an old commit), status "ok" and, when `--commit` is given, that commit.

Runs on the runner's own python3 (3.12). Standard library only.
Design: docs/superpowers/specs/2026-12-04-web-deploy-design.md
"""

import argparse
import http.client
import json
import sys
import time
import urllib.error
import urllib.request
from collections.abc import Callable, Sequence
from html.parser import HTMLParser
from typing import TextIO

HEALTH_PATH = "/health/live"
PHOTO_PATH = "/images/01-terraced-street-800.jpg"
STATIC_PREFIX = "/_next/static/"
DEFAULT_START_TIMEOUT_S = 60
PAGE_TIMEOUT_S = 10
START_INTERVAL_S = 1.0
MAX_BODY_BYTES = 5 * 1024 * 1024  # far more than any page or photo; a bigger answer is cut short

# (status, headers with lower-case names, body). Redirects are returned, never followed.
Answer = tuple[int, dict[str, str], bytes]
# Raises OSError, http.client.HTTPException or ValueError if the address cannot be read.
Fetch = Callable[[str], Answer]


def _say(message: str, stream: TextIO | None = None) -> None:
    print(message, file=stream or sys.stdout, flush=True)


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args: object, **kwargs: object) -> None:
        return None


def fetch_url(url: str) -> Answer:
    """One GET, redirects not followed; an HTTP error status is an answer, not an exception."""
    opener = urllib.request.build_opener(_NoRedirect)
    # The URL comes from the workflow, not a user.
    request = urllib.request.Request(url, headers={"Cache-Control": "no-cache"})  # noqa: S310
    try:
        with opener.open(request, timeout=PAGE_TIMEOUT_S) as response:
            headers = {k.lower(): v for k, v in response.headers.items()}
            return response.status, headers, response.read(MAX_BODY_BYTES)
    except urllib.error.HTTPError as error:
        headers = {k.lower(): v for k, v in error.headers.items()}
        return error.code, headers, error.read(MAX_BODY_BYTES)


class _AssetFinder(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.found: str | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if self.found is not None or tag not in ("link", "script"):
            return
        for name, value in attrs:
            if name in ("href", "src") and value and value.startswith(STATIC_PREFIX):
                self.found = value
                return


def static_asset_path(home_html: str) -> str | None:
    """The first `/_next/static/` path a `<link>` or `<script>` on the page names, or None."""
    finder = _AssetFinder()
    finder.feed(home_html)
    return finder.found


def _get(fetch: Fetch, base_url: str, path: str, failures: list[str]) -> Answer | None:
    try:
        answer = fetch(base_url + path)
    except (OSError, http.client.HTTPException, ValueError) as error:
        failures.append(f"{path}: could not be read ({error})")
        return None
    if answer[0] != 200:
        failures.append(f"{path}: answered {answer[0]}, expected 200")
        return None
    return answer


def _check_health(answer: Answer, commit: str | None, failures: list[str]) -> None:
    _, headers, body = answer
    if "no-store" not in headers.get("cache-control", ""):
        failures.append(f"{HEALTH_PATH}: Cache-Control is not no-store, so a cache could keep it")
    try:
        data = json.loads(body)
    except ValueError:
        failures.append(f"{HEALTH_PATH}: the answer is not JSON")
        return
    if not isinstance(data, dict) or data.get("status") != "ok":
        failures.append(f'{HEALTH_PATH}: status is not "ok"')
    elif commit is not None and data.get("commit") != commit:
        failures.append(f"{HEALTH_PATH}: reports commit {data.get('commit')}, expected {commit}")


def check_site(base_url: str, fetch: Fetch, commit: str | None) -> list[str]:
    """Every failed check as one line; an empty list means the image passed."""
    failures: list[str] = []
    home = _get(fetch, base_url, "/", failures)
    if home is not None:
        content_type = home[1].get("content-type", "")
        if not content_type.startswith("text/html"):
            failures.append(f"/: content type is {content_type or 'missing'}, expected text/html")
        asset = static_asset_path(home[2].decode("utf-8", errors="replace"))
        if asset is None:
            failures.append(f"/: no link to a {STATIC_PREFIX} file")
        else:
            _get(fetch, base_url, asset, failures)
    photo = _get(fetch, base_url, PHOTO_PATH, failures)
    if photo is not None:
        content_type = photo[1].get("content-type", "")
        if not content_type.startswith("image/"):
            failures.append(f"{PHOTO_PATH}: content type is {content_type or 'missing'}")
    health = _get(fetch, base_url, HEALTH_PATH, failures)
    if health is not None:
        _check_health(health, commit, failures)
    return failures


def _wait_until_up(base_url: str, timeout_s: int) -> bool:
    deadline = time.monotonic() + timeout_s
    while True:
        try:
            if fetch_url(base_url + HEALTH_PATH)[0] == 200:
                return True
        except (OSError, http.client.HTTPException, ValueError):
            pass
        if time.monotonic() >= deadline:
            return False
        time.sleep(START_INTERVAL_S)


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", required=True, help="where the web image answers")
    parser.add_argument("--commit", help="the commit /health/live must report")
    parser.add_argument("--start-timeout", type=int, default=DEFAULT_START_TIMEOUT_S)
    args = parser.parse_args(argv)
    base_url = args.base_url.rstrip("/")

    if not _wait_until_up(base_url, args.start_timeout):
        _say(f"The app did not answer {HEALTH_PATH} within {args.start_timeout} s.", sys.stderr)
        _say("Web smoke check failed: the image could not be read.", sys.stderr)
        return 1
    failures = check_site(base_url, fetch_url, args.commit)
    if failures:
        for failure in failures:
            _say(failure, sys.stderr)
        _say(f"Web smoke check failed: {len(failures)} problem(s).", sys.stderr)
        return 1
    _say("Web smoke check passed: page, style file, photo and health page answer.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
