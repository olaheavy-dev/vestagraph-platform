"""Download the Geofabrik extract and refuse it when it does not match Geofabrik's published MD5.

Geofabrik publishes `<file>.md5` next to each extract (https://download.geofabrik.de/). The MD5
guards against a broken or partial download; it is not a defence against a hostile server (the
download is over HTTPS, which does that).
"""

import hashlib
import shutil
import urllib.request
from collections.abc import Callable
from contextlib import AbstractContextManager
from pathlib import Path
from typing import BinaryIO

EXTRACT_URL = "https://download.geofabrik.de/europe/united-kingdom/england/england-latest.osm.pbf"
CHUNK = 1 << 20

Opener = Callable[[str], AbstractContextManager[BinaryIO]]


class ChecksumMismatchError(Exception):
    """The downloaded file's MD5 is not the published one."""


def _open_https(url: str) -> AbstractContextManager[BinaryIO]:
    if not url.startswith("https://"):
        raise ValueError(f"Only https URLs are allowed, got {url!r}")
    response: AbstractContextManager[BinaryIO] = urllib.request.urlopen(url, timeout=120)  # noqa: S310 (https only, checked above)
    return response


def md5_of(path: Path) -> str:
    digest = hashlib.md5(usedforsecurity=False)
    with path.open("rb") as handle:
        while chunk := handle.read(CHUNK):
            digest.update(chunk)
    return digest.hexdigest()


def download_verified(url: str, dest: Path, opener: Opener = _open_https) -> str:
    """Download `url` to `dest`, check it against `url + ".md5"`, return the MD5.

    On a mismatch the file is deleted and `ChecksumMismatchError` is raised.
    """
    with opener(url + ".md5") as response:
        published = response.read().decode("ascii").split()[0].lower()
    with opener(url) as response, dest.open("wb") as out:
        shutil.copyfileobj(response, out, CHUNK)
    actual = md5_of(dest)
    if actual != published:
        dest.unlink()
        raise ChecksumMismatchError(f"MD5 {actual} does not match the published {published}")
    return actual
