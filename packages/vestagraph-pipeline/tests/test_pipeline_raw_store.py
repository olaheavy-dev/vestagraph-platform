import hashlib
import os
from pathlib import Path

from vestagraph_pipeline.raw_store import LocalRawStore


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
