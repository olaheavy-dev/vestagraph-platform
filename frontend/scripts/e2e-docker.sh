#!/usr/bin/env bash
# The end-to-end tests with Chromium from Microsoft's Playwright image (`make frontend-e2e` with E2E_DOCKER=1; #476).
# The agent sandbox sets E2E_DOCKER=1 because the sandbox machine lacks Chromium's system libraries (glib, nss, X11),
# so a browser downloaded onto it cannot run. (Until 5 Dec 2026 its proxy also refused the browser download, which is
# redirected to storage.googleapis.com; AGENTS.md "Commands" has the detail.) CI does not set it and keeps the
# downloaded browser.
#
# Only the browser runs in the container, as `playwright run-server`; the tests and the standalone Next.js server
# still run here. playwright.config.ts connects to it when PLAYWRIGHT_BROWSER_SERVER is set, and exposes this
# machine's loopback addresses to the browser, so it reaches the test server on 127.0.0.1.
# Docs: https://playwright.dev/docs/docker (Remote connection) and
# https://playwright.dev/docs/api/class-testoptions#test-options-connect-options
#
# Security: the browser server has no authentication, so it is published on this machine's loopback only; inside the
# container it listens on all addresses, as Playwright's documented command does. The image is pinned by tag (the
# installed @playwright/test version), not by digest: a local, opt-in path that CI never uses.
# Arguments go to `playwright test`.
set -euo pipefail
cd "$(dirname "$0")/.."

command -v docker >/dev/null || { echo "E2E_DOCKER=1 needs Docker, and docker is missing." >&2; exit 1; }
docker info >/dev/null 2>&1 || { echo "E2E_DOCKER=1 needs Docker, and the Docker daemon is not answering." >&2; exit 1; }

# The server's version must match the installed @playwright/test, so the image tag follows it.
version=$(node -p "require('@playwright/test/package.json').version")
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "Unexpected @playwright/test version: '${version}'." >&2; exit 1; }
image="mcr.microsoft.com/playwright:v${version}-noble"

# Not --rm, so an early exit keeps its logs; the trap removes the container whether the tests pass, fail or are
# interrupted. The label lets a leftover (after a SIGKILL) be found with: docker ps -a --filter label=vestagraph-e2e. The dir and pid labels
# (this frontend folder and this script's PID) let `make stop-test-servers` remove only this checkout's containers whose
# script has died
container=""
trap '[ -n "$container" ] && docker rm -f "$container" >/dev/null 2>&1 || true' EXIT

fail_server() {
    echo "$1" >&2
    docker logs "$container" 2>&1 | tail -20 >&2 || true
    exit 1
}

container=$(docker run --detach --init --ipc=host --user pwuser --workdir /home/pwuser \
    --label vestagraph-e2e=1 --label "vestagraph-e2e.dir=$(pwd -P)" --label "vestagraph-e2e.pid=$$" \
    --publish 127.0.0.1::3000 "$image" \
    npx --yes "playwright@${version}" run-server --port 3000 --host 0.0.0.0)

running() { [ "$(docker container inspect -f '{{.State.Running}}' "$container" 2>/dev/null)" = "true" ]; }

port=$(docker port "$container" 3000/tcp 2>/dev/null | head -n 1 | sed 's/.*://') || true
[ -n "$port" ] || fail_server "The Playwright browser server in ${image} exited before it was ready."

ready=""
for _ in $(seq 180); do
    if curl -fs -m 2 -o /dev/null "http://127.0.0.1:${port}/"; then
        ready=1
        break
    fi
    running || fail_server "The Playwright browser server in ${image} exited before it was ready."
    sleep 1
done
[ -n "$ready" ] || fail_server "The Playwright browser server in ${image} did not answer within 180 seconds."

pnpm exec bddgen
PLAYWRIGHT_BROWSER_SERVER="ws://127.0.0.1:${port}/" pnpm exec playwright test "$@"
