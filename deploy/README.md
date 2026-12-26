# Deploy files

These files run the pilot on the server: the API (#93), which replaced the placeholder app of the hosting foundation, and the web app (#86). Each has its own image and its own release. Design: [the web app's deploy](../docs/superpowers/specs/2026-12-04-web-deploy-design.md).

| File | What it is |
|---|---|
| `api.Dockerfile` | Builds the API image in two stages, with the base images pinned by digest. Build from the repository root with `--build-arg VESTAGRAPH_COMMIT=<sha>`. The image runs as user `10001`, listens on port 8080 and holds only the API, its workspace packages (`vestagraph-area`, `vestagraph-area-read`, `vestagraph-engine`) and the fixture data, not the tests or uv. |
| `web.Dockerfile` | Builds the web app's image in two stages, with the base image pinned by digest. Build with `frontend/` as the context: `docker build -f deploy/web.Dockerfile --build-arg GIT_COMMIT=<sha> frontend` (`frontend/.dockerignore` sets what is sent). The image runs as user `10001`, listens on port 3000 and holds only Next.js's standalone server, `.next/static` and `public/` (the photos), not the tests, sharp or libvips. |
| `compose.yml` | The Compose services `api` and `web` for the server. It has three placeholders: `<CADDY_NETWORK>` (the name of the existing reverse-proxy network), `<SECRETS_DIR>` (the folder where the infrastructure repository's secrets play writes the secret files) and `<STATE_DIR>` (the host folder that holds the pipeline's state file, `source-state.json`, bound read-only at `/var/lib/vestagraph`; Compose does not create it, so the API will not start until it exists; infra#236). The API has two secrets, each mounted as a file and never read from the environment: the bot-check key for Report a problem, `altcha_hmac_secret` at `/run/secrets/altcha_hmac_secret` (#507), and the read-only database role's pooled connection string, `area_reader_database_url` at `/run/secrets/area_reader_database_url` (#733). The API loads both at start; it uses the database one only once its area answers are switched to the database, and reads `DATA_STATE_FILE` only then too. The web service needs no secret. The web app reaches the API at `http://api:8080`. |

## How requests reach them

Caddy, on the server, sends `/api/*` and `/healthz` to `api:8080` and everything else to `web:3000`. So `https://vestagraph.com/healthz` names the API's commit and `https://vestagraph.com/health/live` the web app's. The web app answers `/health/live` with `Cache-Control: no-store`, so no cache can show the release check an old commit.

## The area check is closed

The API image starts with `AREA_CHECK_OPEN` unset, so `POST /api/area-check` answers `503 Not available yet` and does not read the request body. Only the founder turns it on, together with the Privacy notice (decision 0014); it is an environment setting in the server's copy of `compose.yml`, not part of this template. With `APP_ENV=production`, turning `AREA_CHECK_OPEN` on also needs `AREA_DATA_SOURCE=database` (and the database ready: R5 to R7 and R10 of batch 3); otherwise the API refuses to start, by design (the fail-closed guard, design 2026-12-08).

## Two releases

| | API | Web app |
|---|---|---|
| Workflow | `.github/workflows/images.yml` | `.github/workflows/images-web.yml` |
| Live image | `vestagraph-api-live:production` | `vestagraph-web-live:production` |
| Checked after the push | `/healthz` reports the commit | `/health/live` reports the commit |
| Launch guard (OP-06) | no (the API serves no pages) | yes, with the smoke check, before the push |

Only the release job writes each package: after CI has passed on `main` for the commit (or, for a release by hand, after the founder's approval), it builds the image from that commit, checks it and pushes `sha-<commit>` and `production` with a token held by the environment `production-auto`. Each workflow runs only when its own files change, so a web change never queues an API release, and the reverse; they share only `deploy/compose.yml`, `tools/release_check.py` and `tools/release_gate.py`, which start both. A documentation-only merge queues nothing.

- **API paths:** the API, area and engine packages, the fixture data and schemas, the root `pyproject.toml`, `uv.lock`, `deploy/api.Dockerfile`, `deploy/compose.yml`, `.dockerignore`, `tools/release_check.py`, `tools/release_gate.py` and `images.yml`.
- **Web paths:** `frontend/` (except `e2e/`, `*.test.ts(x)` and the Vitest set-up), `deploy/web.Dockerfile`, `deploy/compose.yml`, `tools/release_check.py`, `tools/release_gate.py`, the launch guard (`tools/launch_guard.py`, `tools/launch_placeholders.json`), `tools/web_smoke_check.py` and `images-web.yml`.

**The gate (#706).** A release after a merge is automatic (decision 0060, note of 24 Dec 2026). It uses the environment `production-auto`, and `tools/release_gate.py` and the release job replace the founder's approval:

1. The release waits until CI has passed on `main` for that exact commit. If CI failed there, nothing is released.
2. It never replaces the live commit with an older one, and stops if the live page cannot be read for 90 seconds.
3. The new image is started on the runner and checked. Before the push, the image of the commit that is live is noted; if it cannot be read, the release stops.
4. If the live page does not report the new commit within 10 minutes, `:production` goes back to the noted image and the run fails (GitHub tells the person who triggered it). The server follows within about 5 minutes, so a broken release can be live for about 15 minutes.

What to know:

- **After an undo or a rollback, fix or revert the change on `main`.** The next release contains everything on `main`, the bad change too.
- An undo puts back the image only, not any data.
- The check cannot tell a broken release from a page it cannot reach. If Cloudflare blocks the runner for 10 minutes, a good release is undone; repeat it.
- A change can stay unreleased until the next change to the same image, or a release by hand: when CI failed on its commit and the fix touched no image file, or when two quick pushes were queued in the wrong order (GitHub does not promise the order).
- **A release started by hand** waits for the founder's approval in the environment `production`, outside the queue. It may go back to an older commit, or build the live commit again (a new build then replaces `sha-<commit>`). It checks neither CI nor the order, and it is never undone by itself.
- **To repeat a release, choose "Re-run all jobs", never one job:** GitHub keeps the old approval and pause check when only one job is re-run, so such a run releases nothing and fails.

**For a rollback, pause first:** a change that is already queued would go live right after it and bring the bad change back. (1) Set the repository variable `RELEASES_PAUSED` to `true` (Settings, Secrets and variables, Actions, Variables); a paused release stops before the queue, so it cannot cancel your rollback. (2) Run the workflow by hand with the good commit; the founder approves it. (3) Revert or fix the bad change on `main`. (4) Set the variable to `false`, then re-run all jobs of the newest commit's release if it stopped while paused.

**Rollback:** run that image's workflow by hand with an earlier `main` commit (if a failed release could not be undone: the commit that was live before it); it rebuilds that commit. It works for API commits from #93 on and web commits from #86's deploy on: older commits have no Dockerfile, so the build fails safely and pushes nothing.

**The web release's checks.** Every web pull request builds the image and runs `tools/web_smoke_check.py` against it: `/` answers HTML, the first `/_next/static/` file it links answers, the photo `/images/01-terraced-street-800.jpg` answers as an image, and `/health/live` answers `no-store`. (The end-to-end tests copy `public/` and `.next/static` themselves, so only the image shows a missing copy.) In the release, after the build and before the push, the **launch guard** starts the new image on the runner and reads its pages. If a page holds a draft string such as "To be written before launch (SE-02)", or a page cannot be read, the release stops and nothing is pushed; the log names each page and string. The smoke check then runs with the commit. The fix is to write the missing text, or, for a rollback, to choose a commit without draft text. The release uses `main`'s copies of the guard, its list and the smoke check, so a rollback to a commit with drafts stops too.

**While the pages hold draft text** (4 Dec 2026: the Privacy notice's unwritten parts, Accessibility's contact details, and the stub pages for Check an area, About the data, Use in ChatGPT or Claude, the energy certificate and the chat), every web release stops at the guard. Such a release stops before the push.

## Release first, split after

*History: done on 20 Dec 2026; the web app is live (infra#222).* No `vestagraph-web-live:production` image exists until a web release passes the guard, so the server's Caddy keeps its current upstream until then (a split with no web image would answer 502 on every page). The first web release that passes pushes the image and then times out at its last step, the wait for `/health/live`: expected once, as the API's first release did on 29 Nov 2026. The founder's Mac session then adds the `web` service and Caddy's split in the infrastructure repository, checks that Cloudflare does not cache `/health/live`, and checks that `/health/live` reports the commit. After that, the founder locks the new package down in GitHub (public, no repository under Actions access).

## Where the server copy lives

The real server copy of `compose.yml`, with the placeholders filled in, lives in the private infrastructure repository. This folder holds only the public template.
