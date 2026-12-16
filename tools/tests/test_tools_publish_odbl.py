"""Tests for tools/publish_odbl (batch 7, task 7O). No test touches the network or runs `gh`.

`gh` is replaced by a fake that returns canned JSON and writes small hand-made files. Expected
values are written out by hand, not taken from the code under test.
"""

import gzip
import hashlib
import json
import subprocess
from collections.abc import Sequence
from pathlib import Path
from typing import Any

import pytest
from publish_odbl.notes import Manifest, release_notes
from publish_odbl.publish import (
    PublishError,
    check_artifact,
    check_run,
    check_run_id,
    head_sha_of,
    main,
    publish,
    tag_for,
)

REPO = "olaheavy-dev/vestagraph-platform"
GOOD_RUN: dict[str, Any] = {
    "path": ".github/workflows/osm-places.yml",
    "head_branch": "main",
    "event": "workflow_dispatch",
    "conclusion": "success",
    "head_sha": "a" * 40,
    "repository": {"full_name": REPO},
}
CSV_BYTES = gzip.compress(b"osm_ref,subtype\nnode/1,park\n")


def _manifest(**changes: Any) -> dict[str, Any]:
    base: dict[str, Any] = {
        "osm_date": "2026-12-10",
        "extract_name": "england-251210.osm.pbf",
        "extract_md5": "0123456789abcdef0123456789abcdef",
        "csv_sha256": hashlib.sha256(CSV_BYTES).hexdigest(),
        "rows_by_subtype": {"park": 2, "pharmacy": 1},
    }
    return base | changes


class FakeGh:
    def __init__(self, run: dict[str, Any], manifest: dict[str, Any], tags: list[str]) -> None:
        self.run, self.manifest, self.tags = run, manifest, tags
        self.calls: list[list[str]] = []

    def __call__(self, arguments: Sequence[str]) -> str:
        args = list(arguments)
        self.calls.append(args)
        if args[:2] == ["api", f"repos/{REPO}/actions/runs/123"]:
            return json.dumps(self.run)
        if args[0] == "run":
            target = Path(args[args.index("-D") + 1])
            target.mkdir(parents=True)
            (target / "osm-places.csv.gz").write_bytes(CSV_BYTES)
            (target / "manifest.json").write_text(json.dumps(self.manifest))
            return ""
        if args[0] == "api" and "matching-refs" in args[1]:
            return json.dumps([{"ref": f"refs/tags/{tag}"} for tag in self.tags])
        return ""

    def created(self) -> list[list[str]]:
        return [call for call in self.calls if call[:2] == ["release", "create"]]


def test_tools_publish_odbl_release_notes_contain_licence_and_credit() -> None:
    manifest: Manifest = {
        "osm_date": "2026-12-10",
        "extract_name": "england-251210.osm.pbf",
        "extract_md5": "0123456789abcdef0123456789abcdef",
        "rows_by_subtype": {"park": 2, "pharmacy": 1},
    }
    notes = release_notes(manifest)
    assert "© OpenStreetMap contributors" in notes
    assert (
        "This database is made available under the Open Database License: "
        "https://opendatacommons.org/licenses/odbl/1-0/. Any rights in individual contents of the "
        "database are licensed under the Database Contents License: "
        "https://opendatacommons.org/licenses/dbcl/1-0/"
    ) in notes
    assert "share" not in notes.lower()  # no paraphrase of the licence's duties
    assert "https://opendatacommons.org/licenses/odbl/1-0/" in notes
    assert "https://www.openstreetmap.org/copyright" in notes
    assert "2026-12-10" in notes
    assert "england-251210.osm.pbf" in notes
    assert "0123456789abcdef0123456789abcdef" in notes
    assert "- park: 2" in notes  # counts are listed as given: 2 parks, 1 pharmacy
    assert "- pharmacy: 1" in notes
    assert "Childcare is not included" in notes
    assert "no religion" in notes


def test_tools_publish_odbl_run_from_other_workflow_refused() -> None:
    other = GOOD_RUN | {"path": ".github/workflows/ci.yml"}
    with pytest.raises(PublishError, match=r"workflow is '\.github/workflows/ci\.yml'"):
        check_run(other, REPO)


@pytest.mark.parametrize(
    ("change", "message"),
    [
        ({"head_branch": "feat/x"}, "branch is 'feat/x'"),
        ({"event": "push"}, "event is 'push'"),
        ({"conclusion": "failure"}, "conclusion is 'failure'"),
        ({"conclusion": None}, "conclusion is None"),
        ({"repository": {"full_name": "someone/fork"}}, "repository is 'someone/fork'"),
    ],
)
def test_tools_publish_odbl_run_not_main_manual_success_refused(
    change: dict[str, Any], message: str
) -> None:
    with pytest.raises(PublishError, match=message):
        check_run(GOOD_RUN | change, REPO)


def test_tools_publish_odbl_run_good_and_path_with_ref_accepted() -> None:
    check_run(GOOD_RUN, REPO)
    check_run(GOOD_RUN | {"path": ".github/workflows/osm-places.yml@refs/heads/main"}, REPO)


@pytest.mark.parametrize("value", ["", "12a", "12/../x", "1 2", "-1", "1" * 21])
def test_tools_publish_odbl_run_id_not_digits_refused(value: str) -> None:
    with pytest.raises(PublishError, match="digits"):
        check_run_id(value)


def test_tools_publish_odbl_artifact_csv_not_matching_manifest_refused(tmp_path: Path) -> None:
    (tmp_path / "osm-places.csv.gz").write_bytes(CSV_BYTES + b"x")
    (tmp_path / "manifest.json").write_text(json.dumps(_manifest()))
    with pytest.raises(PublishError, match="does not match csv_sha256"):
        check_artifact(tmp_path)


def test_tools_publish_odbl_artifact_file_missing_refused(tmp_path: Path) -> None:
    (tmp_path / "manifest.json").write_text(json.dumps(_manifest()))
    with pytest.raises(PublishError, match=r"no osm-places\.csv\.gz"):
        check_artifact(tmp_path)


def test_tools_publish_odbl_tag_bad_date_refused() -> None:
    with pytest.raises(PublishError, match="not YYYY-MM-DD"):
        tag_for({"osm_date": "2026-12-10; rm -rf /"})
    assert tag_for({"osm_date": "2026-12-10"}) == "odbl-2026-12-10"


def test_tools_publish_odbl_publish_good_run_creates_release(tmp_path: Path) -> None:
    gh = FakeGh(GOOD_RUN, _manifest(), tags=[])
    tag = publish("123", REPO, tmp_path, gh)
    assert tag == "odbl-2026-12-10"
    (call,) = gh.created()
    assert call[2] == "odbl-2026-12-10"
    assert call[3].endswith("osm-places.csv.gz")
    assert call[4].endswith("manifest.json")
    assert call[call.index("--title") + 1] == "odbl-2026-12-10"
    assert call[call.index("--target") + 1] == "a" * 40  # the run's head_sha, not main today
    notes = Path(call[call.index("--notes-file") + 1]).read_text(encoding="utf-8")
    assert "© OpenStreetMap contributors" in notes


def test_tools_publish_odbl_publish_existing_tag_refused_nothing_created(tmp_path: Path) -> None:
    gh = FakeGh(GOOD_RUN, _manifest(), tags=["odbl-2026-12-10"])
    with pytest.raises(PublishError, match="already exists"):
        publish("123", REPO, tmp_path, gh)
    assert gh.created() == []


def test_tools_publish_odbl_publish_other_tag_prefix_not_a_clash(tmp_path: Path) -> None:
    # The API's matching-refs is a prefix match, so it also lists odbl-2026-12-10-b. The code
    # compares the exact ref, so that longer tag is no clash.
    gh = FakeGh(GOOD_RUN, _manifest(), tags=["odbl-2026-12-10-b"])
    assert publish("123", REPO, tmp_path, gh) == "odbl-2026-12-10"


def test_tools_publish_odbl_publish_bad_run_downloads_nothing(tmp_path: Path) -> None:
    gh = FakeGh(GOOD_RUN | {"conclusion": "failure"}, _manifest(), tags=[])
    with pytest.raises(PublishError):
        publish("123", REPO, tmp_path, gh)
    assert all(call[0] == "api" for call in gh.calls)


def test_tools_publish_odbl_run_bad_head_sha_refused() -> None:
    with pytest.raises(PublishError, match="head_sha"):
        head_sha_of(GOOD_RUN | {"head_sha": "main"})


@pytest.mark.parametrize(
    "change",
    [
        {"extract_name": None},
        {"extract_md5": 5},
        {"rows_by_subtype": None},
        {"rows_by_subtype": {"park": "2"}},
    ],
)
def test_tools_publish_odbl_artifact_manifest_key_bad_refused(
    tmp_path: Path, change: dict[str, Any]
) -> None:
    (tmp_path / "osm-places.csv.gz").write_bytes(CSV_BYTES)
    (tmp_path / "manifest.json").write_text(json.dumps(_manifest(**change)))
    with pytest.raises(PublishError, match=r"manifest\.json"):
        check_artifact(tmp_path)


def test_tools_publish_odbl_artifact_manifest_not_json_refused(tmp_path: Path) -> None:
    (tmp_path / "osm-places.csv.gz").write_bytes(CSV_BYTES)
    (tmp_path / "manifest.json").write_text("{not json")
    with pytest.raises(PublishError, match="not valid JSON"):
        check_artifact(tmp_path)


def _environ(tmp_path: Path, run_id: str = "123") -> dict[str, str]:
    return {"RUN_ID": run_id, "GITHUB_REPOSITORY": REPO, "RUNNER_TEMP": str(tmp_path)}


def test_tools_publish_odbl_main_good_run_exit_zero(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    gh = FakeGh(GOOD_RUN, _manifest(), tags=[])
    assert main(gh, _environ(tmp_path)) == 0
    assert "Published release odbl-2026-12-10." in capsys.readouterr().out


def test_tools_publish_odbl_main_refused_run_exit_one_with_message(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    gh = FakeGh(GOOD_RUN | {"event": "push"}, _manifest(), tags=[])
    assert main(gh, _environ(tmp_path)) == 1
    assert "event is 'push'" in capsys.readouterr().err


def test_tools_publish_odbl_main_bad_run_id_exit_one(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert main(FakeGh(GOOD_RUN, _manifest(), []), _environ(tmp_path, "../x")) == 1
    assert "digits" in capsys.readouterr().err


def test_tools_publish_odbl_main_expired_artifact_prints_gh_message(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    def gh(arguments: Sequence[str]) -> str:
        if arguments[0] == "run":
            raise subprocess.CalledProcessError(
                1, ["gh", *arguments], stderr="no valid artifacts found to download\n"
            )
        return json.dumps(GOOD_RUN)

    assert main(gh, _environ(tmp_path)) == 1
    err = capsys.readouterr().err
    assert "no valid artifacts found to download" in err
    assert "Nothing was published." in err
