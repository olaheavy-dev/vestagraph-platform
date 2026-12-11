"""One HTTPS download helper for every source adapter (issue #540).

Each adapter keeps its own address, size cap and timeout and calls `download_https` (a file) or
`fetch_text` (a small text page). Both refuse a non-https address, refuse a redirect that leaves
https, stop at a size cap, refuse a body shorter than the server declared, and turn every
network failure into a `FetchError` that never holds the address.

A server answer of HTTP 404 is a `FetchNotFound` (a kind of `FetchError`), so a caller can tell
"this page is not published yet" from a real failure.
"""

import http.client
import io
import urllib.error
import urllib.request
from pathlib import Path
from typing import BinaryIO

from vestagraph_pipeline.run import FetchError

_CHUNK = 1024 * 1024
_USER_AGENT = "vestagraph-pipeline"


class FetchNotFound(FetchError):  # noqa: N818 (name fixed by the plan; it reads as FetchError)
    """The server answered HTTP 404. Any other HTTP error stays a plain `FetchError`."""


def _stream(url: str, out: BinaryIO, *, max_bytes: int, timeout: float) -> None:
    """Copy the response body to `out`. Any failure is a `FetchError` with no address in it."""
    if not url.startswith("https://"):
        raise FetchError("the download address is not https")
    request = urllib.request.Request(  # noqa: S310 (https only, checked above)
        url, headers={"User-Agent": _USER_AGENT}
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:  # noqa: S310
            # A redirect must not take the download off https.
            if not response.geturl().startswith("https://"):
                raise FetchError("the download was redirected away from https")
            size = 0
            while chunk := response.read(_CHUNK):
                size += len(chunk)
                if size > max_bytes:
                    raise FetchError("the download is larger than allowed")
                out.write(chunk)
            declared = getattr(response, "headers", None)
            declared = declared.get("Content-Length") if declared is not None else None
            # A closed-early download can read as a clean EOF, not IncompleteRead.
            if declared is not None and declared.isdigit() and size != int(declared):
                raise FetchError("the download is shorter than its declared length")
    except urllib.error.HTTPError as error:  # before URLError, which it extends
        error.close()
        if error.code == 404:
            raise FetchNotFound("the download was not found") from None
        raise FetchError("the download failed") from None
    except urllib.error.URLError, http.client.HTTPException, OSError, ValueError:
        raise FetchError("the download failed") from None


def download_https(url: str, dest: Path, *, max_bytes: int, timeout: float) -> None:
    """Download `url` to `dest`. Any failure is a `FetchError` with no address in it."""
    try:
        with dest.open("wb") as out:
            _stream(url, out, max_bytes=max_bytes, timeout=timeout)
    except OSError:
        raise FetchError("the download failed") from None


def fetch_text(url: str, *, max_bytes: int, timeout: float) -> str:
    """Return the body of `url` as UTF-8 text, within its own size cap."""
    buffer = io.BytesIO()
    _stream(url, buffer, max_bytes=max_bytes, timeout=timeout)
    try:
        return buffer.getvalue().decode("utf-8")
    except UnicodeDecodeError:
        raise FetchError("the response is not UTF-8 text") from None
