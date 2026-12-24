"""Tests for tools/release_gate.py and the release workflows' safety steps (#706). No network."""

import io
import subprocess
import time
import urllib.error
from email.message import Message
from pathlib import Path
from typing import Any

import pytest
import release_gate

ROOT = Path(__file__).parents[2]
WORKFLOWS = ROOT / ".github" / "workflows"
NEW = "a" * 40
OLD = "b" * 40


def _run(**changes: object) -> dict[str, object]:
    run: dict[str, object] = {
        "head_sha": NEW,
        "event": "push",
        "head_branch": "main",
        "run_number": 7,
        "status": "completed",
        "conclusion": "success",
    }
    return run | changes


def test_ci_result_passed_run_returns_success() -> None:
    assert release_gate.ci_result({"workflow_runs": [_run()]}, NEW) == "success"


@pytest.mark.parametrize("conclusion", ["failure", "cancelled", "timed_out", "skipped"])
def test_ci_result_other_conclusion_is_not_success(conclusion: str) -> None:
    data = {"workflow_runs": [_run(conclusion=conclusion)]}
    assert release_gate.ci_result(data, NEW) == conclusion


@pytest.mark.parametrize(
    "change",
    [
        {"head_sha": OLD},
        {"event": "pull_request"},
        {"head_branch": "feature"},
        {"status": "in_progress", "conclusion": None},
    ],
)
def test_ci_result_run_that_does_not_count_returns_none(change: dict[str, object]) -> None:
    assert release_gate.ci_result({"workflow_runs": [_run(**change)]}, NEW) is None


def test_ci_result_newest_run_wins() -> None:
    runs = [_run(run_number=9, conclusion="failure"), _run(run_number=10)]
    assert release_gate.ci_result({"workflow_runs": runs}, NEW) == "success"


@pytest.mark.parametrize("data", [{}, [], None, {"workflow_runs": []}])
def test_ci_result_no_runs_returns_none(data: Any) -> None:
    assert release_gate.ci_result(data, NEW) is None


def test_wait_for_ci_error_then_running_then_passed_returns_success() -> None:
    answers: list[Any] = [
        OSError("reset"),
        {"workflow_runs": [_run(status="queued", conclusion=None)]},
        {"workflow_runs": [_run()]},
    ]

    def fetch() -> Any:
        answer = answers.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return answer

    assert release_gate.wait_for_ci(fetch, NEW, 60, 0) == "success"


def test_wait_for_ci_never_finished_returns_none() -> None:
    assert release_gate.wait_for_ci(lambda: {"workflow_runs": []}, NEW, 0, 0) is None


@pytest.mark.parametrize("answer", [{"commit": "unknown"}, {"commit": "a" * 39}, [], {}])
def test_live_commit_not_a_full_commit_returns_none(answer: Any) -> None:
    assert release_gate.live_commit(lambda: answer) is None


def test_live_commit_page_down_returns_none() -> None:
    def fetch() -> Any:
        raise OSError("connection refused")

    assert release_gate.live_commit(fetch) is None


def test_refusal_push_newer_than_live_goes_on() -> None:
    assert release_gate.refusal(NEW, OLD, manual=False, ancestor=lambda *_: True) is None


def test_refusal_push_older_than_live_stops() -> None:
    reason = release_gate.refusal(OLD, NEW, manual=False, ancestor=lambda *_: False)
    assert reason is not None
    assert "older" in reason


def test_refusal_push_live_unknown_stops() -> None:
    assert release_gate.refusal(NEW, None, manual=False, ancestor=lambda *_: True) is not None


@pytest.mark.parametrize("live", [NEW, OLD, None])
def test_refusal_manual_run_may_go_back_or_repeat_the_live_commit(live: str | None) -> None:
    assert release_gate.refusal(OLD, live, manual=True, ancestor=lambda *_: False) is None


def test_is_ancestor_real_history_follows_commit_order(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    for name in ("GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"):
        monkeypatch.delenv(name, raising=False)

    def git(*args: str) -> str:
        identity = ["-c", "user.name=t", "-c", "user.email=t@example.invalid"]
        command = ["git", *identity, "-c", "commit.gpgsign=false", *args]
        done = subprocess.run(command, cwd=tmp_path, check=True, capture_output=True, text=True)  # noqa: S603
        return done.stdout.strip()

    git("init", "-q")
    git("commit", "-q", "--no-verify", "--allow-empty", "-m", "one")
    first = git("rev-parse", "HEAD")
    git("commit", "-q", "--no-verify", "--allow-empty", "-m", "two")
    second = git("rev-parse", "HEAD")
    monkeypatch.chdir(tmp_path)
    assert release_gate.is_ancestor(first, second)
    assert release_gate.is_ancestor(first, first)
    assert not release_gate.is_ancestor(second, first)
    assert not release_gate.is_ancestor(NEW, second)


def test_main_order_writes_live_commit(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    output = tmp_path / "output"
    monkeypatch.setenv("GITHUB_OUTPUT", str(output))
    monkeypatch.setattr(release_gate, "fetch_json", lambda *_: {"commit": OLD})
    monkeypatch.setattr(release_gate, "is_ancestor", lambda *_: True)
    assert release_gate.main(["order", "--url", "https://example.invalid", "--commit", NEW]) == 0
    assert output.read_text(encoding="utf-8") == f"live_commit={OLD}\n"


@pytest.mark.parametrize(("conclusion", "code"), [("success", 0), ("cancelled", 1)])
def test_main_ci_exit_code(conclusion: str, code: int, monkeypatch: pytest.MonkeyPatch) -> None:
    data = {"workflow_runs": [_run(conclusion=conclusion)]}
    monkeypatch.setattr(release_gate, "fetch_json", lambda *_: data)
    assert release_gate.main(["ci", "--repo", "o/r", "--commit", NEW]) == code


DIGEST_A = "sha256:" + "1" * 64
DIGEST_B = "sha256:" + "2" * 64


class FakeRegistry:
    """Stands in for `docker buildx imagetools`; the first `failures` calls fail."""

    def __init__(self, tags: dict[str, str], failures: int = 0, *, read_only: bool = False) -> None:
        self.tags = tags
        self.failures = failures
        self.read_only = read_only

    def __call__(self, *args: str) -> str | None:
        if self.failures:
            self.failures -= 1
            return None
        if args[0] == "inspect":
            return self.tags.get(args[-1])
        assert args[:3] == ("create", "--prefer-index=false", "-t")
        if self.read_only:
            return None
        self.tags[args[3]] = args[4].split("@")[1]
        return ""


@pytest.mark.parametrize("code", [401, 403, 404])
def test_wait_for_ci_permanent_error_stops_at_once(code: int) -> None:
    error = urllib.error.HTTPError("https://x.invalid", code, "no", Message(), io.BytesIO())

    def fetch() -> Any:
        raise error

    with error:
        assert str(code) in str(release_gate.wait_for_ci(fetch, NEW, 60, 60))


def test_wait_for_live_commit_retries_after_an_error() -> None:
    answers: list[Any] = [OSError("reset"), {"commit": OLD}]

    def fetch() -> Any:
        answer = answers.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return answer

    assert release_gate.wait_for_live_commit(fetch, 60, 0) == OLD


def test_refusal_push_already_live_stops() -> None:
    reason = release_gate.refusal(NEW, NEW, manual=False, ancestor=lambda *_: True)
    assert reason is not None
    assert "already live" in reason


def test_previous_uses_the_live_commit_not_the_production_tag(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    registry = FakeRegistry({f"img:sha-{OLD}": DIGEST_A, "img:production": DIGEST_B})
    output = tmp_path / "output"
    monkeypatch.setenv("GITHUB_OUTPUT", str(output))
    monkeypatch.setattr(release_gate, "docker_imagetools", registry)
    assert release_gate.main(["previous", "--image", "img", "--live-commit", OLD]) == 0
    assert output.read_text(encoding="utf-8") == f"digest={DIGEST_A}\n"


def test_previous_unreadable_image_stops_the_release(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(release_gate, "docker_imagetools", FakeRegistry({}))
    monkeypatch.setattr(time, "sleep", lambda _: None)
    assert release_gate.main(["previous", "--image", "img", "--live-commit", OLD]) == 1


def test_read_digest_one_failed_read_is_tried_again() -> None:
    registry = FakeRegistry({"img:x": DIGEST_A}, failures=2)
    assert release_gate.read_digest("img:x", registry, 0) == DIGEST_A


def test_put_back_after_failures_restores_the_digest() -> None:
    registry = FakeRegistry({"img:production": DIGEST_B}, failures=2)
    assert release_gate.put_back("img", DIGEST_A, registry, 0)
    assert registry.tags["img:production"] == DIGEST_A


def test_main_undo_registry_refuses_returns_one(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    registry = FakeRegistry({"img:production": DIGEST_B}, read_only=True)
    monkeypatch.setattr(release_gate, "docker_imagetools", registry)
    monkeypatch.setattr(time, "sleep", lambda _: None)
    assert release_gate.main(["undo", "--image", "img", "--digest", DIGEST_A]) == 1
    assert "could not be put back" in capsys.readouterr().out


@pytest.mark.parametrize(("extra", "code"), [([], 1), (["--manual"], 0)])
def test_main_order_older_commit_push_stops_manual_goes_on(
    extra: list[str], code: int, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("GITHUB_OUTPUT", raising=False)
    monkeypatch.setattr(release_gate, "fetch_json", lambda *_: {"commit": NEW})
    monkeypatch.setattr(release_gate, "is_ancestor", lambda *_: False)
    args = ["order", "--url", "https://example.invalid", "--commit", OLD, *extra]
    assert release_gate.main(args) == code


@pytest.mark.parametrize("name", ["images.yml", "images-web.yml"])
def test_workflow_release_only_push_skips_approval_and_is_undone(name: str) -> None:
    text = (WORKFLOWS / name).read_text(encoding="utf-8")
    approve = text[text.index("\n  approve:\n") : text.index("\n  release:\n")]
    release = text[text.index("\n  release:\n") :]
    assert "environment: production\n" in approve
    assert "concurrency:" not in approve
    assert "environment: production-auto\n" in release
    assert "github.ref == 'refs/heads/main' && needs.approve.result == 'success'" in release
    undo = text[text.index("- name: Put the previous image back") :].split("env:", 1)[0]
    assert "(failure() || cancelled()) && github.event_name == 'push'" in undo
    assert "steps.push.outcome != 'skipped'" in undo


@pytest.mark.parametrize("name", ["images.yml", "images-web.yml"])
def test_workflow_release_steps_are_in_the_safe_order(name: str) -> None:
    text = (WORKFLOWS / name).read_text(encoding="utf-8")
    release = text[text.index("\n  release:\n") :]
    assert "needs: [build, ci-passed, not-paused, approve]" in release
    assert "needs.ci-passed.result == 'success'" in release
    assert "needs.not-paused.result == 'success'" in release
    # A re-run of one job keeps the old approval and pause check: they count for one attempt only.
    same_attempt = "outputs.attempt == format('{0}', github.run_attempt)"
    assert f"needs.approve.result == 'success' && needs.approve.{same_attempt}" in release
    assert f"needs.not-paused.result == 'success' && needs.not-paused.{same_attempt}" in release
    assert "needs: [not-paused, approve, release]" in release
    # The pause must be checked before the job joins the queue, or it cancels a waiting rollback.
    assert "RELEASES_PAUSED" not in release
    paused = text[text.index("\n  not-paused:\n") : text.index("\n  approve:\n")]
    assert "PAUSED: ${{ vars.RELEASES_PAUSED }}" in paused
    assert "concurrency:" not in paused
    steps = [
        "- name: Never replace the live commit with an older one",
        "- name: Build the image from the commit",
        "- name: Check the new image",
        "- name: Log in to GHCR with the release token",
        "- name: Note the image that is live now",
        "- name: Push the live image",
        "- name: Wait for the live health page to report the commit",
        "- name: Put the previous image back",
        "- name: Log out of GHCR",
    ]
    places = [release.index(step) for step in steps]
    assert places == sorted(places)


def test_ci_workflow_push_on_main_has_own_group() -> None:
    text = (WORKFLOWS / "ci.yml").read_text(encoding="utf-8")
    assert "github.event_name == 'push' && github.sha || github.ref" in text


def test_images_workflow_api_run_flags_match_compose() -> None:
    compose = (ROOT / "deploy" / "compose.yml").read_text(encoding="utf-8")
    api = compose[compose.index("\n  api:\n") : compose.index("\n  web:\n")]
    images = (WORKFLOWS / "images.yml").read_text(encoding="utf-8")
    flags = images[images.index("RUN_FLAGS:") :].split("\n", 1)[0]
    for setting, flag in {
        "read_only: true": "--read-only",
        "- no-new-privileges:true": "--security-opt no-new-privileges:true",
        "mem_limit: 128m": "--memory 128m",
        "pids_limit: 64": "--pids-limit 64",
        "- ALL": "--cap-drop ALL",
        "APP_ENV: production": "-e APP_ENV=production",
    }.items():
        assert setting in api
        assert flag in flags
