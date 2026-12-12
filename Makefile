# Vestagraph: single entry point for every automated check (decisions 0035, 0049).
# CI runs `make check` (split across parallel jobs, register line WW-40); run it before pushing. Works on macOS and Linux with GNU Make 3.81 or later.
# Python (uv, decisions 0039 and 0049) and the web app in frontend/ (pnpm, from house-template-nextjs, decision 0049).

ARTIFACTS     := .artifacts
GENERATED     := packages/fixtures/generated
OPENAPI       := packages/vestagraph-api/openapi.json packages/vestagraph-api/src/vestagraph_api/contract_schemas.json

PYTEST_XML    := $(ARTIFACTS)/test-results/python/coverage.xml
FRONTEND      := pnpm --dir frontend
FRONTEND_GENERATED := frontend/src/lib/fixtures/types frontend/src/lib/api/schema.d.ts frontend/src/lib/generated

.PHONY: help restore frontend-restore conflict-check requirements requirements-check build format-check generated-check validate lint test check check-fast generate mutate clean frontend-generate frontend-e2e resize-images stop-test-servers board-parity

help:
	@echo "Targets: restore conflict-check build format-check generated-check validate lint test check check-fast generate mutate clean frontend-generate frontend-e2e resize-images stop-test-servers board-parity"
	@echo "  check = restore + conflict-check + build + format-check + generated-check + validate + lint + test (same as CI)"
	@echo "  check-fast = the agent sandbox's fast check (#542): check without next build; browser tests only when frontend/ or docs/specs/ changed, light at 390 px only"
	@echo "  build = mypy and the web app's types and production build; format-check = ruff format --check and Prettier"
	@echo "  lint = ruff check, import-linter, pnpm peers check and ESLint; test = pytest with coverage, Vitest and the Playwright e2e tests"
	@echo "  frontend-generate = the web app's generated types and five data copies (make generate runs it); frontend-e2e = Playwright against the production build, which it builds itself"
	@echo "  mutate = mutmut mutation testing of the Python cost engine (about a minute; not part of check or CI)"

# Locked mode: fails if uv.lock is out of date.
restore:
	@command -v uv >/dev/null || { echo "uv is missing: install uv 0.13.x (https://docs.astral.sh/uv/)"; exit 1; }
	uv sync --locked --all-packages
	$(MAKE) frontend-restore

# The web app's half of `restore`: its packages and Playwright's Chromium. CI's browser-test shards run only this half,
# because the browser tests need no Python (register line WW-40).
frontend-restore:
	@command -v pnpm >/dev/null || { echo "pnpm is missing: install pnpm 12 (https://pnpm.io/installation) and Node from .node-version"; exit 1; }
	$(FRONTEND) install --frozen-lockfile
	@if [ "$$E2E_DOCKER" = "1" ]; then echo "E2E_DOCKER=1: not downloading Chromium; the e2e tests use Playwright's Docker image."; else $(FRONTEND) exec playwright install --only-shell chromium; fi

# OPTIONAL, not part of `check` (register line BE-23): a pip-format export of uv.lock, kept as the fallback in case dependency
# review stops reading uv.lock. The 9 Nov 2026 proof (PRs #50, #51) showed it reads uv.lock directly;
# P1 of decision 0049 (#187) repeated it on 12 Nov 2026 (PRs #199, #200). To adopt it: add `requirements-check` after `restore` in `check`, commit requirements.txt, and allow both targets.
requirements:
	uv export --locked --all-packages --all-groups --no-emit-workspace --format requirements.txt --output-file requirements.txt

# Regenerates the export, then fails if it differs from what is committed (a staged-only change counts as stale).
requirements-check: requirements
	@changes="$$(git status --porcelain --untracked-files=all -- requirements.txt)"; \
	if [ -n "$$changes" ]; then \
		echo "requirements.txt is out of date: run 'make requirements' and commit it."; \
		echo "$$changes"; \
		exit 1; \
	fi
	@echo "requirements.txt: up to date."

build: restore
	uv run --locked mypy
	$(FRONTEND) typecheck
	$(FRONTEND) build

format-check: restore
	uv run --locked ruff format --check
	$(FRONTEND) format:check

# Checks every packages/fixtures/data, test-cases and generated file against its JSON Schema (decision 0018, BE-07).
# Runs the Python validator (vestagraph_fixture_validator, decision 0049 step P5).
validate: restore
	uv run --locked python -m vestagraph_fixture_validator

# The Gherkin specs (docs/specs) run under pytest-bdd (packages/specs/tests, decision 0049 step P6), where each tag is a pytest
# marker; scenarios that need a browser (@ui), an MCP server (@mcp) or that are withdrawn do not run here. Tests marked
# `live` call a real outside service (decision 0029) and never run here.
SPEC_MARKERS := not ui and not mcp and not withdrawn and not live

# Python lint (ruff, explicit rule list in pyproject.toml; decision 0039 section 2).
# Then import-linter checks the architecture rule (pyproject.toml [tool.importlinter]).
lint: restore
	uv run --locked ruff check
	uv run --locked lint-imports
	$(FRONTEND) peers check
	$(FRONTEND) lint

# pytest stops after 5 failures (register line BE-30); CI's job timeout is the only time limit.
# Shared by test and check-fast, so the two cannot drift apart.
PYTEST_RUN := uv run --locked pytest -m "$(SPEC_MARKERS)" --maxfail=5 --cov --cov-branch --cov-report=xml:$(PYTEST_XML) --cov-report=term
# SKIP_E2E=1 leaves out the Playwright run (register line WW-40): CI's first job runs `make check SKIP_E2E=1` and four
# parallel jobs run the browser tests, a quarter each, with Playwright's --shard. Empty (the default), `make check` and
# `make test` run everything, as before.
SKIP_E2E :=
test: build
	$(PYTEST_RUN)
	$(FRONTEND) test
ifeq ($(SKIP_E2E),1)
	@echo "SKIP_E2E=1: not running the Playwright tests (CI runs them in its browser-test shards)."
else
	$(MAKE) frontend-e2e
endif

# The in-scope @ui scenarios of docs/specs (playwright-bdd, frontend/e2e/in-scope.ts) and the plain Playwright tests, with axe, in four
# projects (light and dark at 390 and 1440 px). `bddgen` writes the test files into frontend/.features-gen first; Playwright's web
# server then runs `next build` and the standalone server, so this needs no earlier `make build`. No screenshot comparison
# here (pixels differ by machine; web app shell plan). With E2E_DOCKER=1 (set in the agent sandbox, never in CI) the browser
# is Chromium from Playwright's Docker image (frontend/scripts/e2e-docker.sh, #476); otherwise the one `restore` downloads.
# E2E_ARGS (empty unless check-fast sets it) go to `playwright test` on both paths.
E2E_ARGS :=
frontend-e2e:
	@if [ "$$E2E_DOCKER" = "1" ]; then cd frontend && ./scripts/e2e-docker.sh $(E2E_ARGS); else $(FRONTEND) e2e $(E2E_ARGS); fi

# Fails on leftover merge-conflict markers in tracked or untracked (not ignored) files (#372).
conflict-check: restore
	uv run --locked python tools/conflict_markers.py

check: restore conflict-check build format-check generated-check validate lint test

# The fast check for the agent sandbox (#542, register line WW-36): agents run it before a push; CI runs the full
# `make check`, which stays the merge gate. The same steps as `check`, except: no `next build` (the browser tests
# build the site themselves when they run), and the browser tests run only when something under frontend/ or
# docs/specs/ changed since origin/main (tools/web_changed.py; it runs them when it cannot tell), in one variant:
# light at 390 px, plus the plain tests, which have no variant. The root Makefile and .node-version also count as web
# changes. The tool exits 10 to skip; any other code (a crash is 1) runs the browser tests. CI finds dark-only or desktop-only failures.
E2E_FAST_PROJECTS := --project=light-390 --project=pages-light-390 --project=parity-light-390 --project=plain
check-fast: restore conflict-check format-check generated-check validate lint
	uv run --locked mypy
	$(FRONTEND) typecheck
	$(PYTEST_RUN)
	$(FRONTEND) test
	@rc=0; uv run --locked python tools/web_changed.py || rc=$$?; \
	if [ "$$rc" -ne 10 ]; then $(MAKE) frontend-e2e E2E_ARGS="$(E2E_FAST_PROJECTS)"; fi

# Runs the Python generator (vestagraph_generator, decision 0049 step P4): it reads packages/fixtures/data and writes
# packages/fixtures/generated/costs.json, area-result.json, council-result.json and energy-certificate-result.json, then writes the API's resolved contract schemas (package data, contract_schemas.json) and its contract (packages/vestagraph-api/openapi.json). Then runs frontend-generate for the web app's generated types and data copies (frontend/src/lib/). Commit the result. The generator deletes any other *.json in generated/.
generate: restore
	uv run --locked python -m vestagraph_generator
	uv run --locked python -m vestagraph_api.schemas
	uv run --locked python -m vestagraph_api.openapi_file
	$(MAKE) frontend-generate

# Stops the leftover Playwright e2e server (standalone Next.js, started from frontend/; register line WW-27); touches no other process.
stop-test-servers:
	uv run --locked python tools/stop_test_servers.py

# Board parity (#86): shoots the saved design boards next to the built pages and compares what they hold. Not part of `check`
# (it needs the boards, which live outside the repository). Usage: make board-parity BOARDS_DIR=<folder of *.dc.html>.
board-parity:
	@test -n "$(BOARDS_DIR)" || { echo "Give the boards folder: make board-parity BOARDS_DIR=<folder of *.dc.html>"; exit 2; }
	cd frontend && node scripts/board-parity.mjs "$(abspath $(BOARDS_DIR))"

# The web app's generated files (#86): fixture types (json-schema-to-typescript), API types (openapi-typescript) and copies of five
# data files, all from frontend/scripts/generate-types.mjs. It reads packages/vestagraph-api/openapi.json and
# packages/fixtures/generated/area-result.json, so it runs after the Python generators.
frontend-generate:
	$(FRONTEND) generate-types

# Manual step (not in `make check`, CI does not run it): writes the web-sized copies of the atmosphere photos into
# frontend/public/images/ with sharp, a build-only dev tool (register line BE-48). Commit the output.
resize-images:
	$(FRONTEND) exec node scripts/resize-images.mjs

# Regenerates, then fails if anything under packages/fixtures/generated/ differs from what is committed: a hand edit, an extra
# file, a deleted file or a stale costs.json (stage 2 plan, task 4b). It reads git status, so run it in a git checkout, and
# commit the generated files (a staged-only file still counts as a change).
generated-check: generate
	@changes="$$(git status --porcelain --untracked-files=all -- $(GENERATED))"; \
	if [ -n "$$changes" ]; then \
		echo "Generated files are out of date: run 'make generate' and commit them."; \
		echo "$$changes"; \
		git --no-pager diff --stat -- $(GENERATED); \
		exit 1; \
	fi
	@echo "Generated files: up to date."
	@changes="$$(git status --porcelain --untracked-files=all -- $(OPENAPI))"; \
	if [ -n "$$changes" ]; then \
		echo "The API's openapi.json or contract_schemas.json is out of date: run 'make generate' and commit it."; \
		echo "$$changes"; \
		git --no-pager diff --stat -- $(OPENAPI); \
		exit 1; \
	fi
	@echo "openapi.json and contract_schemas.json: up to date."
	@changes="$$(git status --porcelain --untracked-files=all -- $(FRONTEND_GENERATED))"; \
	if [ -n "$$changes" ]; then \
		echo "The web app's generated types or data copies are out of date: run 'make generate' and commit them."; \
		echo "$$changes"; \
		git --no-pager diff --stat -- $(FRONTEND_GENERATED); \
		exit 1; \
	fi
	@echo "Web app generated files: up to date."

# Mutation testing of the Python cost engine (decision 0049 item 11b, register line BE-33): mutmut changes the engine's code in
# small ways (a `<` becomes `<=`, a string is altered, a line is removed) and checks that a test fails each time. Slow (about a
# minute), so it is not part of `check` or CI: run it when the engine or its tests change.
# - mutmut reads [tool.mutmut] in packages/vestagraph-engine/pyproject.toml and must run in that folder (see the note there).
# - CI=true makes Hypothesis load its built-in `ci` profile (derandomize=True), so the property tests give the same result on
#   every run and the score is repeatable. `make test` keeps random seeds.
# - mutmut has no pass mark: tools/mutation_score.py reads its statistics and fails below MUTATION_BREAK (percent). The break
#   score sits just below the final measured score (BE-33); change it only on purpose, with the report.
# - mutants/ is deleted first so every run is a full, uncached run; the result is in mutants/mutmut-cicd-stats.json.
# Needs `fork`: macOS and Linux only (Windows through WSL).
MUTATION_BREAK  := 85
ENGINE_DIR      := packages/vestagraph-engine

mutate: restore
	rm -rf $(ENGINE_DIR)/mutants
	cd $(ENGINE_DIR) && CI=true uv run --locked mutmut run
	cd $(ENGINE_DIR) && uv run --locked mutmut export-cicd-stats
	uv run --locked python tools/mutation_score.py $(ENGINE_DIR)/mutants/mutmut-cicd-stats.json --break-score $(MUTATION_BREAK)

clean:
	rm -rf frontend/.next frontend/test-results frontend/playwright-report frontend/.features-gen $(ARTIFACTS) .coverage .mypy_cache .ruff_cache .pytest_cache .hypothesis mutants $(ENGINE_DIR)/mutants
	find packages -type d -name __pycache__ -prune -exec rm -rf {} +
