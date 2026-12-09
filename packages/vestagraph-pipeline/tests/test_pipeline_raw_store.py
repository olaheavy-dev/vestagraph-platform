import hashlib
import os
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from botocore.exceptions import ClientError
from vestagraph_pipeline.raw_store import LocalRawStore, R2RawStore


def _file(directory: Path, name: str, content: bytes) -> Path:
    path = directory / name
    path.write_bytes(content)
    return path


def _stored(root: Path, source: str) -> list[Path]:
    return sorted(p for p in (root / source).iterdir() if p.is_file())


def test_local_raw_store_same_bytes_same_hash(tmp_path: Path) -> None:
    store = LocalRawStore(tmp_path / "raw")
    first = _file(tmp_path, "a.csv", b"postcode,x\nAB1 2CD,1\n")
    second = _file(tmp_path, "b.csv", b"postcode,x\nAB1 2CD,1\n")

    # Worked independently of the store: the SHA-256 of these exact bytes.
    expected = hashlib.sha256(b"postcode,x\nAB1 2CD,1\n").hexdigest()
    assert store.put_file("police-uk-crime", first) == expected
    assert store.put_file("police-uk-crime", second) == expected
    assert store.has("police-uk-crime", expected)
    assert not store.has("police-uk-crime", "0" * 64)
    assert not store.has("other-source", expected)
    assert len(_stored(tmp_path / "raw", "police-uk-crime")) == 1


def test_local_raw_store_prune_four_files_three_kept(tmp_path: Path) -> None:
    root = tmp_path / "raw"
    store = LocalRawStore(root)
    hashes = []
    for i in range(4):
        path = _file(tmp_path, f"f{i}.csv", f"edition {i}".encode())
        hashes.append(store.put_file("src-a", path))
    # Make the age explicit: file 0 is the oldest, file 3 the newest.
    for i, digest in enumerate(hashes):
        os.utime(root / "src-a" / digest, ns=(1_000_000_000 * (i + 1),) * 2)

    store.prune("src-a", keep=3)

    assert not store.has("src-a", hashes[0])
    assert all(store.has("src-a", digest) for digest in hashes[1:])
    assert len(_stored(root, "src-a")) == 3


def test_local_raw_store_drop_after_live_file_removed(tmp_path: Path) -> None:
    store = LocalRawStore(tmp_path / "raw")
    digest = store.put_file("src-a", _file(tmp_path, "a.bin", b"big file"))

    store.drop_after_live("src-a", digest)

    assert not store.has("src-a", digest)
    # Dropping again, or a hash never stored, is not an error.
    store.drop_after_live("src-a", digest)


@pytest.mark.parametrize("source", ["../escape", "a/b", "src-a/..", "", "Src-A"])
def test_local_raw_store_bad_source_id_raises(tmp_path: Path, source: str) -> None:
    store = LocalRawStore(tmp_path / "raw")
    path = _file(tmp_path, "a.csv", b"x")

    with pytest.raises(ValueError, match="source id"):
        store.put_file(source, path)
    with pytest.raises(ValueError, match="source id"):
        store.prune(source, keep=3)
    assert not (tmp_path / "escape").exists()


@pytest.mark.parametrize("sha256", ["../../etc/passwd", "A" * 64, "0" * 63, "g" * 64])
def test_local_raw_store_bad_hash_raises(tmp_path: Path, sha256: str) -> None:
    store = LocalRawStore(tmp_path / "raw")

    with pytest.raises(ValueError, match="sha256"):
        store.has("src-a", sha256)
    with pytest.raises(ValueError, match="sha256"):
        store.drop_after_live("src-a", sha256)


def test_local_raw_store_failed_read_no_file_left(tmp_path: Path) -> None:
    store = LocalRawStore(tmp_path / "raw")

    with pytest.raises(FileNotFoundError):
        store.put_file("src-a", tmp_path / "missing.csv")
    folder = tmp_path / "raw" / "src-a"
    assert not folder.exists() or not list(folder.iterdir())


class _FakeS3:
    """Stands in for boto3's S3 client: records calls, holds keys in memory (no network)."""

    def __init__(self) -> None:
        self.objects: dict[str, datetime] = {}
        self.head_error: str | None = None

    def upload_file(self, filename: str, bucket: str, key: str) -> None:
        assert Path(filename).is_file()
        self.objects[key] = datetime(2026, 12, 1, tzinfo=UTC) + timedelta(days=len(self.objects))

    def head_object(self, Bucket: str, Key: str) -> dict[str, object]:  # noqa: N803  (boto3's names)
        if self.head_error is not None:
            raise ClientError({"Error": {"Code": self.head_error}}, "HeadObject")
        if Key not in self.objects:
            raise ClientError({"Error": {"Code": "404"}}, "HeadObject")
        return {}

    def delete_object(self, Bucket: str, Key: str) -> None:  # noqa: N803
        self.objects.pop(Key, None)

    def get_paginator(self, name: str) -> _FakeS3:
        assert name == "list_objects_v2"
        return self

    def paginate(self, Bucket: str, Prefix: str) -> list[dict[str, object]]:  # noqa: N803
        contents = [
            {"Key": key, "LastModified": when}
            for key, when in self.objects.items()
            if key.startswith(Prefix)
        ]
        return [{"Contents": contents}]


def _r2(fake: _FakeS3) -> R2RawStore:
    return R2RawStore("bucket", "https://account.r2.cloudflarestorage.com", client=fake)


def test_r2_raw_store_put_key_under_raw_source_hash(tmp_path: Path) -> None:
    fake = _FakeS3()
    digest = _r2(fake).put_file("src-a", _file(tmp_path, "a.csv", b"edition 0"))

    assert digest == hashlib.sha256(b"edition 0").hexdigest()
    assert list(fake.objects) == [f"raw/src-a/{digest}"]


def test_r2_raw_store_has_missing_false_other_error_raised() -> None:
    fake = _FakeS3()
    store = _r2(fake)

    assert not store.has("src-a", "0" * 64)
    fake.head_error = "403"
    with pytest.raises(ClientError):
        store.has("src-a", "0" * 64)


def test_r2_raw_store_prune_four_files_three_newest_kept(tmp_path: Path) -> None:
    fake = _FakeS3()
    store = _r2(fake)
    hashes = [store.put_file("src-a", _file(tmp_path, f"f{i}", f"e{i}".encode())) for i in range(4)]
    fake.objects["raw/src-ab/" + "0" * 64] = datetime(2020, 1, 1, tzinfo=UTC)  # another source

    store.prune("src-a", keep=3)

    assert sorted(fake.objects) == sorted(
        [f"raw/src-a/{h}" for h in hashes[1:]] + ["raw/src-ab/" + "0" * 64]
    )


def test_r2_raw_store_plain_http_endpoint_raises() -> None:
    with pytest.raises(ValueError, match="https"):
        R2RawStore("bucket", "http://account.r2.cloudflarestorage.com", client=_FakeS3())
