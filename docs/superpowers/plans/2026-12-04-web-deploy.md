# The web app's deploy (#86) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the web app (`frontend/`) its own image and approved release, next to the API's, so a merge on `main` can reach a running web container on `vestagraph.com`.

**Architecture:** A two-stage `deploy/web.Dockerfile` builds Next.js's standalone server from the `frontend/` folder. A new workflow `images-web.yml` mirrors `images.yml` (build on pull requests, then approve, launch guard, push `vestagraph-web-live`, wait for `/health/live`). `images.yml` narrows to the API's own paths and drops the guard. Two small stdlib tools change or arrive: the launch guard gains a health-path setting, and a new smoke check proves the image serves pages, photos, style files and an uncached health page.

**Tech Stack:** Docker (BuildKit), GitHub Actions, Next.js 16 standalone output, Node 26, pnpm 12, Python 3.12 stdlib tools (the runner's own python3) tested with pytest, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-04-web-deploy-design.md` (approved 4 Dec 2026).

## Global Constraints

- `images.yml`, `images-web.yml`, `deploy/` and `.github/dependabot.yml` changes make this a **founder merge**.
- Base images pinned by digest (as `deploy/api.Dockerfile`); Node 26 (`.node-version`), pnpm `12.15.0` (`frontend/package.json` `packageManager`). Node 25 and later ship no corepack: install pnpm in the build stage with `npm install -g pnpm@12.15.0`. A digest published in the last 7 days is not used (WW-20).
- The image runs as user `10001:10001`, port `3000`, `HOSTNAME=0.0.0.0`, `NEXT_TELEMETRY_DISABLED=1`, with a read-only root file system; it holds only the standalone output, `public/` and `.next/static` (no sharp, `@img`, tests or the build's `node_modules`, BE-47, BE-48).
- `GIT_COMMIT` is a build argument read by `next build` (the health route is prerendered).
- Live package `ghcr.io/olaheavy-dev/vestagraph-web-live`, tags `sha-<commit>` and `production`, pushed only by the approved release with `secrets.GHCR_RELEASE_TOKEN`; `permissions: {}` at the top; no job has `packages: write`; actions pinned by SHA as in `images.yml`.
- Tools under `tools/` stay standard-library only and parse as Python 3.12 (the runner's python3).
- Test names: `test_<method>_<condition>_<result>` (decision 0039).
- No `Co-Authored-By` or "generated with" lines in commits.

## Review Focus

1. **The photos or style files missing from the image while CI is green** (the T5 note): the smoke check must fetch a real `/_next/static/` file linked from `/` and `/images/01-terraced-street-800.jpg` from the built image, not the dev server. Pinned in Task 3 and run in Task 4.
2. **A stale commit from a cache on `/health/live`**: `Cache-Control: no-store` on the built image's answer, not only in a unit test of the route. Pinned in Task 2 (config test) and Task 3 (smoke check asserts the header).
3. **The read-only container failing on its first write** (Next.js writing a cache folder at run time): the Task 4 run uses `--read-only` with the same `tmpfs` as Compose and loads every guard page.
4. **A web change queuing an API release** (or the reverse): Task 5's path lists; checked by listing them side by side in the pull request description.
5. **The guard silently passing because it waited on the wrong health path**: Task 1 tests that a custom health path is the one polled, and that the old default stays `/healthz`.

---

### Task 1: The launch guard's health path

**Files:**
- Modify: `tools/launch_guard.py` (module docstring, `wait_until_up`, `main`)
- Test: `tools/tests/test_tools_launch_guard.py`

**Interfaces:**
- Produces: `wait_until_up(base_url: str, timeout_s: int, interval_s: float, fetch: Fetch, health_path: str = "/healthz") -> bool`; CLI flag `--health-path` (default `/healthz`). Task 5 calls `--health-path /health/live`.

- [ ] **Step 1: Write the failing tests**
  - `test_wait_until_up_custom_health_path_polls_that_path`: a fake `fetch` records URLs and answers 200 only for `http://x/health/live`; `wait_until_up("http://x", 1, 0, fetch, "/health/live")` is `True` and the first recorded URL is `http://x/health/live`.
  - `test_main_health_path_flag_is_used`: following `test_main_clean_site_returns_0`'s pattern, `main([... "--health-path", "/health/live"])` returns 0 and the patched fetch saw `/health/live`, never `/healthz`.
  - `test_main_app_never_starts_message_names_the_health_path`: with `--health-path /health/live` and nothing answering, stderr contains `/health/live`.
- [ ] **Step 2: Run them and see them fail:** `uv run pytest tools/tests/test_tools_launch_guard.py -k health_path -v`; expected: FAIL (unexpected argument).
- [ ] **Step 3: Implement** the parameter, the flag and the message `The app did not answer {health_path} within {n} s.`; update the module docstring ("waits for the health path, `/healthz` by default").
- [ ] **Step 4: Run the file's tests:** `uv run pytest tools/tests/test_tools_launch_guard.py -v`; expected: all PASS, including the existing `/healthz` ones and `test_launch_guard_source_parses_as_python_312`.
- [ ] **Step 5: Commit:** `feat: launch guard health-path setting (#86)`.

### Task 2: `/health/live` is never cached

**Files:**
- Modify: `frontend/next.config.ts` (`headers()`)
- Test: `frontend/next.config.test.ts`

**Interfaces:**
- Produces: every response under `/health/:path*` has `Cache-Control: no-store` (plus the existing security headers). Task 3's smoke check asserts it on the built image.

- [ ] **Step 1: Write the failing test** in `next.config.test.ts`: `it("never lets a cache keep the health answer", ...)`: `headersFor("/health/live", "production")` has `cache-control` equal to `"no-store"`; and `headersFor("/", "production")` has no `cache-control` from the config (so pages keep Next.js's own caching).
- [ ] **Step 2: Run it and see it fail:** `pnpm --dir frontend exec vitest run next.config.test.ts`; expected: FAIL.
- [ ] **Step 3: Implement:** a second entry in `headers()`: `{ source: "/health/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] }`, with a one-line comment naming the release check.
- [ ] **Step 4: Run the web app's unit tests:** `pnpm --dir frontend test`; expected: PASS.
- [ ] **Step 5: Commit:** `feat: no-store on the web app's health page (#86)`.

### Task 3: The web image smoke check

**Files:**
- Create: `tools/web_smoke_check.py`
- Test: `tools/tests/test_tools_web_smoke_check.py`

**Interfaces:**
- Consumes: Task 2's header.
- Produces: CLI `python3 tools/web_smoke_check.py --base-url URL [--commit SHA] [--start-timeout 60]`; exit 0 when all checks pass, 1 otherwise, printing one line per failed check. Functions: `static_asset_path(home_html: str) -> str | None` (the first `/_next/static/` `src` or `href` in the page), `check_site(base_url: str, fetch: Fetch, commit: str | None) -> list[str]` (the failures, empty when all pass). `Answer = tuple[int, dict[str, str], bytes]` (status, headers with lower-case names, body) and `Fetch = Callable[[str], Answer]`, defined in this file (no import from `launch_guard.py`, so each tool stays one file).

The checks, in order: wait for `/health/live` (as the guard waits); `/` answers 200 with `text/html`; a `/_next/static/` path from `/` exists and answers 200; `/images/01-terraced-street-800.jpg` answers 200 with an `image/` type; `/health/live` answers 200, `Cache-Control` contains `no-store`, and the JSON has `status` `"ok"` and, when `--commit` is given, that commit.

- [ ] **Step 1: Write the failing tests** with a fake `fetch` (a dict of URL to answer):
  - `test_static_asset_path_script_tag_returns_path` and `test_static_asset_path_none_returns_none`.
  - `test_check_site_everything_answers_returns_empty`.
  - `test_check_site_photo_404_reports_the_photo` (the T5 case).
  - `test_check_site_no_static_link_reports_it`.
  - `test_check_site_static_file_404_reports_it`.
  - `test_check_site_health_cacheable_reports_no_store`.
  - `test_check_site_wrong_commit_reports_both_commits`.
  - `test_main_app_never_starts_returns_1`.
  - `test_web_smoke_check_source_parses_as_python_312` (as the guard's test does).
- [ ] **Step 2: Run them and see them fail:** `uv run pytest tools/tests/test_tools_web_smoke_check.py -v`; expected: FAIL (no module).
- [ ] **Step 3: Implement** with `urllib.request` and `html.parser`, no redirects followed, a 5 MB read cap, as `launch_guard.py` does.
- [ ] **Step 4: Run them and see them pass**, then `uv run ruff check tools && uv run mypy tools`; expected: PASS, clean.
- [ ] **Step 5: Commit:** `feat: web image smoke check (#86)`.

### Task 4: The web image and its Compose service

**Files:**
- Create: `deploy/web.Dockerfile`, `frontend/.dockerignore`
- Modify: `deploy/compose.yml` (add `web`), `.github/dependabot.yml` (the docker entry's comment: it reads both Dockerfiles)

**Interfaces:**
- Consumes: Task 3's tool to verify.
- Produces: `docker build -f deploy/web.Dockerfile --build-arg GIT_COMMIT=<sha> frontend` (the build context is `frontend/`, so the root `.dockerignore` stays the API's). Task 5 uses exactly this command and the `docker run` flags below.

Dockerfile shape: stage `build` from `node:26-slim@sha256:…` (`npm install -g pnpm@12.15.0`; copy `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`; `pnpm install --frozen-lockfile`; copy the rest; `GIT_COMMIT` as `ARG` and `ENV` before `pnpm exec next build`); final stage from the same `node:26-slim` digest with `LABEL org.opencontainers.image.source`, copying `.next/standalone` to `/app`, `.next/static` to `/app/.next/static` and `public` to `/app/public`, `USER 10001:10001`, `EXPOSE 3000`, `CMD ["node", "server.js"]`. `frontend/.dockerignore` keeps out `node_modules`, `.next`, `test-results`, `e2e`, `playwright-report`, `*.tsbuildinfo` and `.env*`.

Compose `web`: image `ghcr.io/olaheavy-dev/vestagraph-web-live:production`; `environment`: `API_BASE_URL: http://api:8080`; the same `restart`, `read_only`, `security_opt`, `cap_drop`, Watchtower labels, network and logging as `api`; `tmpfs` for any folder the run needs (found in Step 2); `mem_limit` from Step 3; `pids_limit: 64`; `healthcheck` with `node -e` fetching `http://127.0.0.1:3000/health/live`.

- [ ] **Step 1: Build the image:** `docker build -f deploy/web.Dockerfile --build-arg GIT_COMMIT=$(git rev-parse HEAD) -t vestagraph-web:test frontend`; expected: success. Then `docker run --rm vestagraph-web:test sh -c 'ls /app/node_modules | grep -c -E "^(sharp|@img)$"'` prints `0`.
- [ ] **Step 2: Run it as the server will, and smoke-check it:** `docker run -d --name web-test --read-only --cap-drop ALL --security-opt no-new-privileges:true --memory 256m --pids-limit 64 -p 127.0.0.1:3000:3000 vestagraph-web:test`, then `python3 tools/web_smoke_check.py --base-url http://127.0.0.1:3000 --commit $(git rev-parse HEAD)`; expected: exit 0. If `docker logs web-test` shows a write error (`EROFS`), add a `--tmpfs` for that folder (and the same `tmpfs` in Compose) and repeat.
- [ ] **Step 3: Run the launch guard against it:** `python3 tools/launch_guard.py --base-url http://127.0.0.1:3000 --strings tools/launch_placeholders.json --health-path /health/live`; expected: exit 1, naming the draft strings on the stub pages (this is the guard working, not a failure of this task). Record `docker stats --no-stream web-test` memory and set `mem_limit` to about twice the measured use, rounded up to a multiple of 64 MB. Then `docker rm -f web-test`.
- [ ] **Step 4: Check the Compose file:** `docker compose -f deploy/compose.yml config -q` after replacing `<CADDY_NETWORK>` in a scratch copy; expected: no error.
- [ ] **Step 5: Commit:** `feat: the web app's image and Compose service (#86)`.

### Task 5: The web release workflow, and the API's narrowed

**Files:**
- Create: `.github/workflows/images-web.yml`
- Modify: `.github/workflows/images.yml` (paths; remove the launch guard step and its copies; header comment)

**Interfaces:**
- Consumes: Task 1's `--health-path`, Task 3's smoke check, Task 4's build command and run flags.

`images-web.yml` is `images.yml` with these differences: `name: Images (web)`; `LIVE_IMAGE: ghcr.io/olaheavy-dev/vestagraph-web-live`; paths `frontend/**`, `deploy/web.Dockerfile`, `deploy/compose.yml`, `tools/release_check.py`, `tools/launch_guard.py`, `tools/launch_placeholders.json`, `tools/web_smoke_check.py`, `.github/workflows/images-web.yml`; the `build` job builds with Task 4's command, runs the image with Task 4's flags (and the Compose `tmpfs`) and runs `tools/web_smoke_check.py` (no `--commit`, since the pull request build has none to compare); the release's concurrency group `release-production-web`; the runner copies `release_check.py`, `launch_guard.py`, `launch_placeholders.json` and `web_smoke_check.py` from `main`; the guard step runs the web image on port 3000 and passes `--health-path /health/live`, then the smoke check runs with `--commit "$COMMIT"` before the push; the last step waits on `https://vestagraph.com/health/live`.

`images.yml` paths become: `pyproject.toml`, `packages/vestagraph-api/**`, `packages/vestagraph-area/**`, `packages/vestagraph-engine/**`, `packages/fixtures/data/**`, `packages/fixtures/schema/**`, `uv.lock`, `deploy/api.Dockerfile`, `deploy/compose.yml`, `.dockerignore`, `tools/release_check.py`, `.github/workflows/images.yml`.

- [ ] **Step 1: Write both files.**
- [ ] **Step 2: Lint them:** `docker run --rm -v "$PWD":/repo -w /repo rhysd/actionlint:1.7.7 -color .github/workflows/images.yml .github/workflows/images-web.yml` (or the version `workflow-lint.yml` pins); expected: no output. Zizmor runs in CI on the pull request.
- [ ] **Step 3: Check the path lists:** the only shared paths are `deploy/compose.yml` and `tools/release_check.py` (`comm -12` on the two sorted lists); expected: exactly those two.
- [ ] **Step 4: Commit:** `feat: the web app's release workflow; the API's on its own paths (#86)`.

### Task 6: Records and the hand-over

**Files:**
- Modify: `deploy/README.md`, `docs/references/third-party.md` (a row for the Node base image, Node 26, with the official Docker image page), `docs/planning/status.md`, `docs/decisions/README.md` (register lines for the two new calls if the register records release mechanics; search for BE-45's pattern)
- Update (not tracked): the cut-over issue text in the scratchpad, adding the web part for the founder's Mac session.

- [ ] **Step 1: `deploy/README.md`:** two images and their table rows; Caddy's split (`/api/*` and `/healthz` to `api:8080`, the rest to `web:3000`); "release first, split after", with the first web release's expected time-out; rollback per image (the manual run of each workflow); the web release stops at the guard while draft text remains.
- [ ] **Step 2: Pre-flight check:** search for `images.yml`, `launch guard`, `vestagraph-api-live`, `/healthz`, `two images` and `deploy/**` across `docs/`, `AGENTS.md` and `tools/`; fix each statement this change makes stale (for example `AGENTS.md`'s founder-merge line names `images.yml`: add `images-web.yml`, and that line is itself founder-merge text, so say so in the pull request).
- [ ] **Step 3: `docs/planning/status.md`:** the deploy pull request is open (founder merge); the founder's steps after merge (approve a web release only once the pages hold no draft text; lock down `vestagraph-web-live` after its first release; the Mac session adds the `web` service and Caddy's split).
- [ ] **Step 4: Run `make check`;** expected: PASS.
- [ ] **Step 5: Commit:** `docs: records for the web deploy (#86)`.
