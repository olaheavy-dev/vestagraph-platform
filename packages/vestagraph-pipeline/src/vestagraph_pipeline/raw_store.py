"""Raw files: the exact bytes a source gave us, kept by SHA-256 (decision 0061, plan Task 4).

A raw file is stored under `<source>/<sha256>`, so the same bytes are stored once.
`LocalRawStore` keeps files in a folder (tests, and a server without R2). `R2RawStore` keeps
them in a Cloudflare R2 bucket through boto3's S3 client:
https://docs.aws.amazon.com/boto3/latest/guide/s3.html and
https://developers.cloudflare.com/r2/examples/aws/boto3/.

No credentials appear in this module: boto3 finds the R2 keys through its default credential
chain. On the server they are the environment variables `AWS_ACCESS_KEY_ID` and
`AWS_SECRET_ACCESS_KEY`, filled from the server's secret files at run time; boto3 would also
read an AWS shared credentials file if one existed, so the server must not have one:
https://docs.aws.amazon.com/boto3/latest/guide/credentials.html.
"""

import hashlib
import os
import tempfile
from collections.abc import Iterator
from pathlib import Path
from typing import Any, Protocol

import boto3
from botocore.exceptions import ClientError

from vestagraph_pipeline.identifiers import table_name

_CHUNK = 1024 * 1024
_SHA256_LENGTH = 64


class RawStore(Protocol):
    def put_file(self, source: str, path: Path) -> str:
        """Store the file and return its SHA-256 (hex), worked out while streaming it."""
        ...

    def has(self, source: str, sha256: str) -> bool: ...

    def prune(self, source: str, keep: int) -> None:
        """Keep the `keep` newest files of the source and remove the rest."""
        ...

    def drop_after_live(self, source: str, sha256: str) -> None:
        """Remove one file (big sources keep their raw file only until their edition is live)."""
        ...


def _check(source: str, sha256: str | None = None) -> None:
    table_name(source, 1)  # raises ValueError for an id that is not a register id
    if sha256 is not None and not (
        len(sha256) == _SHA256_LENGTH and all(c in "0123456789abcdef" for c in sha256)
    ):
        raise ValueError("sha256 must be 64 lower-case hex characters")


def file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        while chunk := handle.read(_CHUNK):
            digest.update(chunk)
    return digest.hexdigest()


class LocalRawStore:
    def __init__(self, root: Path) -> None:
        self._root = root

    def _dir(self, source: str) -> Path:
        _check(source)
        return self._root / source

    def put_file(self, source: str, path: Path) -> str:
        directory = self._dir(source)
        directory.mkdir(parents=True, exist_ok=True)
        digest = hashlib.sha256()
        tmp_path: Path | None = None
        try:
            with (
                path.open("rb") as src,
                tempfile.NamedTemporaryFile(dir=directory, prefix=".tmp-", delete=False) as tmp,
            ):
                tmp_path = Path(tmp.name)
                while chunk := src.read(_CHUNK):
                    digest.update(chunk)
                    tmp.write(chunk)
                # On disk before the rename, so a crash never leaves a short file under its hash.
                tmp.flush()
                os.fsync(tmp.fileno())
            sha256 = digest.hexdigest()
            target = directory / sha256
            if target.is_file():
                tmp_path.unlink()
                os.utime(target)  # stored again: it counts as the newest
            else:
                os.replace(tmp_path, target)  # atomic on one file system
        except BaseException:
            if tmp_path is not None:
                tmp_path.unlink(missing_ok=True)
            raise
        return sha256

    def has(self, source: str, sha256: str) -> bool:
        _check(source, sha256)
        return (self._dir(source) / sha256).is_file()

    def prune(self, source: str, keep: int) -> None:
        if keep < 0:
            raise ValueError("keep must not be negative")
        directory = self._dir(source)
        if not directory.is_dir():
            return
        files = sorted(
            (p for p in directory.iterdir() if p.is_file() and not p.name.startswith(".tmp-")),
            key=lambda p: (p.stat().st_mtime_ns, p.name),
            reverse=True,
        )
        for old in files[keep:]:
            old.unlink()

    def drop_after_live(self, source: str, sha256: str) -> None:
        _check(source, sha256)
        (self._dir(source) / sha256).unlink(missing_ok=True)


class R2RawStore:
    """Raw files in a Cloudflare R2 bucket.

    Tested only by the contract test, outside the merge gate.
    """

    def __init__(self, bucket: str, endpoint: str, client: Any = None) -> None:
        if not endpoint.startswith("https://"):
            raise ValueError("the R2 endpoint must be an https:// URL")
        self._bucket = bucket
        # `region_name="auto"` is what Cloudflare documents; keys come from the environment.
        self._client = client or boto3.client("s3", endpoint_url=endpoint, region_name="auto")

    @staticmethod
    def _key(source: str, sha256: str) -> str:
        _check(source, sha256)
        return f"raw/{source}/{sha256}"

    def put_file(self, source: str, path: Path) -> str:
        sha256 = file_sha256(path)
        # upload_file streams from disk and switches to multipart above its size threshold.
        self._client.upload_file(str(path), self._bucket, self._key(source, sha256))
        return sha256

    def has(self, source: str, sha256: str) -> bool:
        try:
            self._client.head_object(Bucket=self._bucket, Key=self._key(source, sha256))
        except ClientError as error:
            if error.response.get("Error", {}).get("Code") in {"404", "NoSuchKey", "NotFound"}:
                return False
            raise
        return True

    def _objects(self, source: str) -> Iterator[dict[str, Any]]:
        _check(source)
        paginator = self._client.get_paginator("list_objects_v2")
        for page in paginator.paginate(Bucket=self._bucket, Prefix=f"raw/{source}/"):
            yield from page.get("Contents", [])

    def prune(self, source: str, keep: int) -> None:
        if keep < 0:
            raise ValueError("keep must not be negative")
        newest_first = sorted(
            self._objects(source), key=lambda o: (o["LastModified"], o["Key"]), reverse=True
        )
        for old in newest_first[keep:]:
            self._client.delete_object(Bucket=self._bucket, Key=old["Key"])

    def drop_after_live(self, source: str, sha256: str) -> None:
        self._client.delete_object(Bucket=self._bucket, Key=self._key(source, sha256))


__all__ = ["LocalRawStore", "R2RawStore", "RawStore", "file_sha256"]
