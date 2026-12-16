"""Publish the OpenStreetMap places table as an ODbL release (batch 7, task 7O).

Run by `.github/workflows/publish-odbl.yml` with `python3 -m publish_odbl.publish` (standard library
only; the runner has the `gh` command). Order matters: check the run id, check the run, download
its artifact, check the CSV against the manifest, check the tag is free, and only then create the
release. Any failed check stops with a message and creates nothing.
"""

import hashlib
import json
import os
import re
import subprocess
import sys
from collections.abc import Callable, Mapping, Sequence
from pathlib import Path
from typing import Any, cast

from publish_odbl.notes import Manifest, release_notes

WORKFLOW_PATH = ".github/workflows/osm-places.yml"
ARTIFACT_NAME = "osm-places"
CSV_NAME = "osm-places.csv.gz"
MANIFEST_NAME = "manifest.json"

Gh = Callable[[Sequence[str]], str]


class PublishError(Exception):
    """A check failed; the message says what to do. Nothing has been published."""


def check_run_id(value: str) -> str:
    """Accept only a string of digits, so it is safe in an API path."""
    if not re.fullmatch(r"[0-9]{1,20}", value):
        raise PublishError("run_id must be a string of digits (the run number in the run's URL).")
    return value


def check_run(run: Mapping[str, Any], repository: str) -> None:
    """Refuse a run that is not a successful, hand-started run of the places job on main."""
    path = str(run.get("path") or "").split("@", 1)[0]
    full_name = (run.get("repository") or {}).get("full_name")
    problems = []
    if full_name != repository:
        problems.append(f"repository is {full_name!r}, not {repository!r}")
    if path != WORKFLOW_PATH:
        problems.append(f"workflow is {path!r}, not {WORKFLOW_PATH!r}")
    if run.get("head_branch") != "main":
        problems.append(f"branch is {run.get('head_branch')!r}, not 'main'")
    if run.get("event") != "workflow_dispatch":
        problems.append(f"event is {run.get('event')!r}, not 'workflow_dispatch'")
    if run.get("conclusion") != "success":
        problems.append(f"conclusion is {run.get('conclusion')!r}, not 'success'")
    if problems:
        raise PublishError("Refusing this run: " + "; ".join(problems) + ".")


def check_artifact(directory: Path) -> dict[str, Any]:
    """Check the downloaded files and return the manifest. The CSV must match `csv_sha256`."""
    for name in (CSV_NAME, MANIFEST_NAME):
        if not (directory / name).is_file():
            raise PublishError(f"The artifact has no {name}.")
    manifest = json.loads((directory / MANIFEST_NAME).read_text(encoding="utf-8"))
    if not isinstance(manifest, dict):
        raise PublishError("manifest.json is not an object.")
    digest = hashlib.sha256((directory / CSV_NAME).read_bytes()).hexdigest()
    if digest != manifest.get("csv_sha256"):
        raise PublishError(f"{CSV_NAME} does not match csv_sha256 in the manifest (got {digest}).")
    return manifest


def tag_for(manifest: Mapping[str, Any]) -> str:
    """The release tag and name, `odbl-<osm_date>`; the date must be a plain YYYY-MM-DD."""
    osm_date = str(manifest.get("osm_date", ""))
    if not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", osm_date):
        raise PublishError(f"osm_date in the manifest is not YYYY-MM-DD: {osm_date!r}.")
    return f"odbl-{osm_date}"


def tag_exists(gh: Gh, repository: str, tag: str) -> bool:
    """True when a tag called `tag` exists (the API lists matching refs; none means free)."""
    refs = json.loads(gh(["api", f"repos/{repository}/git/matching-refs/tags/{tag}"]))
    return any(ref.get("ref") == f"refs/tags/{tag}" for ref in refs)


def publish(run_id: str, repository: str, sha: str, work_dir: Path, gh: Gh) -> str:
    """Run every check, then create the release. Returns the tag."""
    run_id = check_run_id(run_id)
    check_run(json.loads(gh(["api", f"repos/{repository}/actions/runs/{run_id}"])), repository)
    work_dir.mkdir(parents=True, exist_ok=True)
    directory = work_dir / "artifact"
    gh(["run", "download", run_id, "--repo", repository, "-n", ARTIFACT_NAME, "-D", str(directory)])
    manifest = check_artifact(directory)
    tag = tag_for(manifest)
    if tag_exists(gh, repository, tag):
        raise PublishError(
            f"Release tag {tag} already exists. A published release is never replaced."
        )
    notes = work_dir / "notes.md"
    notes.write_text(release_notes(cast(Manifest, manifest)), encoding="utf-8")
    files = [str(directory / CSV_NAME), str(directory / MANIFEST_NAME)]
    options = ["--repo", repository, "--target", sha, "--title", tag, "--notes-file", str(notes)]
    gh(["release", "create", tag, *files, *options])
    return tag


def _gh(arguments: Sequence[str]) -> str:
    result = subprocess.run(  # noqa: S603
        ["gh", *arguments],  # noqa: S607
        check=True,
        capture_output=True,
        text=True,
    )
    return result.stdout


def main() -> int:
    try:
        tag = publish(
            run_id=os.environ["RUN_ID"],
            repository=os.environ["GITHUB_REPOSITORY"],
            sha=os.environ["GITHUB_SHA"],
            work_dir=Path(os.environ["RUNNER_TEMP"]) / "odbl",
            gh=_gh,
        )
    except PublishError as error:
        sys.stderr.write(f"error: {error}\n")
        return 1
    sys.stdout.write(f"Published release {tag}.\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
