# The web app shell (#86), first slice: design

Date: 30 Nov 2026. Size: a project. Status: approved (founder, 30 Nov 2026, prompt window: "Approve (Recommended)", including the agent's calls listed after the builder check). Issue: #86 (rewritten 26 Nov 2026). Decisions it follows: [0048](../../decisions/0048-frontend-foundation.md) as amended by [0049](../../decisions/0049-back-to-python-final.md) (the frontend starts from the founder's Next.js template), [0040](../../decisions/0040-fastapi-template-as-api-starting-point.md) (one-time trimmed copy of the founder's own template), 0014 and SE-07 (draft text stays visibly draft), OP-06 (the launch guard).

## Intent and why

Vestagraph has no web pages yet: `vestagraph.com` serves a placeholder and the pilot API (#93) answers JSON only. #86 starts the pilot's web app, so the public area check has a front door: a landing page with the postcode box and the three public pages every visitor can reach from the footer (How it works, Privacy notice, Accessibility). The first slice builds the foundation every later screen reuses (layout, themes, text size, the test harness, typed data) and the pages that need no live data. It is built and tested locally and in CI; it is not deployed in this slice.

## Founder's choices (30 Nov 2026, prompt windows)

- **First slice:** "Shell + 4 pages, no deploy (Recommended)". The template copy, header and footer, light and dark, text size, the landing and the three public pages, all tested in `make check` and CI. Deploying is a second, smaller pull request once the infrastructure change (private infrastructure repository, from the founder's Mac) and the public pages' final text exist; the launch guard would refuse a release with draft text anyway.
- **Images when deployed:** "Two images (Recommended)". A web image (Node, the template's) next to the existing API image (Python); Caddy sends `/api/*` to the API and everything else to the web app. Each is released and rolled back on its own. Built in the deploy pull request, not here.
- **Template import:** "Copier, scratch, then trim (Recommended)". As for the API (#93): render `house-template-nextjs` v0.3.0 (tag `v0.3.0`, commit `0d46c6e`) with Copier into a scratch folder with `backend=fastapi`, copy the result into `frontend/`, drop what the slice does not use, and record the tag and commit in the pull request. Vestagraph owns its copy afterwards; no Copier answers file is kept.
- **Landing scope:** "Core landing + area stub (Recommended)". LAND-01 to LAND-05, LAND-07 to LAND-11, LAND-13, LAND-18, LAND-19, LAND-25 and LAND-26. The postcode box opens `/area#postcode=<postcode>` (LAND-03), a stub page that shows a draft marker the launch guard lists (and the "Sample data" label when opened from "Try a sample", LAND-04), so it can never be released by mistake.
- **Copy review:** "Review on the PR (Recommended)". The pages are built with the proposed wording from the specifications and the canvas; before the founder merges, the founder reviews the words in prompt windows and the edits are applied in the same pull request. This replaces the to-do's "before the build" for these pages.
- **Hero places:** "Defer LAND-06 (Recommended)". No rule decides which records are the hero's "four nearest places" or the "+N more nearby" limit, and the count would have to come from tested Python code (rule 2). The hero shows the static sample map (LAND-07) and the "Sample area" label; the nearest-places card waits for the Nearby summary slice, where that rule is decided.
- **Text that is not a complete postcode:** "Draft line, guard-listed (Recommended)". Search shows a plain line under the box saying searching by town or place is not built yet, using a new draft marker added to `tools/launch_placeholders.json`, so it can never be released; place search (LAND-14 to 16) replaces it. Place search (LAND-14 to 16), the hero's council figures (LAND-17), Recent postcodes (LAND-22 to 24), the chat link (LAND-27, 28) and the council and energy certificate links (LAND-20, 21) come with their own features.

## Goals

1. `frontend/` holds a Next.js App Router app, from the template, server-rendered (so the launch guard reads finished HTML), with Vestagraph's design tokens.
2. Every page has the shared header and footer (five footer links: "How it works", "About the data", "Privacy notice", "Accessibility" and "Use in ChatGPT or Claude", HOWTO-31), light and dark themes (FE-31) and the text-size control, keyboard reachable, with 44 px targets.
3. `/` is the landing (the scenarios listed above), `/how-it-works`, `/privacy` and `/accessibility` are the three public pages (all 44 scenarios of `docs/specs/pilot/public-pages.feature`, HOW-01 to A11Y-09), and `/area`, `/about-the-data` and the "Use in ChatGPT or Claude" page (at the route the information architecture gives it) are draft stubs.
4. Fixture data the pages show (the "How to read a result" sample) is read from the committed fixture and generated files through TypeScript types generated from the JSON Schemas (`json-schema-to-typescript`), never hand-written; the API's types are generated from `packages/vestagraph-api/openapi.json` (`openapi-typescript`, from the template) for later slices.
5. `make check` runs the frontend's checks the same way CI does (FE-04), and the in-scope `@ui` scenarios pass in playwright-bdd with `@axe-core/playwright` finding no WCAG 2.2 A or AA violation, in both themes and at phone width.

## Non-goals

- Deployment: the web image, `images.yml`, `deploy/`, Caddy, the release and the launch guard run against the web app (the deploy pull request).
- The area result, topics, map, compare, City Explorer, the energy certificate page, the chat, About the data's content, place search, Recent postcodes.
- Calling the API from the pages (the area check is closed until the Privacy notice anyway).
- The performance budgets in CI (#175: size-limit and Lighthouse CI). They are pre-approved; the first slice may add the packages only if wiring them is trivial, otherwise #175 does it.

## Anti-goals

- Draft or placeholder text styled as finished text (SE-07), or any legal statement no record decides (rule 1).
- A figure typed into a page (rule 2): every figure on the landing comes from the fixture or generated files.
- "Safe", "verified" or "approved" anywhere (rule 4; LAND-10, HOW-10); see "Verdict words" below for the check.
- A missing value shown as zero or a clean result (rule 7).
- A page that loads anything from an outside host (fonts, scripts, the live map library: LAND-07 says the hero map is a static image).
- Inventing copy. Page words come from the specifications and the design canvas boards they cite.

## Constraints

- Node 26 and pnpm 12 (the template's pins, `.node-version` and `packageManager`); TypeScript 5.9 (0049; #86's text says 6.0, which 0049 superseded). Next.js 16.4, React 19.3, Tailwind CSS v4, ESLint 9 and Prettier, Vitest and Testing Library, Playwright with `@axe-core/playwright`, as the template pins them.
- Packages beyond the template's: `react-aria-components`, `playwright-bdd`, `json-schema-to-typescript` (all pre-approved in 0048/0049). Any other package stops for the founder.
- `tokens.css` moves from `.design/prototype/tokens.css` into `frontend/` (moved, not copied; references to the old path are updated in the same pull request) and replaces the template's.
- The `@ui` scenarios are read from `docs/specs/` in place (SP-03); the specification files are not edited to select scenarios.
- Public repository: no secrets; `.env.example` only.
- **Founder merge** (#86): it changes `.claude/settings.json` (allow rules for `pnpm` commands), `.github/workflows/ci.yml` (Node, pnpm and the browser for the `@ui` run) and adds packages.
- **The founder's copy review** (status file to-do: "the one combined copy review of the design batch's proposed wording … before the build") happens on this pull request, before merging (founder's choice above). The public pages' words are still marked "proposed" in `public-pages.feature`.

## Approaches considered (for the template import)

| Approach | Trade-off | Chosen? |
|---|---|---|
| Copier render into a scratch folder, copy in, trim | Same as #93; the template's `{% if backend %}` variants resolve correctly and the result can be checked against the release | **Yes** (founder) |
| Hand-copy files from the `v0.3.0` tag | No Copier step, but the variants are resolved by hand: easy to get subtly wrong | No |
| Copier in the repository, answers file kept for `copier update` | Template updates keep flowing, but it contradicts 0040/0049's one-time copy and needs a new decision | No |

## How it is built

**Layout.** `frontend/` at the repository root (0049), with the template's structure: `src/app/` (App Router pages and the template's `layout.tsx`, `error.tsx`, `not-found.tsx`, `global-error.tsx`, `health/live`), `src/lib/` (`csp.ts`, `telemetry.ts`, `api/` client and proxy), `src/styles/tokens.css`, `e2e/`.

**From the template, kept:** security headers and the per-request content security policy (`proxy.ts`, `csp.ts`), error pages, `/health/live`, OpenTelemetry instrumentation (off unless configured), the same-origin `/api` proxy and typed client (unused by this slice's pages, kept for the next slice), ESLint, Prettier, Vitest, Playwright and axe setup, `.node-version`, `.npmrc`. **Dropped:** `auth.ts` and its test (no sign-in in the pilot, 0063), the `Dockerfile`, `compose.yaml`, `scripts/e2e-docker.sh` and the publish workflow (they return in the deploy pull request, with the two-image layout), the template's screenshot baselines (Vestagraph's own come later), and its `CLAUDE.md`/`AGENTS.md` in `frontend/` (the project's `AGENTS.md` is the one rulebook; any rule worth keeping is folded into it).

**Pages.** `/` (landing), `/how-it-works`, `/privacy`, `/accessibility`, and the stubs `/area` and `/about-the-data`. Each stub shows one line, the launch guard's draft marker (an entry already in `tools/launch_placeholders.json`, or a new entry added there), so the stub is visible as unfinished and a release would be refused.

**Shared shell.** Header with the name and the theme and text-size controls; footer with the four links. Theme and text size are per visitor; whether a choice is remembered follows the Privacy notice's "Remembering things on your device" section (PRIV-06), which names the choices kept only on the device. The controls use React Aria Components where they are real widgets.

**Data.** `json-schema-to-typescript` writes `.d.ts` files from `packages/fixtures/schema/` into `frontend/src/lib/fixtures/types/`, committed; `make generated-check` regenerates them and fails if they differ (like `costs.json`). The landing's "How to read a result" sample reads the committed fixture and generated files (`postcode-area.json`, `area-result.json`) at build time, on the server, through those types; it quotes values, never works one out. `openapi-typescript` writes `frontend/src/lib/api/schema.d.ts` from `packages/vestagraph-api/openapi.json`, also checked by `generated-check`.

**Tests.**
- Vitest and Testing Library for components and helpers.
- playwright-bdd for the `@ui` scenarios in `docs/specs/screens/01-landing.feature` and `docs/specs/pilot/public-pages.feature`, run against `next build` and `next start`. Only the in-scope scenarios run: a list of scenario IDs in `frontend/e2e/` selects them by title (playwright-bdd puts the scenario name, which starts with its ID, in the test title), so the specification files stay as they are and later slices extend the list. Every page is checked with axe (WCAG 2.2 A and AA) in light and dark and at 390 px and 1440 px.
- The verdict-words check (LAND-10, HOW-10), as described under "The agent's calls" below.

**`make check`.** Each existing step gains its frontend part, in the same order (0048 as amended): `restore` adds `pnpm install --frozen-lockfile`; `build` adds `tsc --noEmit` and `next build`; `format-check` adds Prettier; `generated-check` adds the two type generators; `lint` adds ESLint; `test` adds Vitest and the in-scope `@ui` scenarios (Playwright's Chromium, installed by `restore`). CI already runs `make check`; `ci.yml` gains the Node and pnpm setup and the browser install. `AGENTS.md`'s Commands table and `docs/references/third-party.md` are updated in the same pull request.

## Left to the builder

- File and component names, the exact Make recipe lines, and how the scenario-ID list is wired into the playwright-bdd configuration.
- Whether the theme and text-size controls are one component or two, within the boards' design.
- Where the hero's static map image comes from (an existing image in the repository's design assets, recorded in `docs/assets/README.md`, or one rendered from the sample data); it must be a static file with a text alternative and load nothing from outside.
- Whether size-limit is wired now or left to #175 (see Non-goals).

## The agent's calls after the builder check (30 Nov 2026; the founder can overrule any)

- **Source wall (LAND-08):** each "Data from" card's source name and "what it covers" words come from the information architecture (`.design/prototype/INFORMATION_ARCHITECTURE.md`, landing section 3, "Data from") and the canvas board. They are words, not figures, so they live in the page and are part of the copy review; no new data file.
- **Canvas:** the landing's sections are built as the canvas boards draw them, with the words on the boards (read from the canvas at its current version). Sections the boards draw but this slice defers (the photo band, which waits for #174; the hero's nearest-places card) are left out, not drawn empty.
- **"The first control" (LAND-11):** the search box is the first control in the page's main content. A "Skip to main content" link and the header come before it in keyboard order on every page.
- **Verdict words (LAND-10, HOW-10):** the check looks for the words those scenarios name ("safe", "verified", "approved", and a score, rating or ranking) and allows them only in HOW-05's sentences that say Vestagraph never does this. It does not use the whole `forbidden-words.json` list, which is the AI-03 evaluation's list and includes everyday words.
- **A complete postcode:** corrected while planning (30 Nov 2026): `vestagraph_area` has no format rule (it only matches typed text against the data's postcodes), so there is nothing to share yet. The page's rule comes from the official UK postcode format, recorded as a register line with its source, with worked cases in `packages/fixtures/test-cases/postcode-format.json` that a later Python check can read too.

## What the founder does

- The copy review of the pages' proposed wording, in prompt windows, on the pull request before merging.
- Merge the pull request (founder merge).
- Later, for the deploy pull request: the infrastructure change from the Mac session, and the public pages' final text so the launch guard passes.
