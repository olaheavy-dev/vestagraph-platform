"""Contract test for the R2 raw store against a real bucket.

Outside the merge gate (decision 0029, register line BE-41): it carries the `live` marker,
`make test` runs `-m "not live ..."`, and it also skips itself unless the bucket, endpoint and
R2 keys are in the environment. The keys come from the environment only (the server's secret
files); nothing here holds a credential. Run it by hand with a test bucket:
`uv run pytest -m live packages/vestagraph-pipeline/tests/test_pipeline_raw_store_r2_contract.py`
after setting R2_CONTRACT_BUCKET, R2_CONTRACT_ENDPOINT, AWS_ACCESS_KEY_ID and
AWS_SECRET_ACCESS_KEY.
"""

import hashlib
import os
import uuid
from pathlib import Path

import pytest
from vestagraph_pipeline.raw_store import R2RawStore

pytestmark = pytest.mark.live

_NEEDED = (
    "R2_CONTRACT_BUCKET",
    "R2_CONTRACT_ENDPOINT",
    "AWS_ACCESS_KEY_ID",
    "AWS_SECRET_ACCESS_KEY",
)


@pytest.mark.skipif(
    not all(os.environ.get(name) for name in _NEEDED), reason="R2 contract settings not set"
)
def test_r2_raw_store_put_has_prune_drop_round_trip(tmp_path: Path) -> None:
    store = R2RawStore(os.environ["R2_CONTRACT_BUCKET"], os.environ["R2_CONTRACT_ENDPOINT"])
    source = f"contract-{uuid.uuid4().hex[:12]}"
    digests = []
    try:
        for i in range(4):
            path = tmp_path / f"f{i}.bin"
            path.write_bytes(f"edition {i}".encode())
            digest = store.put_file(source, path)
            assert digest == hashlib.sha256(f"edition {i}".encode()).hexdigest()
            digests.append(digest)
        assert all(store.has(source, d) for d in digests)

        store.prune(source, keep=3)
        assert sum(store.has(source, d) for d in digests) == 3

        store.drop_after_live(source, digests[3])
        assert not store.has(source, digests[3])
    finally:
        store.prune(source, keep=0)
