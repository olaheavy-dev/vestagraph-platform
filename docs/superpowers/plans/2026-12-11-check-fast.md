# `make check-fast` Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `make check-fast` target for the agent sandbox: everything `make check` runs except `next build`, with the browser tests only when the web app changed, in one variant (light, 390 px).

**Architecture:** A standard-library Python tool, `tools/web_changed.py`, decides from git whether anything under `frontend/` or `docs/specs/` differs from the merge base with `origin/main` (committed, uncommitted or untracked). The Makefile's `check-fast` runs the cheap steps, then calls the tool and either runs `frontend-e2e` with `E2E_ARGS` naming the light 390 px projects or prints why it skipped.

**Tech Stack:** GNU Make, Python 3.14 (standard library), pytest, Playwright's `--project` option ([Playwright CLI](https://playwright.dev/docs/test-cli)).

**Spec:** `docs/superpowers/specs/2026-12-11-check-fast-design.md`

## Global Constraints

- `make check` and CI do not change. CI's full check stays the merge gate.
- Fast variant: Playwright projects `light-390`, `pages-light-390`, `parity-light-390` and `plain` (the one project with no variant).
- Web-app paths: anything under `frontend/` or `docs/specs/`, plus the root `Makefile` and `.node-version` (added after the pre-push review). The tool exits 10 to skip; any other code runs the browser tests.
- When the tool cannot decide (no `origin/main`, git fails), it says so and the browser tests run.
- No new packages. Branch `chore/check-fast`. Commit prefix `chore:`/`test:`/`docs:`. No agent attribution.
- Test names `test_<method>_<condition>_<result>`.

## Review Focus

- A deleted file under `frontend/` (only in the diff, not on disk) must count as a change. Test: `test_changed_paths_deleted_frontend_file_is_listed`.
- An untracked new file under `docs/specs/` must count. Test: `test_changed_paths_untracked_spec_is_listed`.
- A renamed file moved out of `frontend/` must count (old path). Covered by `git diff --name-only --no-renames`; test `test_changed_paths_rename_out_of_frontend_lists_old_path`.
- A path like `frontend-notes.md` or `docs/specsheet.md` must not count. Test: `test_web_app_changed_similar_prefix_is_false`.
- A missing `origin/main` runs the tests, never skips. Test: `test_main_no_base_ref_says_run`.

---

### Task 1: The change-detection tool

**Files:**
- Create: `tools/web_changed.py`
- Test: `tools/tests/test_tools_web_changed.py` (style of `test_tools_conflict_markers.py`: a real `git init` in `tmp_path`, a bare clone acting as `origin`)

**Interfaces:**
- Produces:
  - `WEB_PREFIXES: tuple[str, ...] = ("frontend/", "docs/specs/")`
  - `web_app_changed(paths: Iterable[str]) -> bool`
  - `changed_paths(root: Path, base_ref: str = "origin/main") -> list[str] | None`: sorted union of `git diff --name-only --no-renames <merge-base>` (working tree against the merge base, so committed and uncommitted changes) and `git ls-files --others --exclude-standard`; `None` when the merge base cannot be found.
  - `main(argv: Sequence[str] | None = None) -> int`: `python tools/web_changed.py [root]`. Exit 0 = run the browser tests, exit 1 = skip. Prints one line: `Web app changed (<n> files under frontend/ or docs/specs/): running the browser tests in one variant.`, `No change under frontend/ or docs/specs/ since origin/main: browser tests skipped (CI runs them all).`, or `Could not compare with origin/main (<reason>): running the browser tests.`

- [ ] **Step 1: Write the failing tests:** `test_web_app_changed_frontend_path_is_true`, `test_web_app_changed_spec_path_is_true`, `test_web_app_changed_python_only_is_false`, `test_web_app_changed_similar_prefix_is_false` (`frontend-notes.md`, `docs/specsheet.md`), `test_web_app_changed_empty_is_false`, `test_changed_paths_committed_change_is_listed`, `test_changed_paths_uncommitted_change_is_listed`, `test_changed_paths_untracked_spec_is_listed`, `test_changed_paths_deleted_frontend_file_is_listed`, `test_changed_paths_rename_out_of_frontend_lists_old_path`, `test_changed_paths_no_base_ref_returns_none`, `test_main_web_change_returns_0`, `test_main_python_change_returns_1`, `test_main_no_base_ref_says_run` (returns 0, prints "Could not compare").
- [ ] **Step 2:** `uv run --locked pytest tools/tests/test_tools_web_changed.py -v`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement `tools/web_changed.py` (standard library; module docstring like `conflict_markers.py`; `git merge-base HEAD <base_ref>` first).
- [ ] **Step 4:** Re-run. Expected: all PASS. Then `uv run --locked ruff check tools && uv run --locked ruff format --check tools && uv run --locked mypy`.
- [ ] **Step 5:** Commit: `test: tool that says whether the web app changed since main (#542)`.

### Task 2: The Makefile target and the docs

**Files:**
- Modify: `Makefile` (`.PHONY`, `help`, `frontend-e2e`, new `check-fast` target)
- Modify: `AGENTS.md` ("When building": run the fast check in the sandbox; "Commands" table: a `make check-fast` row; step 4 of the "How work flows" table), `docs/decisions/README.md` (register line WW-36), `docs/planning/status.md`

**Interfaces:**
- Consumes: `tools/web_changed.py` exit codes (Task 1).
- Produces: `make check-fast`; `E2E_ARGS` (empty by default) passed to `playwright test` on both paths: `$(FRONTEND) e2e $(E2E_ARGS)` (pnpm appends arguments to the script's last command) and `./scripts/e2e-docker.sh $(E2E_ARGS)`.

- [ ] **Step 1:** Add `E2E_FAST_PROJECTS := --project=light-390 --project=pages-light-390 --project=parity-light-390 --project=plain` and `E2E_ARGS ?=`. `frontend-e2e` passes `$(E2E_ARGS)`.
- [ ] **Step 2:** `check-fast: restore conflict-check format-check generated-check validate lint`, then recipe: `uv run --locked mypy`, `$(FRONTEND) typecheck`, pytest exactly as in `test`, `$(FRONTEND) test`, then `if uv run --locked python tools/web_changed.py; then $(MAKE) frontend-e2e E2E_ARGS="$(E2E_FAST_PROJECTS)"; fi`. A comment says why (#542, WW-36) and that CI runs `make check`.
- [ ] **Step 3: Verify the skip path** on this branch before Task 2's docs touch nothing web: `make check-fast` ends with "browser tests skipped". (This branch changes no `frontend/` file, so the skip path is what runs.)
- [ ] **Step 4: Verify the run path:** in a throwaway worktree, touch a comment in a `frontend/src` file and run `E2E_DOCKER=1 make frontend-e2e E2E_ARGS="--project=light-390 --project=pages-light-390 --project=parity-light-390 --project=plain"`, or `uv run python tools/web_changed.py` then `pnpm --dir frontend exec playwright test --list $(E2E_FAST_PROJECTS)` to confirm only those four projects are selected (`--list` needs no browser). Record the counts against the full `--list`.
- [ ] **Step 5:** Docs: AGENTS.md lines above; WW-36 with the founder's words ("All scenarios, one variant (Recommended)", 11 Dec 2026; asked "Hope this would not affect our quality?", answered: CI's full check stays the merge gate; then "Approve (Recommended)"); status file.
- [ ] **Step 6:** Commit: `chore: make check-fast for the agent sandbox (#542)`.

## Execution

Native (inline), then one fresh-context Opus review of the whole branch: two small tasks, the second depends on the first's exit codes.
