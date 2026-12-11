# `make check-fast`: a fast check for the agent sandbox (#542)

Short design (a small change). Request: #542 ("Request from infra"), tracking issue infra#205; the founder's choice of 9 Dec 2026, "Fast in sandbox, full in CI (Recommended)" (house rules; infra#200 closed in its favour).

## Why

The full `make check` takes 45 to 60 minutes in the agent sandbox (2 GB of memory, 1.5 CPUs) and about 15 in CI. Most of that time is the Playwright run: every in-scope `@ui` scenario and page check in four variants (light and dark, at 390 and 1440 px), with the browser in Docker (`E2E_DOCKER=1`). Agents push after the fast check; CI still runs the full check on each pull request, and every check must pass before a merge.

## Goals

- `make check-fast`: everything `make check` runs except the production `next build`, and the browser tests only when the web app changed.
- Python-only and documentation-only branches skip the browser tests entirely.

## Non-goals

- Splitting CI's Playwright run into shards (#542 offers it "if it helps CI time"). CI takes about 15 minutes; a workflow change is a founder merge. Left for a later request if CI time becomes a problem.
- Any change to `make check` or CI.

## Anti-goals

- A fast check that passes when the web app is broken in a way it could cheaply catch (a type error, a lint error, a scenario that fails in every variant).
- A fast check that agents treat as the merge gate: CI's full check stays the gate.

## Approaches

1. **All scenarios, one variant** (chosen). When anything under `frontend/` or `docs/specs/` changed, run every scenario and page check once, in light theme at 390 px (a narrow screen catches most layout problems). About a quarter of the full browser run. Dark-only or desktop-only failures are found by CI.
2. **All four variants.** The full browser suite whenever the web app changed. Fewest surprises in CI, but web work stays at 45 to 60 minutes a push.
3. **Playwright's `--only-changed`.** It runs only test files that changed or import a changed file ([Playwright CLI](https://playwright.dev/docs/test-cli)). Our tests open the built site and import no page components, so a component change would run nothing.

Founder, 11 Dec 2026, prompt window: "All scenarios, one variant (Recommended)". Recorded as register line WW-36.

## Design

- **What changed:** files that differ between `origin/main` (the merge base) and the working tree, including uncommitted and untracked (not ignored) files. A small Python tool in `tools/` prints whether any path is under `frontend/` or `docs/specs/`. If `origin/main` is missing, it says so and treats the web app as changed (run, rather than skip).
- **`make check-fast`:** `restore`, `conflict-check`, mypy and the web app's `tsc` typecheck (no `next build`), `format-check`, `generated-check`, `validate`, `lint`, pytest (same markers and options as `make test`), Vitest, then the browser tests for the light 390 px variant if the web app changed, or a line saying they were skipped and why.
- **Selecting one variant:** Playwright's `--project` option with the two light 390 px project names (the scenarios and the page checks). The Docker path (`scripts/e2e-docker.sh`) passes its arguments to `playwright test`, so both paths take the same arguments.
- **Docs:** AGENTS.md ("When building", "Commands", the step table) and the Makefile's help say agents in the sandbox run `make check-fast` and CI runs `make check`.

## Left to the builder

- Exact project names and whether the variant is a Makefile variable.
- Tests for the change-detection tool (pytest, `tools/` tests).
