# The web app's deploy (#86): design

Date: 4 Dec 2026. Size: a project. Status: approved (founder, 4 Dec 2026, prompt window: "Approve (Recommended)", including the agent's four calls after the builder check). Issue: #86 (acceptance criterion "Deployed through the approved release, with the launch guard in the release log"). Follows the [web app shell design](2026-11-30-web-app-shell-design.md) ("Images when deployed: Two images (Recommended)"), the [pilot API design](2026-11-26-pilot-api-design.md) ("Cut-over") and the [launch guard design](2026-11-26-launch-guard-design.md) (OP-06).

## Intent and why

The founder wants the web app on `vestagraph.com`. The web app (`frontend/`, #438 and #448) is built and tested in CI but has no image, no release and no place on the server. This change builds the path from a merge on `main` to a running web container, the same way the API already gets there: an approved release, a launch guard, a live image that Watchtower pulls, a health check that names the commit, and a rollback.

## The picture

```mermaid
flowchart LR
    subgraph Release["Merge to main (each workflow on its own paths)"]
        W["images-web.yml<br/>build, approve, launch guard,<br/>push vestagraph-web-live"]
        A["images.yml<br/>build, approve,<br/>push vestagraph-api-live"]
    end
    V(["Visitor"]) --> CF["Cloudflare"] --> C["Caddy on apps-lon1"]
    C -- "/api/*, /healthz" --> API["api:8080<br/>(Python)"]
    C -- "everything else" --> WEB["web:3000<br/>(Next.js)"]
    W -. "Watchtower pulls" .-> WEB
    A -. "Watchtower pulls" .-> API
```

## The founder's choices (4 Dec 2026, prompt windows)

- **Order:** "Let's start deploying please", over "Pages first, deploy later" and a staging-only release. The deploy plumbing is built now, although the launch guard stops every web release until the pages' draft text is written (see "What this does not do yet").
- **Release:** "Two workflow files (Recommended)": `images.yml` stays the API's release, and a new `images-web.yml` releases the web app, each with its own paths, approval and rollback.
- Carried over from 30 Nov 2026: two images; Caddy sends `/api/*` to the API and everything else to the web app.

## Goals

1. `deploy/web.Dockerfile` builds the web app's image from the repository root: Next.js's standalone server, with `public/` copied to `<standalone>/public` and `.next/static` to `<standalone>/.next/static`, the build commit in `GIT_COMMIT`, running as user `10001` on port 3000 with a read-only file system.
2. `.github/workflows/images-web.yml` mirrors `images.yml`: a build on pull requests that touch the web app, and on `main` a release that waits for the founder's approval (`production` environment), rebuilds from the approved commit, runs the launch guard against the new web image on the runner, pushes `ghcr.io/olaheavy-dev/vestagraph-web-live` (`sha-<commit>` and `production`) with `GHCR_RELEASE_TOKEN`, checks the digest, then waits for `https://vestagraph.com/health/live` to report the commit. A manual run from `main` with a commit rolls back.
3. The image's smoke check in CI: the pull request build starts the image and checks that `/`, `/health/live` and `/images/01-terraced-street-800.jpg` answer 200 and that a `/_next/static/` file the home page links answers 200 (the T5 review's note: a missing copy would 404 the photos while the end-to-end tests stay green).
4. `deploy/compose.yml` gains the `web` service next to `api`, with the same hardening (read-only, `no-new-privileges`, `cap_drop: ALL`, a memory and process limit, Watchtower labels in the `vestagraph` scope, a health check, capped json-file logs) and `API_BASE_URL: http://api:8080`.
5. The launch guard moves to the web release. `images.yml` keeps building and releasing the API, but no longer runs the guard against the API image (the API serves no pages; the guard there only reads 404s).
6. Records: `deploy/README.md` (two images, the Caddy split, rollback per image), the Dependabot `docker` entry reads both Dockerfiles, `docs/references/third-party.md` (the Node base image), `docs/planning/status.md`, and the infrastructure steps for the founder's Mac (below).

## Non-goals

- Writing the pages' draft text, place search, the area result or any other page (their own features).
- The infrastructure change itself (private infrastructure repository, from the founder's Mac).
- Opening the area check (`AREA_CHECK_OPEN`), which stays the founder's decision with the Privacy notice.
- A staging site.

## Anti-goals

- A release path that can push a web image with draft text: the guard runs before the push, and "could not check" is never a pass.
- A second token or a wider permission: no job gets `packages: write`; the web release uses the `production` environment's existing token.
- Anything in the web image that the standalone output does not need (no `node_modules` from the build, no sharp or libvips, BE-47 and BE-48, no tests, no source maps beyond what Next.js ships).
- The API reachable by a new public path: Caddy's routes decide that, and only `/api/*` and `/healthz` go to the API.

## Constraints

- `images.yml`, `images-web.yml` and `deploy/` are founder merges (`AGENTS.md`, "Founder merges these").
- Base images pinned by digest, as in `deploy/api.Dockerfile`; Node 26 (`.node-version`) and pnpm 12 (`frontend/package.json`) inside the build stage only.
- The web app reads `API_BASE_URL` and `CSP_CONNECT_SRC` per request, so one build serves every environment; `GIT_COMMIT` is read by `next build` (the health route is prerendered), so it is a build argument.
- Running as a read-only container: anything Next.js writes at run time (its cache folder) needs a small `tmpfs`, sized and named in the Compose file.
- The 7-day rule for new releases applies to the Node base image digest.

## Approaches

- **A. Two workflow files (chosen).** `images.yml` for the API, `images-web.yml` for the web app. Each runs only when its own paths change, has its own approval screen, its own concurrency group and its own rollback. Costs about 150 lines of near-duplicate workflow.
- **B. One workflow, two jobs.** A script decides which image changed. Less duplication, but new detection logic that could build the wrong image or skip one, and GitHub's path filter only works per workflow. Not chosen.
- **C. One image with both apps.** Ruled out on 30 Nov 2026 (two images chosen): one release would tie the web app's and the API's rollbacks together and mix two runtimes in one container.

## The agent's calls (for the founder to check)

- **Health addresses:** Caddy keeps `/healthz` on the API, so the uptime check (`.github/workflows/uptime.yml`) and the API's release check stay unchanged; the web release checks `/health/live`, which names the web build's commit.
- **The guard moves:** only the web release runs it (goal 5). If the API ever serves pages, the guard goes back on it.
- **Live package name:** `vestagraph-web-live`; the founder locks it down after its first release (public, no repository under Actions access), as for the API on 29 Nov 2026.
- **Port:** 3000 inside the container (Next.js's default); nothing is published on the host, Caddy reaches it on the shared network.
- **Order on the server (builder check, 4 Dec 2026): release first, split after.** No `vestagraph-web-live:production` image exists until a web release passes the guard, so the Caddy split is not applied before then (a split with no web image would answer 502 on every page). The first web release that passes the guard pushes the image and then times out at its last step (the wait for `/health/live`), expected once and noted in the status file, as the API's first release did on 29 Nov 2026. The founder's Mac session then adds the `web` service and the Caddy split, and checks `/health/live` reports the commit. `deploy/README.md` says this.
- **`/health/live` is never cached (builder check):** the route answers with `Cache-Control: no-store`, so neither Cloudflare nor Caddy can serve the release check a stale commit; the CI smoke check asserts that header. The Mac session's steps also check that Cloudflare does not cache `/health/live`.
- **The guard's health path:** `tools/launch_guard.py` gains a health-path argument (default `/healthz`, unchanged for anything else); the web release passes `/health/live`. Tested.
- **Each workflow only on its own paths:** `images.yml`'s paths narrow to the API's (its Dockerfile, not all of `deploy/`, and without the launch guard files), so a web change never queues an API release; `deploy/compose.yml` and `.dockerignore` stay on both, as each image's release reads them.
- **Web paths that start a web release:** `frontend/**` (except tests and e2e), `deploy/web.Dockerfile`, `deploy/compose.yml`, the launch guard files and `images-web.yml` itself. A change to `packages/fixtures/data/**` also changes the web app's generated copies, which live under `frontend/`, so it is covered.

## What this does not do yet

- **The web release stops at the launch guard** until the pages hold no draft text. *Updated 13 Dec 2026 (#603, after #614 and #616):* the pages that show a guard-listed marker on purpose are now the Privacy notice's unwritten parts (SE-02), the Accessibility page's contact line and its "To be completed after testing" line, the energy certificate stub (until #595) and the place-search line on the landing. Check an area (`/area`) and About the data no longer carry one. Chat (#614) and Use in ChatGPT or Claude (#603) no longer carry a marker either (PD-22 amendment, 13 Dec 2026: the founder checks them by hand at go-live; FE-117 shows "In development" on this page instead). So each merge that changes the web app queues a release the founder can reject or let fail at the guard; nothing is pushed.
- **The server needs the infrastructure change** before any web release can pass its last step: the `web` service in the server's Compose file and the Caddy split (`/api/*` and `/healthz` to `api:8080`, everything else to `web:3000`). This is added to the cut-over issue for the founder's Mac session. Until then a web release would time out at its health check, as the API release did before its cut-over.

## Left to the builder

- The Dockerfile's stages (pnpm's fetch and install with the frozen lock file, the Next.js build with telemetry off, the standalone copy) and the exact `tmpfs` paths.
- How the CI smoke check finds a `/_next/static/` file from the home page.
- Whether the release check reuses `tools/release_check.py` with a new path argument or needs a small change, with tests either way.
- The memory limit, from a measured run of the standalone server (start at 256 MB and measure).

**Outcomes (4 Dec 2026, the builder's rulings):** no `tmpfs`: a read-only run read every page with no write error (prerendered pages are cached without revalidation; a later `cacheLife` or `revalidate` would need one, and the CI smoke check would show it); memory 58 to 67 MiB, so `mem_limit: 128m`; base image Node 26.13.1, because 26.14.0's image was under the seven-day wait; `e2e/` stays in the build context, because `next build` type-checks `playwright.config.ts`.
