import { defineConfig, devices } from "@playwright/test";
import { defineBddProject } from "playwright-bdd";
import { grepFor, IMPLEMENTED } from "./e2e/in-scope";

const CI = Boolean(process.env.CI);
const PORT = Number(process.env.E2E_PORT ?? 3100);
// Set by scripts/e2e-docker.sh (`make frontend-e2e` with E2E_DOCKER=1, the agent sandbox; #476): Chromium runs in
// Microsoft's Playwright image and the tests connect to it. "<loopback>" lets that browser reach the test server on
// this machine's 127.0.0.1 (https://playwright.dev/docs/api/class-browsertype#browser-type-connect). CI never sets it.
const BROWSER_SERVER = process.env.PLAYWRIGHT_BROWSER_SERVER;

// The `@ui` scenarios of docs/specs, run with playwright-bdd against the production build (`next build`, then
// the standalone server). The specification files are read in place and never edited. `make frontend-e2e` runs `bddgen` first,
// which writes the test files into .features-gen/ (git-ignored). Only the scenarios in e2e/in-scope.ts that
// have steps (IMPLEMENTED) run; the rest wait for the task that builds their steps. There are no screenshot
// comparisons: pixels differ by machine.
const FEATURES = [
    "../docs/specs/screens/01-landing.feature",
    "../docs/specs/pilot/public-pages.feature",
    // Check an area (#153).
    "../docs/specs/screens/14-check-an-area.feature",
    "../docs/specs/pilot/area-glance.feature",
    "../docs/specs/pilot/area-topics.feature",
    "../docs/specs/pilot/area-share.feature",
    "../docs/specs/pilot/area-display.feature",
    // About the data (D3).
    "../docs/specs/pilot/about-the-data.feature",
    // Report a problem (C2).
    "../docs/specs/pilot/report-a-problem.feature",
    // Check an energy certificate (#595).
    "../docs/specs/pilot/energy-certificate.feature",
    // The chat page (#600).
    "../docs/specs/pilot/chat.feature",
    // Use in ChatGPT or Claude (#603).
    "../docs/specs/pilot/use-in-chatgpt-or-claude.feature",
];

// Light and dark, at a phone's and a desktop's width.
const VARIANTS = [
    { theme: "light", width: 390 },
    { theme: "dark", width: 390 },
    { theme: "light", width: 1440 },
    { theme: "dark", width: 1440 },
] as const;

export default defineConfig({
    forbidOnly: CI,
    retries: CI ? 1 : 0,
    reporter: CI ? [["github"], ["list"]] : "list",
    use: {
        baseURL: `http://127.0.0.1:${PORT}`,
        trace: "retain-on-failure",
        connectOptions: BROWSER_SERVER
            ? { wsEndpoint: BROWSER_SERVER, exposeNetwork: "<loopback>" }
            : undefined,
    },
    projects: [
        ...VARIANTS.map(({ theme, width }) => ({
            ...defineBddProject({
                name: `${theme}-${width}`,
                features: FEATURES,
                featuresRoot: "../docs/specs",
                steps: ["e2e/steps/*.ts", "e2e/support/fixtures.ts"],
                outputDir: `.features-gen/${theme}-${width}`,
                tags: "@ui and not @withdrawn",
                // Scenarios without steps yet are generated but never run (the grep); one that is IMPLEMENTED but lacks a step fails.
                missingSteps: "fail-on-run",
            }),
            grep: grepFor(IMPLEMENTED),
            use: {
                ...devices["Desktop Chrome"],
                viewport: { width, height: 900 },
                colorScheme: theme,
                theme,
                width,
            },
        })),
        // The page checks (pages.spec.ts), once per page in each of the four variants.
        ...VARIANTS.map(({ theme, width }) => ({
            name: `pages-${theme}-${width}`,
            testDir: "./e2e",
            testMatch: ["pages.spec.ts"],
            use: {
                ...devices["Desktop Chrome"],
                viewport: { width, height: 900 },
                colorScheme: theme,
                theme,
                width,
            },
        })),
        // The board-parity specs (e2e/parity/*.spec.ts, one per area): computed styles against the boards' values, once per
        // variant, plus the landing's drawn width, 1280 px, in light.
        ...[...VARIANTS, { theme: "light", width: 1280 } as const].map(({ theme, width }) => ({
            name: `parity-${theme}-${width}`,
            testDir: "./e2e/parity",
            testMatch: ["*.spec.ts"],
            use: {
                ...devices["Desktop Chrome"],
                viewport: { width, height: 900 },
                colorScheme: theme,
                reducedMotion: "reduce" as const,
            },
        })),
        // Plain Playwright tests (not scenarios): the security headers and CSP, and the theme and text-size controls.
        {
            name: "plain",
            testDir: "./e2e",
            testMatch: ["headers.spec.ts", "theme.spec.ts", "focus-and-reflow.spec.ts"],
            use: { ...devices["Desktop Chrome"] },
        },
    ],
    webServer: {
        // `next build`, then the standalone server as the container serves it (`next start` does not work with
        // `output: "standalone"`); it serves .next/static and public/ (the photos) only once they are copied in.
        command:
            "pnpm exec next build && cp -R .next/static .next/standalone/.next/ && cp -R public .next/standalone/ && node .next/standalone/server.js",
        url: `http://127.0.0.1:${PORT}`,
        env: {
            PORT: String(PORT),
            HOSTNAME: "127.0.0.1",
            NEXT_TELEMETRY_DISABLED: "1",
            // The energy certificate lookup's stand-in register for the browser tests (src/lib/energy/lookup.ts): never set in a real environment.
            VESTAGRAPH_ENERGY_TEST_REGISTER: "on",
        },
        reuseExistingServer: !CI,
        timeout: 300_000,
    },
});
