# The web app shell (#86), first slice: implementation plan

> **Build note, 30 Nov 2026 (added at the handover).** The plan below is kept as written. The build departed from it in these recorded ways: (1) a **Display button and panel** replaces the header-level theme and text-size controls (the spec's DISP-01 defines it, and two always-visible groups would wrap the header at 320 px); (2) **theme and text size are stored nowhere**, so Review Focus 3's "remembered choice" half is dropped (PRIV-06, FE-23, DISP-05); (3) **fonts** are served from the repository with `next/font/local`, committed with their licence texts (no outside font host at run time); (4) **LAND-06, LAND-07 and LAND-11** are deferred, because the hero's places and map need text and a recorded map image that do not exist yet; (5) the **complete-postcode rule** reuses the schema's pattern after upper-casing and removing spaces (register line FE-90); (6) **sharp is dropped** (images unoptimised) and extra licences were allowed by name (register line BE-47); (7) also: next 16.4.6 instead of 16.4.3 (16.4.3 has a known security advisory that stops `next build`), a local-Chromium option for sandboxes (CI never sets it), `make stop-test-servers` (WW-27), and words that exist only on the design boards left out for the founder's copy review.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a server-rendered Next.js app in `frontend/`, from the founder's template v0.3.0, with the shared shell, the core landing, the three public pages and three draft stubs, all checked by `make check` and CI.

**Architecture:** Copier renders `house-template-nextjs` v0.3.0 (`backend=fastapi`) into a scratch folder; the result is copied into `frontend/` and trimmed. Pages are React Server Components; the only client components are the search form, the theme control and the text-size control. The `@ui` scenarios in `docs/specs/` run in playwright-bdd against `next build` + `next start`, selected by an in-scope list of scenario IDs.

**Tech Stack:** Node 26, pnpm 12, Next.js 16.4 (App Router), React 19.3, TypeScript 5.9, Tailwind CSS v4 on `tokens.css`, React Aria Components, Vitest + Testing Library, Playwright + `playwright-bdd` + `@axe-core/playwright`, `json-schema-to-typescript`, `openapi-typescript`.

**Spec:** `docs/superpowers/specs/2026-11-30-web-app-shell-design.md` (approved 30 Nov 2026). Scenarios: `docs/specs/screens/01-landing.feature`, `docs/specs/pilot/public-pages.feature`. Words: those files and the design canvas boards they cite (canvas page "Pilot · public area check"; read the current version with the Artifact tool, https://claude.ai/artifact/MpvQNDVYCePp4iWM3j3Jx4).

## Global Constraints

- Template: `house-template-nextjs` tag `v0.3.0`, commit `0d46c6ee72fb68c2adf01282e2259c1b146e32eb`; record both in the pull request. No Copier answers file is committed.
- Package pins are the template's (`package.json` at v0.3.0). Added packages, and only these: `react-aria-components`, `playwright-bdd`, `json-schema-to-typescript`. Any other package: stop and ask the founder.
- In-scope scenarios: LAND-01 to LAND-05, LAND-07 to LAND-11, LAND-13, LAND-18, LAND-19, LAND-25, LAND-26; HOW-01 to HOW-14; PRIV-01 to PRIV-21; A11Y-01 to A11Y-09. Nothing else runs.
- Routes: `/`, `/how-it-works`, `/privacy`, `/accessibility`, `/about-the-data`, `/area`, `/use-in-chatgpt-or-claude` (the how-to route; the specification leaves it to the build, so this plan fixes it).
- Footer, on every page, in this order: "How it works", "About the data", "Use in ChatGPT or Claude", "Privacy notice", "Accessibility" (HOWTO-31; "Explore council areas" waits for City Explorer).
- SE-07 placeholders are quoted exactly and never rewritten: "To be written before launch (SE-02)", "Contact details to be added before launch", "To be completed after testing, before launch". They are styled as placeholders, never as finished text.
- No figure is typed into a page (rule 2). No "safe", "verified" or "approved" (rule 4). No request to any outside host from any page.
- A postcode never appears in a query string, a path or a server request: the search hands over in the URL fragment, `/area#postcode=<postcode as typed, trimmed>`.
- Page words come from the specifications and the canvas boards only. Words the specification marks "proposed" are built as written; the founder's copy review on the pull request may change them.
- Commits: `feat:`, `test:`, `docs:`, `chore:`; no agent attribution lines. Branch: `feat/web-app-shell`.

## Review Focus

1. **A postcode typed with odd spacing or case** (" nb1  4xy ") goes to `/area#postcode=NB1 4XY`-style normalised text only if the format rule accepts it; otherwise the draft line shows and nothing navigates. Test in Task 6.
2. **The postcode leaks into a request** (a plain GET form fallback, a prefetch, a server action). Expected: no request carries it. Test in Task 6 (Playwright request log during a search).
3. **First load in dark mode flashes light**, or a stored theme or text size is ignored. Expected: the server-rendered page uses the system preference with no flash; a remembered choice applies before paint. Test in Task 3.
4. **Text at the largest text-size setting or 320 px wide** overflows sideways (WCAG 1.4.10 reflow). Expected: no horizontal scroll on any page. Test in Task 4 (harness check on every in-scope page).
5. **A placeholder copied from a specification drifts by a character** (curly vs straight apostrophe, missing parenthesis), so the launch guard no longer recognises it. Expected: page placeholders are imported from one constants module built from `tools/launch_placeholders.json`. Test in Task 5.

---

### Task 1: Import the template and wire `make check` and CI

**Files:**
- Create: `frontend/` (from the Copier render, trimmed as below), `.node-version`
- Modify: `Makefile`, `.github/workflows/ci.yml`, `.claude/settings.json`, `.gitignore`, `AGENTS.md` (Commands table, "When building" check list), `docs/references/third-party.md`, `docs/assets/README.md` if any asset arrives
- Test: the template's own Vitest tests (`frontend/src/**/*.test.ts(x)`)

**Interfaces:**
- Produces: `frontend/` with `pnpm` scripts `typecheck`, `lint`, `format:check`, `test`, `build`, `e2e`; Make targets that later tasks extend: `frontend-generate` (empty for now), `frontend-e2e`.

- [ ] **Step 1: Render.** In the scratch directory: write a minimal `.copier-answers.base.yml` (project name "Vestagraph", slug `vestagraph`, stacks `[nextjs, fastapi]`, `container_images: false`), then `uvx copier==9.19.1 copy --trust --vcs-ref v0.3.0 -a .copier-answers.nextjs.yml gh:olaheavy-dev/house-template-nextjs <scratch>` with `backend=fastapi`. Check the rendered `package.json` matches the tag's.
- [ ] **Step 2: Trim and copy.** Copy `frontend/` and `.node-version` into the repository. Drop: `src/lib/auth.ts`, `src/lib/auth.test.ts`, `Dockerfile`, `.dockerignore`, `compose.yaml`, `scripts/e2e-docker.sh`, `e2e/screenshots/`, `frontend/CLAUDE.md`, `frontend/AGENTS.md`, the publish workflow, `mk/nextjs.mk` (its recipes move into the root `Makefile`). Search the copied files for anything naming another source (AGENTS.md "Private reference sources").
- [ ] **Step 3: Run the template's checks.** `cd frontend && pnpm install --frozen-lockfile && pnpm typecheck && pnpm lint && pnpm format:check && pnpm test`. Expected: all pass (fix only what the trim broke).
- [ ] **Step 4: Wire `make check`.** Each existing target gains its frontend part, order unchanged: `restore` adds `pnpm --dir frontend install --frozen-lockfile` and `pnpm --dir frontend exec playwright install chromium`; `build` adds typecheck and `next build`; `format-check` adds Prettier; `lint` adds ESLint; `test` adds Vitest and `frontend-e2e`. `make clean` removes `frontend/.next`.
- [ ] **Step 5: CI.** `ci.yml` installs Node from `.node-version` and pnpm from `packageManager` (pinned actions, as the file's existing steps are), then runs `make check` as now. Permissions unchanged.
- [ ] **Step 6: Agent permissions.** `.claude/settings.json` allows `pnpm --dir frontend` read, build and test commands and `make` targets; installing new packages stays "ask".
- [ ] **Step 7: Records.** `docs/references/third-party.md`: Next.js 16, React 19, pnpm 12, Tailwind 4, React Aria Components, Vitest, Playwright, playwright-bdd, axe, json-schema-to-typescript, openapi-typescript, each with its official docs link for the pinned major. `AGENTS.md`: Commands table and the "When building" list name the frontend steps. Correct #86's "TypeScript 6.0" to 5.9 (0049) in the issue text.
- [ ] **Step 8: Verify and commit.** `make check` passes. Commit `chore: the web app from house-template-nextjs v0.3.0 (#86)`.

### Task 2: Generated types

**Files:**
- Create: `frontend/scripts/generate-types.mjs`, `frontend/src/lib/fixtures/types/*.d.ts` (generated), `frontend/src/lib/api/schema.d.ts` (generated)
- Modify: `Makefile` (`generate` and `generated-check` include the frontend's generated paths)

**Interfaces:**
- Produces: `import type { PostcodeArea } from "@/lib/fixtures/types/postcode-area"` (one file per schema, type named from the schema `title`), and `paths`/`components` from `@/lib/api/schema`.

- [ ] **Step 1:** `make generate` runs `json2ts` over `packages/fixtures/schema/*.schema.json` (following `$ref`) into `frontend/src/lib/fixtures/types/`, and `openapi-typescript packages/vestagraph-api/openapi.json -o frontend/src/lib/api/schema.d.ts`; output is Prettier-formatted so it is stable.
- [ ] **Step 2:** `generated-check` lists both output paths. Verify: hand-edit one generated `.d.ts`, `make generated-check` fails with the existing message; revert; it passes.
- [ ] **Step 3:** Commit `feat: fixture and API types generated from the schemas (#86)`.

### Task 3: Tokens and the shared shell

**Files:**
- Move: `.design/prototype/tokens.css` → `frontend/src/styles/tokens.css` (replacing the template's; update every reference to the old path)
- Create: `frontend/src/app/(site)/layout.tsx`, `frontend/src/components/shell/SiteHeader.tsx`, `SiteFooter.tsx`, `SkipLink.tsx`, `ThemeControl.tsx` (client), `TextSizeControl.tsx` (client), `frontend/src/lib/preferences.ts`
- Test: `frontend/src/components/shell/*.test.tsx`, `frontend/src/lib/preferences.test.ts`

**Interfaces:**
- Produces: `SiteShell` layout used by every page; `FOOTER_LINKS: readonly { href: string; label: string }[]` (the five, in the Global Constraints order); `readPreferences(): Preferences`, `type Preferences = { theme: "system" | "light" | "dark"; textSize: "default" | "large" | "largest" }`.

- [ ] **Step 1: Failing tests.** `SiteFooter` renders the five links, labels and hrefs exactly as Global Constraints; `SkipLink` is the first focusable element and targets `#main`; `ThemeControl` and `TextSizeControl` are keyboard operable (React Aria `ToggleButtonGroup` or `RadioGroup`) with accessible names; `readPreferences()` returns the defaults when storage throws.
- [ ] **Step 2: Implement.** Theme from `prefers-color-scheme` by default; a chosen theme or text size is remembered on the device only as the Privacy notice's "Remembering things on your device" section (PRIV-06) describes; if PRIV-06 does not list theme or text size, they are not stored (per visit only). A small inline script in the root layout applies a remembered choice before paint (it must pass the template's content security policy nonce).
- [ ] **Step 3: Review Focus 3 test.** Playwright: with `colorScheme: "dark"` the first paint of `/` has the dark background (no light flash); with a remembered "light" choice it is light.
- [ ] **Step 4:** `make check` passes. Commit `feat: the shared shell, tokens, theme and text size (#86)`.

### Task 4: The `@ui` harness

**Files:**
- Create: `frontend/playwright.config.ts` (replace the template's), `frontend/e2e/in-scope.ts`, `frontend/e2e/steps/common.steps.ts`, `frontend/e2e/support/a11y.ts`
- Modify: `Makefile` (`frontend-e2e`)

**Interfaces:**
- Produces: `IN_SCOPE: readonly string[]` (the scenario IDs of Global Constraints); `checkPage(page: Page, opts: { theme: "light" | "dark"; width: 390 | 1440 }): Promise<void>` (axe WCAG 2.2 A and AA tags, zero violations; no horizontal scroll at 320 px and at the largest text size, Review Focus 4).

- [ ] **Step 1:** playwright-bdd reads `../docs/specs/screens/01-landing.feature` and `../docs/specs/pilot/public-pages.feature` in place, tags `@ui and not @withdrawn`; the run's `grep` is built from `IN_SCOPE` (each scenario title starts with its ID). Projects: light and dark × 390 and 1440. `webServer` runs `next start` on a free port after `next build`.
- [ ] **Step 2:** A test in `frontend/e2e/in-scope.test.ts` (Vitest) checks every `IN_SCOPE` ID exists as a scenario title in those two files and none is `@withdrawn`, so a renamed scenario cannot silently drop out.
- [ ] **Step 3:** Implement LAND-25 first (footer links) end to end, to prove the harness. `make frontend-e2e` runs it in four projects; pass.
- [ ] **Step 4:** Commit `test: playwright-bdd harness for the in-scope @ui scenarios (#86)`.

### Task 5: Draft stubs and the placeholder constants

**Files:**
- Create: `frontend/src/lib/placeholders.ts`, `frontend/src/app/(site)/area/page.tsx`, `about-the-data/page.tsx`, `use-in-chatgpt-or-claude/page.tsx`, `frontend/src/components/Placeholder.tsx`
- Modify: `tools/launch_placeholders.json` (new entries), `tools/tests/test_tools_launch_placeholders.py` if it pins the count

**Interfaces:**
- Produces: `PLACEHOLDERS` (typed record whose values are read from `tools/launch_placeholders.json` at build time), `<Placeholder text={...} />` (visibly a placeholder: the canvas's placeholder style, never finished-text style).

- [ ] **Step 1:** Add to `tools/launch_placeholders.json`: `"Page not built yet: to be built before launch (#86)."` (stubs) and `"Searching by town or place is not built yet (#86)."` (Task 6). Run `make check` (the launch-guard tests read the file).
- [ ] **Step 2: Failing tests.** Vitest: each stub page renders `PLACEHOLDERS` text through `<Placeholder>`; `/area` with `#postcode=` shows the postcode back only as typed text (escaped), and with `#sample` shows the label "Sample data" (LAND-04). Review Focus 5: a test that every string in `launch_placeholders.json` used by a page is imported, not retyped (grep the `src/` tree for each literal outside `placeholders.ts`: none).
- [ ] **Step 3:** Implement; the `/area` page reads the fragment in a client component (the server never sees it).
- [ ] **Step 4:** Commit `feat: draft stubs for /area, About the data and the how-to page (#86)`.

### Task 6: The postcode rule and the search box

**Files:**
- Create: `packages/fixtures/test-cases/postcode-format.json` (cases with `input`, `complete`, `normalised`), its schema `packages/fixtures/schema/postcode-format-cases.schema.json`, `frontend/src/lib/postcode.ts`, `frontend/src/components/landing/SearchBox.tsx` (client)
- Modify: `docs/decisions/README.md` (new register line), `frontend/e2e/steps/landing.steps.ts`
- Test: `frontend/src/lib/postcode.test.ts`, `SearchBox.test.tsx`

**Interfaces:**
- Produces: `isCompletePostcode(text: string): boolean`, `normalisePostcode(text: string): string` (upper case, one space before the last three characters).

- [ ] **Step 1: Source first.** Find the official UK postcode format (ONS Postcode Directory user guide or Royal Mail's published format) and record it as a new register line (next free FE number, "Default", with the source URL and date read); the rule only decides when the box hands over to Check an area. If no official page states it, stop and ask the founder.
- [ ] **Step 2: Failing tests** from `postcode-format.json` (worked from the source, not from the code): at least "NB1 4XY" complete; " nb1  4xy " complete, normalised "NB1 4XY"; "NB1" not complete; "Sheffield" not complete; "" not complete; one case per outward-code shape the source lists. The validator checks the file against its schema (`make validate`).
- [ ] **Step 3: Implement** `postcode.ts` and `SearchBox`: label "Postcode", placeholder and button wording from FE-37 and the boards; on a complete postcode, `location.assign("/area#postcode=" + encodeURIComponent(normalised))`; otherwise the guard-listed draft line under the box, announced politely (`aria-live`), and no navigation. The form has no `action` and no `method` that could send the text.
- [ ] **Step 4: Scenarios.** LAND-01, LAND-02, LAND-03, LAND-04, LAND-11 step definitions; Review Focus 1 and 2: a Playwright test types " nb1  4xy " and asserts the final URL fragment and that no request made after typing contains "4XY" or "4xy" in its URL or body.
- [ ] **Step 5:** `make check` passes. Commit `feat: the landing search box hands a complete postcode to /area in the fragment (#86)`.

### Task 7: The rest of the core landing

**Files:**
- Create: `frontend/src/app/(site)/page.tsx` sections under `frontend/src/components/landing/` (`Hero`, `SourceWall`, `HowItWorks`, `HowToReadAResult`, `UseInChatGptOrClaude`, `ComingNext`, `Questions`), `frontend/public/landing/hero-map.*` (static), `frontend/e2e/steps/landing.steps.ts`
- Modify: `docs/assets/README.md` (record the hero map image)

**Interfaces:**
- Consumes: `PostcodeArea` and the generated area-result type (Task 2), `FOOTER_LINKS` (Task 3).

- [ ] **Step 1:** Read the landing boards on the canvas; list each section's words; anything not on a board or in the feature file is not written.
- [ ] **Step 2: Failing scenarios** LAND-05, LAND-07, LAND-08, LAND-09, LAND-10, LAND-13, LAND-18, LAND-19, LAND-26. LAND-07: the hero map is an `<img>` with a text alternative and no map library chunk is loaded (assert no request matching `maplibre`). LAND-08: one card per source in the information architecture's "Data from" list, each linking `/about-the-data`, no logo. LAND-10: the verdict-words step (shared with HOW-10, below).
- [ ] **Step 3: Implement.** "How to read a result" quotes values from the generated files through the Task 2 types (no figure typed). The hero map image: use an existing design asset if one is recorded in `docs/assets/README.md`; otherwise render one from the sample data and record it there. The hero's nearest-places card is not built (LAND-06 deferred).
- [ ] **Step 4: The verdict-words step** (`frontend/e2e/support/verdict-words.ts`): fails on "safe", "verified", "approved", "score", "rating", "ranking" (whole words, any case) in the page's visible text, except inside an element marked `data-never-statement` (only HOW-05's sentences carry it).
- [ ] **Step 5:** `make check` passes. Commit `feat: the core landing page (#86)`.

### Task 8: How it works

**Files:** `frontend/src/app/(site)/how-it-works/page.tsx`, `frontend/e2e/steps/public-pages.steps.ts`

- [ ] **Step 1:** Failing scenarios HOW-01 to HOW-14 (seven sections in the design's order, links to `/about-the-data`, `/use-in-chatgpt-or-claude`, the landing; at most one illustration, with a text alternative; HOW-05 sentences carry `data-never-statement`).
- [ ] **Step 2:** Implement with the specification's and boards' words; `make check` passes. Commit `feat: the How it works page (#86)`.

### Task 9: Privacy notice

**Files:** `frontend/src/app/(site)/privacy/page.tsx`, the steps file

- [ ] **Step 1:** Failing scenarios PRIV-01 to PRIV-21. Sections in the PRIV-02 order (Hosting and security after The chat); every legal part reads exactly the SE-02 placeholder through `<Placeholder>`; the controller's name only as decision 0065 allows; `privacy@vestagraph.co.uk` as PRIV-04 and PRIV-14 quote it.
- [ ] **Step 2:** Implement; `make check` passes. Commit `feat: the Privacy notice page, with its decided facts and placeholders (#86)`.

### Task 10: Accessibility statement

**Files:** `frontend/src/app/(site)/accessibility/page.tsx`, the steps file

- [ ] **Step 1:** Failing scenarios A11Y-01 to A11Y-09 (WCAG 2.2 AA as the target, "has not been tested yet", the two SE-07 placeholders, no conformance claim, no enforcement route).
- [ ] **Step 2:** Implement; `make check` passes. Commit `feat: the Accessibility statement page (#86)`.

### Task 11: Handover

**Files:** `docs/planning/status.md`, `docs/architecture/README.md` (the frontend part), `.design/prototype/` references to the moved tokens

- [ ] **Step 1:** Map every in-scope scenario ID and Review Focus line to its test (list in the pull request). Any ID without a passing test is a gap to fix before review.
- [ ] **Step 2:** Status file: #86 first slice built, waiting for the founder's copy review and merge; next: the deploy pull request (two images) and the slices deferred in the design. Architecture README: the frontend's place in the data flow.
- [ ] **Step 3:** `make check` passes. Commit `docs: status and architecture for the web app shell (#86)`.

After Task 11: the whole-branch Opus review (Code Review Rules, `code-security-reviewer`, `visual-reviewer` at 390, 768, 1024 and 1440 px), then the pull request (founder merge), `@codex review`, and the founder's copy review in prompt windows before merging.
