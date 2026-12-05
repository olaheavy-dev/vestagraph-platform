#!/usr/bin/env bash
# The end-to-end tests with Chromium from Microsoft's Playwright image (`make frontend-e2e` with E2E_DOCKER=1; #476).
# The agent sandbox sets E2E_DOCKER=1: its proxy refuses the host Playwright's own browser download redirects to
# (storage.googleapis.com), but allows mcr.microsoft.com. CI does not set it and keeps the downloaded browser.
#
# Only the browser runs in the container, as `playwright run-server`; the tests and the standalone Next.js server
# still run here. playwright.config.ts connects to it when PLAYWRIGHT_BROWSER_SERVER is set, and exposes this
# machine's loopback addresses to the browser, so it reaches the test server on 127.0.0.1.
# Docs: https://playwright.dev/docs/docker (Remote connection) and
# https://playwright.dev/docs/api/class-testoptions#test-options-connect-options
# Arguments go to `playwright test`.
set -euo pipefail
cd "$(dirname "$0")/.."

command -v docker >/dev/null || { echo "E2E_DOCKER=1 needs Docker, and docker is missing." >&2; exit 1; }
docker info >/dev/null 2>&1 || { echo "E2E_DOCKER=1 needs Docker, and the Docker daemon is not answering." >&2; exit 1; }

# The server's version must match the installed @playwright/test, so the image tag follows it.
version=$(pnpm exec playwright --version | awk '{print $2}')
image="mcr.microsoft.com/playwright:v${version}-noble"

container=$(docker run --detach --rm --init --ipc=host --user pwuser --workdir /home/pwuser \
    --publish 127.0.0.1::3000 "$image" \
    npx --yes "playwright@${version}" run-server --port 3000 --host 0.0.0.0)
# Stops the container whether the tests pass, fail or are interrupted.
trap 'docker stop --time 1 "$container" >/dev/null 2>&1 || true' EXIT

port=$(docker port "$container" 3000/tcp | head -n 1 | sed 's/.*://')
ready=""
for _ in $(seq 180); do
    if curl -fs -o /dev/null "http://127.0.0.1:${port}/"; then
        ready=1
        break
    fi
    docker container inspect "$container" >/dev/null 2>&1 || break
    sleep 1
done
if [ -z "$ready" ]; then
    echo "The Playwright browser server in ${image} did not start within 180 seconds." >&2
    docker logs "$container" 2>&1 | tail -20 >&2 || true
    exit 1
fi

pnpm exec bddgen
PLAYWRIGHT_BROWSER_SERVER="ws://127.0.0.1:${port}/" pnpm exec playwright test "$@"
