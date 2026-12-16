"""Download the Geofabrik extract and refuse it when it does not match Geofabrik's published MD5.

Geofabrik publishes `<file>.md5` next to each extract (https://download.geofabrik.de/). The MD5
guards against a broken or partial download; it is not a defence against a hostile server (the
download is over HTTPS, which does that). `...-latest.osm.pbf` redirects to a dated file, so a new
edition can land between the two requests: on a mismatch the pair is fetched once more.

Limits: every request and every redirect must be HTTPS, and the download stops at `MAX_BYTES`
(5 GB; England is about 1.6 GB) so a broken or hostile file fails fast and closed.
"""

import hashlib
import urllib.request
from collections.abc import Callable
from contextlib import AbstractContextManager
from dataclasses import dataclass
from http.client import HTTPMessage
from pathlib import Path
from typing import IO, Protocol

EXTRACT_URL = "https://download.geofabrik.de/europe/united-kingdom/england/england-latest.osm.pbf"
CHUNK = 1 << 20
MAX_BYTES = 5 * 1000**3
ATTEMPTS = 2


class Response(Protocol):
    def read(self, size: int = -1, /) -> bytes: ...

    def geturl(self) -> str: ...


Opener = Callable[[str], AbstractContextManager[Response]]


class ChecksumMismatchError(Exception):
    """The downloaded file's MD5 is not the published one."""


class DownloadTooLargeError(Exception):
    """The download passed the size limit."""


@dataclass(frozen=True)
class Download:
    md5: str
    url: str  # the dated address the redirect led to
    name: str  # the file name on the .md5 file's line


class _HttpsOnlyRedirects(urllib.request.HTTPRedirectHandler):
    """Refuse a redirect to anything but https before it is requested, even a hop that returns."""

    def redirect_request(
        self,
        req: urllib.request.Request,
        fp: IO[bytes],
        code: int,
        msg: str,
        headers: HTTPMessage,
        newurl: str,
    ) -> urllib.request.Request | None:
        if not newurl.startswith("https://"):
            raise ValueError(f"A redirect left https: {newurl!r}")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


_OPENER = urllib.request.build_opener(_HttpsOnlyRedirects)


def _open_https(url: str) -> AbstractContextManager[Response]:
    if not url.startswith("https://"):
        raise ValueError(f"Only https URLs are allowed, got {url!r}")
    response: AbstractContextManager[Response] = _OPENER.open(url, timeout=120)
    return response


def _require_https(response: Response) -> None:
    final = response.geturl()
    if not final.startswith("https://"):
        raise ValueError(f"A redirect left https: {final!r}")


def md5_of(path: Path) -> str:
    digest = hashlib.md5(usedforsecurity=False)
    with path.open("rb") as handle:
        while chunk := handle.read(CHUNK):
            digest.update(chunk)
    return digest.hexdigest()


def _attempt(url: str, dest: Path, opener: Opener, max_bytes: int) -> Download:
    with opener(url + ".md5") as md5_response:
        _require_https(md5_response)
        fields = md5_response.read().decode("ascii").split()
    published, name = fields[0].lower(), (fields[1] if len(fields) > 1 else "")
    size = 0
    with opener(url) as response, dest.open("wb") as out:
        _require_https(response)
        resolved = response.geturl()
        while chunk := response.read(CHUNK):
            size += len(chunk)
            if size > max_bytes:
                break
            out.write(chunk)
    if size > max_bytes:
        dest.unlink()
        raise DownloadTooLargeError(f"The download is larger than {max_bytes} bytes")
    actual = md5_of(dest)
    if actual != published:
        dest.unlink()
        raise ChecksumMismatchError(f"MD5 {actual} does not match the published {published}")
    return Download(md5=actual, url=resolved, name=name)


def download_verified(
    url: str, dest: Path, opener: Opener = _open_https, max_bytes: int = MAX_BYTES
) -> Download:
    """Download `url` to `dest`, check it against `url + ".md5"`, retry once on a mismatch.

    On a mismatch the file is deleted; after the second one `ChecksumMismatchError` is raised.
    """
    for attempt in range(ATTEMPTS):
        try:
            return _attempt(url, dest, opener, max_bytes)
        except ChecksumMismatchError:
            if attempt == ATTEMPTS - 1:
                raise
    raise AssertionError("unreachable")  # pragma: no cover
