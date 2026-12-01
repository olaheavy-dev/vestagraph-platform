# Board parity (#86, second PR) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** bring the web app shell (#438) up to the design canvas boards: surfaces, shell, landing, inner pages and the Display panel. The hero places come from a tested `vestagraph_area` rule.

**Architecture:**
- The data contract comes first: `nearbyPlaces` is added to `area-result.json` from a new `vestagraph_area.hero_places`.
- Assets are recorded, then exported as text-free inline SVG with a themed palette.
- A shared foundation adds surface and type utilities to `globals.css` that read the existing tokens, plus a few layout components.
- Page tasks then run in parallel worktrees, each owning disjoint files.
- Parity is proved by per-task computed-style specs in `make check` and a board-versus-build screenshot and inventory script.

**Tech Stack:** Python 3.14 (`vestagraph_area`, generator, pytest), JSON Schema 2020-12, Next.js 16.4, React 19.3, Tailwind 4 on `tokens.css`, React Aria Components, Vitest, Playwright with playwright-bdd and axe.

**Spec:** `docs/superpowers/specs/2026-12-01-board-parity-design.md`. Inputs: `.superpowers/sdd/2026-11-30-web-app-shell/board-review.md` (the IDs below), and the boards saved outside the repository (`BOARDS_DIR`).

## Global Constraints

- **Branch and dependencies.** Branch `feat/board-parity`, from `main` after #438 merges. Commits `feat:`, `fix:`, `test:`, `docs:`, `chore:`, with `(#86)` (T1 and T4 add `(#441)`). No agent attribution.
- **Word gate.** No task changes words before its founder window is answered (T0). Words come only from the window outcomes, the specifications and the register. Never copy:
  - "Frankfurt" (0067: London);
  - the old Maps text (FE-75 as amended 29 Nov 2026);
  - "Design frame: …";
  - the AI-photo footer line (FE-94);
  - "Map data © OpenStreetMap contributors" while no OSM-derived data shows.
- **Look values** are the board's computed values in board-review.md, rows A. Where a value would break WCAG 2.2 AA or the 44 px target rule (A11Y-08, HOW-13), the rule wins: nav links at least 44 px tall, and the R25 border on the selected segment.
- **Rule 2.** No figure typed into a page or copied from a board. Hero distances, "+N", the ring label and the Display preview come from `frontend/src/lib/generated/*.json` through the generated types. Test expectations in Python are worked by hand, independently.
- **Rule 5 and FE-92.** Every asset has its `docs/assets/README.md` entry in the same commit or earlier. Only T2 edits that file.
- **0014.** No request to any outside host from any page. Nothing new stored on the device (DISP-05 stays). Board files are never committed.
- **SE-07.** Placeholder strings are imported from `PLACEHOLDERS`, unchanged. Only the box changes.
- **No new package** (React Aria `Modal`, `ModalOverlay`, `TooltipTrigger` and `Disclosure` are already in). Any other package: stop and ask.
- **Parallel work (WW-29).**
  - Each wave's tasks start from the previous wave's merged head, in their own worktree (`git worktree add ../vg-tN feat/board-parity-tN`). They are merged into `feat/board-parity` in task-number order, with `make check` after each merge.
  - A task touches only the files its "Owns" list names. A change needed elsewhere goes in its report for the controller.
  - Register lines are written by T0, T1 or T10 only.
  - Review: T1, T3, T4 and T8 are reviewed one by one; T2, T5, T6 and T7 in one batch after Wave 3.
  - Every builder stops what it starts (`make stop-test-servers`, WW-27).
- **Run `make check` before every merge and push.**

## File ownership by wave

| Wave | Task | Owns (only this task edits these in its wave) |
|---|---|---|
| 0 | T0 | `docs/decisions/README.md` (outcome lines), `.design/prototype/INFORMATION_ARCHITECTURE.md` and feature-file comments where approved words are quoted, this plan's decision appendix |
| 1 | T1 | `packages/vestagraph-area/**`, `packages/fixtures/{schema/generated-area-result.schema.json,test-cases/hero-places.json,test-cases/README.md,generated/area-result.json}`, `packages/vestagraph-api/{openapi.json,src/vestagraph_api/contract_schemas.json,tests/*}`, `packages/vestagraph-generator/tests/*`, `frontend/src/lib/generated/area-result.json`, `frontend/src/lib/fixtures/types/generated-area-result.d.ts`, `docs/decisions/README.md` (FE-95 amendment) |
| 1 | T2 | `docs/assets/README.md`, `frontend/src/components/art/**`, `frontend/src/styles/art-palette.css`, `frontend/public/images/**`, `frontend/public/brand/**`, `frontend/scripts/resize-images.mjs`, one `@import` line in `frontend/src/app/globals.css` |
| 2 | T3 | `frontend/src/styles/tokens.css`, `frontend/src/app/globals.css`, `globals.test.ts`, `frontend/src/components/shell/{SiteShell,SiteHeader,HeaderVariant,PhoneMenu,SiteFooter,footer-links}.tsx/.ts` and tests, `frontend/src/components/layout/**`, `frontend/e2e/pages.spec.ts`, the split of `frontend/e2e/steps/landing.steps.ts` and `frontend/src/components/landing/Sections.test.tsx`, `frontend/e2e/parity/shell.spec.ts`, stub routes `(site)/chat`, `(site)/energy-certificate` (if W3-2 = a) |
| 3 | T4 | `landing/{Hero,SearchBox,HeroMap,HeroCard,HeroLinks}.tsx` and tests, `frontend/src/lib/hero-places.ts` and test, `frontend/e2e/steps/landing-hero.steps.ts`, **`frontend/e2e/in-scope.ts`**, `frontend/e2e/parity/hero.spec.ts` |
| 3 | T5 | `(site)/page.tsx`, `landing/{SourceWall,HowItWorks,PhotoBand,Questions}.tsx` and tests, `frontend/e2e/steps/landing-sections.steps.ts`, `frontend/e2e/parity/landing-sections.spec.ts` |
| 3 | T6 | `landing/{HowToReadAResult,UseInChatGptOrClaude,ComingNext}.tsx` and tests, `frontend/src/lib/sample-school.ts` and test, `frontend/e2e/steps/landing-showcase.steps.ts`, `frontend/e2e/parity/landing-showcase.spec.ts` |
| 3 | T7 | `(site)/{how-it-works,privacy,accessibility,about-the-data,area,use-in-chatgpt-or-claude}/page.tsx` and tests, `app/not-found.tsx`, `components/Placeholder.tsx` and test, `frontend/e2e/steps/public-pages.steps.ts`, `frontend/e2e/parity/inner-pages.spec.ts` |
| 3 | T8 | `shell/{DisplayPanel,SegmentedControl,ThemeControl,TextSizeControl}.tsx` and tests, the text-size rules in `globals.css` and their `globals.test.ts` cases, `frontend/src/lib/preferences.ts`, `frontend/e2e/theme.spec.ts`, `frontend/e2e/support/contrast.ts`, `frontend/e2e/parity/display.spec.ts` |
| 4 | T9 | `frontend/scripts/board-parity.mjs`, `frontend/scripts/board-parity.config.mjs`, `Makefile` (`board-parity`), `AGENTS.md` Commands row |
| 5 | T10 | `docs/planning/status.md`, `docs/decisions/README.md`, `docs/architecture/README.md`, `frontend/e2e/in-scope.ts` comment only |

**Shared files and how they merge:**
- `in-scope.ts`: T4 only in Wave 3.
- `globals.css`:
  - T2 adds one import line in Wave 1, before T3;
  - T3 owns it in Wave 2;
  - in Wave 3, T8 edits only the `html[data-text-size=…]` block.
- `tokens.css`: T3 only. Wave 3 tasks use T3's tokens and report any gap.
- `landing.steps.ts` and `Sections.test.tsx`: T3 splits them with no behaviour change, so each Wave 3 task owns its own file.
- `pages.spec.ts`: T3 only. Its `PAGES` list already holds every route; T3 adds the stubs.
- `sample-school.ts`: T6 owns it. T8 reads only the existing `sampleSchool().distance`.
- `docs/decisions/README.md`: T0, then T1, then T10, never at the same time.

## Review Focus

1. **The hero shows a figure that is not from the data, or the art contradicts the data.** Examples: a distance copied from the board's SVG; a pin drawn inside the 400 m ring for a place 550 m away. Expected: every hero figure is read from `area-result.json`, and each pin sits on the side of the ring its metres say. Tests: T2 (art has no `<text>` and no digits with units) and T4 (pin side matches the data, `+N` equals `moreNearby`).
2. **Text on the new gradients and glass drops below contrast, where axe cannot see it.** Cases: the header over the radiance, the mint gradient button in dark, the slate eyebrow on the cream band, 12 px `#56655E` small print. Expected: 4.5:1 for text against the worst gradient stop. Test: T3 `parity/shell.spec.ts` and T8 `support/contrast.ts`, which compute the ratio against both gradient end colours.
3. **The phone Display sheet or the Menu loses or traps focus wrongly.** Expected:
   - Escape, the Close button and a scrim tap close it;
   - focus returns to the opener (DISP-06);
   - at 320 px and Larger text, the sheet scrolls inside itself and the page never scrolls sideways.

   Tests: T8 (sheet) and T3 (Menu).
4. **Hero pin tooltips break WCAG 1.4.13, or hold the only copy of a fact.** Expected: tooltips can be hovered and dismissed with Escape, appear on focus, and every place on the card is also text (LAND-11). Test: T4.
5. **The new fixed widths cause sideways scroll at 768 and 1024 px or at Larger text.** The widths: hero 560, card 220, Questions photo 360, assistant column 300, Coming next column 420, showcase stage 1152. No board is drawn at those widths. Expected: no horizontal scroll and no overlap. Tests: T5 and T6 add 768 and 1024 px landing checks; `checkPage` covers 320 px and Larger.

---

### Task 0: Founder decisions (controller, before Wave 1)

**Files:** `docs/decisions/README.md` (one outcome line per window, next free FE numbers), `.design/prototype/INFORMATION_ARCHITECTURE.md` and the feature-file comment blocks that quote changed words (e.g. footer order, Coming next, FAQ list), and an outcomes appendix appended to the design.

- [ ] **Step 1:** Ask Windows 1 to 7 exactly as the design phrases them (`AskUserQuestion`, at most 4 questions per window, recommended option first). Answer any question the founder asks back, then ask again.
- [ ] **Step 2:** Record each answer with the founder's words. FE-95 is amended by T1, not here. List every approved board string verbatim in the design's outcomes appendix; this is the only word source for T3 to T8.
- [ ] **Step 3:** Pre-flight search for each changed term (footer order HOWTO-31, "Coming next", "rank", FAQ, text sizes) and fix stale statements. Run `make check`. Commit `docs: founder decisions for board parity (#86)`.

**Gates:** W1 gates T1 and T2; W2 gates T3; W3 gates T4; W4 gates T5; W5 gates T6; W6 gates T7; W7 gates T8.

### Task 1: Hero places in `vestagraph_area` and `area-result.json` (Wave 1; waits on W1-1 and W1-2)

**Files:**
- Create: `packages/vestagraph-area/src/vestagraph_area/hero_places.py`, `packages/vestagraph-area/tests/test_area_hero_places.py`, `packages/fixtures/test-cases/hero-places.json`
- Modify: `vestagraph_area/area_check.py` (`postcode_result`), `packages/fixtures/schema/generated-area-result.schema.json`, `packages/fixtures/test-cases/README.md`, `docs/decisions/README.md` (FE-95), and the generated files: `area-result.json`, `contract_schemas.json`, `openapi.json`, the frontend copy and `generated-area-result.d.ts`. Also API and generator tests that pin the result's keys.

**Interfaces:**
- Produces (Python):
  - `NearbyKind = Literal["transport", "shops", "health", "parks", "schools"]`
  - `HERO_RING_METRES: Final[int]` (W1-2)
  - `HERO_ROWS: Final = 4`
  - `nearby_kind(record: AreaRecord) -> NearbyKind | None`
  - `@dataclass(frozen=True, slots=True) class NearbyPlace: record_id: str; kind: NearbyKind; metres: Fraction`
  - `@dataclass(frozen=True, slots=True) class NearbyPlaces: places: tuple[NearbyPlace, ...]; more_nearby: int`
  - `nearby_places(records: Sequence[AreaRecord]) -> NearbyPlaces`
- Produces (JSON, every England postcode entry): `"nearbyPlaces": {"ringMetres": int, "ringDisplay": str, "places": [{"recordId", "kind", "metres", "display"}], "moreNearby": int}`. All properties are required, `additionalProperties: false`, `kind` is the enum above, and `moreNearby` is at least 0. `formatVersion` stays 1.

- [ ] **Step 1: Worked cases first.** Write `hero-places.json` (area-test-case schema, `rule.source` citing FE-95 as amended with W1, and FE-40 "within includes the limit"). Each case shows its working. Cases:
  1. one record per kind, all inside the ring;
  2. two transport records nearest overall: one transport row under W1-1 (a);
  3. equal metres: the lower record id first;
  4. a record exactly at the ring counts in N;
  5. `no-record-in-source` and `source-failed` records never count; a recorded record with no `distanceMetres` never counts;
  6. a `stale` record with a distance counts;
  7. police, place of worship and childcare are never chosen or counted;
  8. only two kinds present: two rows, never padded;
  9. nothing eligible: no places, `moreNearby` 0;
  10. a shown place outside the ring is not subtracted from N;
  11. the sample NB1 4XY, worked from `postcode-area.json` by hand.

  `make validate` passes.
- [ ] **Step 2: Failing tests.** In `test_area_hero_places.py`:
  - `test_nearby_places_worked_cases_match_expected` (parametrised over the file);
  - `test_nearby_kind_excludes_police_worship_childcare`;
  - `test_nearby_places_ring_limit_is_inclusive`;
  - `test_nearby_places_missing_distance_never_counted`.

  Generator: `test_generate_area_sample_nearby_places_matches_worked_case` (in `test_generator_worked_cases.py`). Run `uv run pytest packages/vestagraph-area/tests/test_area_hero_places.py -v`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `hero_places.py`, then add `nearbyPlaces` in `postcode_result`. `ringDisplay` and `display` come from `display_distance`, and numbers go through `json_number`. Update the schema.
- [ ] **Step 4:** Run `make generate`, then `make check`. Expected: pass. `git diff` shows only `nearbyPlaces` added to each England postcode, plus the contract files.
- [ ] **Step 5:** Amend FE-95 with the reading (W1-1), the ring (W1-2), the kind map and "unlocks LAND-06, LAND-07, LAND-11; closes the hero-places part of #441". Commit `feat: hero places rule and nearbyPlaces in area-result.json (#441)`.

**Acceptance:**
- L-2's rule-2 requirement: every name, distance and the "+N" count are computable from data. Proved by Step 2's tests.
- The data contract is valid: `make validate` and `generated-check`.

### Task 2: Assets and art, records first (Wave 1; waits on W1-3 and W1-4)

**Files:**
- Modify: `docs/assets/README.md`, `frontend/src/app/globals.css` (one `@import "../styles/art-palette.css";`)
- Create: `frontend/src/components/art/{BrandMark,HeroMapArt,StepArt,ComingNextArt,AssistantArt,SchoolPinArt,Icon}.tsx`, `frontend/src/components/art/art.test.tsx`, `frontend/src/styles/art-palette.css`, `frontend/public/images/*` (web photo copies, W1-3 = a) and `frontend/public/brand/*` (brand mark SVGs), `frontend/scripts/resize-images.mjs` (`make resize-images`, BE-48)

**Interfaces (produces):**
- `BrandMark({ size }: { size: 26 | 30 | 34 })`: compact Lit doorway (`M13 11 H31 V40 H13 Z` mask, two ruled lines), `aria-hidden`, block `var(--color-accent-primary)`, hearth `var(--color-hearth)`.
- `type IconName`: a union of the board's icons (13 sources; pins bus, rail, shop, school, park, health, pharmacy, police, worship; display, chat, menu, close, chevron, external, document).
- `Icon({ name, size }: { name: IconName; size?: 14 | 18 | 22 | 24 })`: `aria-hidden`, stroke `currentColor` at 1.75.
- `HeroMapArt({ variant }: { variant: "desktop" | "phone" })`: ground, buildings, ring and the postcode-centre marker. No text, no pins.
- `HERO_PIN_SLOTS: Record<"desktop" | "phone", readonly { recordId: string; x: number; y: number; category: PinCategory }[]>`, where x and y are percentages of the viewBox.
- `HERO_RING_CENTRE` and `HERO_RING_RADIUS` (viewBox units) per variant.
- `HeroPinGlyph({ category }: { category: PinCategory })`.
- `StepArt({ step, label }: { step: 1 | 2 | 3; label: string })`, `ComingNextArt({ label })`, `AssistantArt({ label })`, `SchoolPinArt()` (decorative, `aria-hidden`). Labelled art renders `role="img"` with `aria-label={label}`.
- Photos: `/images/01-terraced-street-{800,1600}.{webp,jpg}` and `/images/02-kitchen-table-{400,800}.{webp,jpg}` (made by `make resize-images`, BE-48).

- [ ] **Step 1: Records first.** Add the "Design canvas artwork" section and photo-copy rows to `docs/assets/README.md`:
  - what each item is, which board it comes from and the canvas version (1796076865-a869);
  - how it was made: the canvas's own vector, the W1-4 answer, "provenance to confirm" if (c);
  - terms and status;
  - the brand mark's FE-93 launch-blocker note;
  - photos 01 and 02 changed to "Approved for the public web app (FE-94); launch blocker: re-check OpenAI's Sharing & publication policy".

  Commit `docs: record the board artwork and photo copies before adding them (#86)`.
- [ ] **Step 2: Failing tests** (`art.test.tsx`):
  - every art component's markup has no `<text>`, no `<image>`, no `href` to another host, and no `/\d[\d,]*\s?(m|metres|miles)\b/`;
  - `BrandMark` is `aria-hidden`;
  - every `IconName` renders;
  - every `HERO_PIN_SLOTS` record id exists in `src/lib/generated/postcode-area.json` with a `distanceMetres`;
  - the `--art-*` variables are defined in both the light and the dark block (CSS parse).
- [ ] **Step 3: Export and clean** the board SVGs into the components. Strip text, aria-labels and figures. Replace hex colours with `--art-*` variables, with values from the light and dark boards. Resize the photos (W1-3).
- [ ] **Step 4:** Run `pnpm --dir frontend test`, then `make check`. Commit `feat: board artwork, icons and web photo copies (#86)`.

**Acceptance:**
- D-1 to D-5 recorded before commit (git order: the Step 1 commit comes before the Step 4 commit).
- The art is text-free (rule 2), tested in Step 2.

### Task 3: Shared foundation: surfaces, type, layout, header, footer (Wave 2; waits on W2)

**Files:** see the ownership table (Wave 2).

**Interfaces:**
- Consumes: `BrandMark`, `Icon` (T2).
- Produces:
  - CSS utilities `surface-page`, `surface-card`, `surface-panel`, `btn-primary`, `btn-quiet`, `field`, `glass-header`, `eyebrow`, `type-display`, `type-section`, `type-subsection`, `type-page-title`, `type-lead`, `type-page-h2`, `type-body`, `text-secondary`, `rise` (animation, none under `prefers-reduced-motion`).
  - `Band({ tone, radiance, hairlines, children }: { tone: "page" | "cream"; radiance?: boolean; hairlines?: boolean; children })`
  - `Container({ width, children }: { width: "landing" | "inner" })`
  - `InnerPage({ title, intro, children }: { title: string; intro?: string })`: centred 720 px, a divider above every h2.
  - `SectionHeader({ eyebrow, title, size, link })`
  - `ArrowLink({ href, children, external }: { href: string; external?: boolean })`: stand-alone link, at least 44 px, 17/500, "→" or "↗".
  - `IconTile({ icon }: { icon: IconName })`
  - `PhoneMenu` (per W2-3)
  - `FOOTER_LINKS` in the W2-1 order
  - `FOOTER_NOTE: string` (W2-2)

- [ ] **Step 1: Mechanical split, with no behaviour change.**
  - `landing.steps.ts` becomes `landing-search.steps.ts` (LAND-01 to 04), `landing-sections.steps.ts` (LAND-05, 08, 10, 18, 19, 25, 26) and `landing-showcase.steps.ts` (LAND-09, 13).
  - `Sections.test.tsx` becomes `ComingNext.test.tsx`, `HowItWorks.test.tsx`, `Questions.test.tsx` and `UseInChatGptOrClaude.test.tsx`.

  Run `make check` (same pass count). Commit `refactor: split landing steps and section tests by section (#86)`.
- [ ] **Step 2: Failing tests.**
  - `globals.test.ts`: each utility exists and reads its token (`surface-card` uses `--surface-sheen`, `--surface-shadow` and `--surface-edge-border`; `btn-primary` uses `--accent-gradient`, `--accent-bevel` and `--accent-glow`; `field` uses `--field-shadow`); `glass-header` has a solid `--color-bg-primary` fallback under `prefers-reduced-transparency: reduce`; `rise` is off under reduced motion; `:focus-visible` has an offset of 3 px; the dark block adds the halo.
  - `SiteHeader.test.tsx`: the mark is `aria-hidden` and the link name follows W2-1; on `/` the nav "Main" holds "How it works" and "About the data".
  - `SiteFooter.test.tsx`: the order and `FOOTER_NOTE` follow W2.
  - `e2e/parity/shell.spec.ts`, in four projects plus 1280:
    - S-1: the first band of `/` has a radial-gradient background image.
    - S-2: the landing content box is 1152 px wide and centred at 1280 and 1440; an inner h1 starts at x = 408 at 1440 and at 16 at 390.
    - S-3: the inner h1 is 44 px (28 at 390).
    - S-5: in dark, h1 is `rgb(245, 246, 247)` with a weight of 570.
    - H-1: the mark is 34, 30 or 26 px tall per variant.
    - H-2: the wordmark is 26 or 23 px, colour accent.
    - H-3: each nav link is at least 44 px tall.
    - H-6: the header's backdrop-filter includes blur.
    - F-3: footer links are 14 px, not underlined, at least 44 px.
    - S-7: the focus outline offset is 3 px.
    - Review Focus 2: header text against both radiance stops is at least 4.5:1.
  - `pages.spec.ts`: replace "one left edge with the header" with the S-2 checks, and use the W2-1 brand-link name.
  - Review Focus 3 for the Menu: open, Escape, focus returns, no sideways scroll at 320 px and Larger.
- [ ] **Step 3: Implement** the tokens (`--font-size-display` 4.5rem, `--letter-spacing-display-tight` −0.04em, `--letter-spacing-section` −0.03em, `--color-text-heading`, `--focus-offset`, `--focus-halo`), the utilities, the layout components, the header (`HeaderVariant` client island with `usePathname`), `PhoneMenu`, the footer, and the stub routes per W3-2 (each renders the existing "Page not built yet" placeholder and is added to `PAGES`).
- [ ] **Step 4:** Run `make check`. Commit `feat: soft-gloss surfaces, type scale, brand mark, header and footer from the boards (#86)`.

**Acceptance:**
- S-1 to S-7 for the shell, S-8 per the design, H-1 to H-4, H-6, F-1 to F-3.
- Layout primitives for HW-1, PR-1 and AC-2.
- Each is proved by the Step 2 test named with its ID.

### Task 4: Landing hero: two columns, map, card, links (Wave 3; waits on W3)

**Interfaces:**
- Consumes: `nearbyPlaces` (T1, via `GeneratedAreaResult`), `HeroMapArt`, `HERO_PIN_SLOTS`, `HERO_RING_RADIUS`, `HeroPinGlyph`, `Icon` (T2), and `Band`, `Container`, `btn-primary`, `field`, `type-display` (T3).
- Produces:
  - `heroPlaces(postcode?: string): HeroPlaces`
  - `type HeroPlaces = { rows: { recordId: string; category: string; name: string; display: string }[]; moreNearby: number; ringDisplay: string; pins: { recordId: string; name: string; category: string; display: string }[] }`
  - `KIND_LABEL` / `categoryLabel(record)` (the W3-4 words)

- [ ] **Step 1: Failing tests.**
  - `hero-places.test.ts`: rows equal `nearbyPlaces.places` in order. `moreNearby` equals the generated value. No row is invented when places are fewer than 4. With no places, the card shows "Not known" and no "+N" line, and `+0` never appears. Names come from `postcode-area.json` labels (W3-3).
  - Pin-side test (Review Focus 1): for each slot, (distance from ring centre ≤ `HERO_RING_RADIUS`) equals (record metres ≤ `ringMetres`).
  - Grep test: `Hero*.tsx` contain no `/\d[\d,]*\s?m\b/`.
  - Add LAND-06, LAND-07, LAND-11 to `IN_SCOPE` and `IMPLEMENTED` (plus LAND-21 and LAND-27 if W3-2 = a and their steps pass on the stubs). Write `landing-hero.steps.ts`:
    - LAND-06: card rows and "+N" text equal the generated values; the "Postcode centre" pill; the label "Sample area" per W3-3.
    - LAND-07: an `svg[role=img]` with a non-empty name, and no request matching `maplibre` or any outside host.
    - LAND-11: at 390 the search box is the first control after the header, and every card row is visible text.
  - `parity/hero.spec.ts`:
    - L-1: the hero grid at 1280 has a 560 px right column and a 48 px gap; at 390 the order is headline, subline, search, links, energy block, map.
    - L-2: the panel is 560 × 520, radius 24; the card is 220 wide with `backdrop-filter`.
    - L-3: the field is at least 56 px with radius 16; Search has a gradient and the glow.
    - L-5: the England line comes last, at 14 px.
    - L-6: the subline is 18 px, secondary colour, at most 520 px wide.
    - LW-1: the h1 text per W3-1.
    - Review Focus 4: focusing a pin shows its tooltip, Escape hides it, and hovering the tooltip keeps it.
- [ ] **Step 2: Run to fail:** `pnpm --dir frontend e2e --grep "LAND-0[67]|LAND-11|hero"`. Expected: FAIL.
- [ ] **Step 3: Implement** `Hero`, `HeroMap` (client: React Aria `TooltipTrigger` on each pin; each pin is a link to `/area#sample` or a focusable button, per W3-4), `HeroCard`, `HeroLinks` (W3-2), and `SearchBox` styling (behaviour unchanged: LAND-01 to LAND-04 stay green), plus `rise` on entry.
- [ ] **Step 4:** Run `make check`. Commit `feat: two-column hero with the sample map and nearest places from the data (#441)`.

**Acceptance:** L-1 to L-6, the hero part of L-27 (dark: tested in the dark projects), LW-1, LW-13, LW-14, and LAND-06, 07 and 11 green in four projects.

### Task 5: Landing: Data from, How it works, photo band, Questions, band order (Wave 3; waits on W4)

**Interfaces:**
- Consumes: T3's `Band`, `Container`, `SectionHeader`, `ArrowLink`, `IconTile`, `surface-card`; T2's `Icon`, `StepArt`, photos.
- Produces: `PhotoBand({ src, alt, height })`.

- [ ] **Step 1: Failing tests.**
  - Component tests: SourceWall has 13 cards, each a link to `/about-the-data` with an `IconTile`, the W4-1 covers words and the footnote (L-7, L-8, L-10, LW-3, LW-4). HowItWorks has three steps with `StepArt` labels and step 3 per W4-2 (L-11). Questions has five items with the W4-3 answers, a "+"/"−" sign and no browser triangle (L-23, L-25).
  - `parity/landing-sections.spec.ts`:
    - L-9: 3 columns at 1280, 1 at 390; card radius 16.
    - L-12: the step number is 28 px in slate, with no card border.
    - L-13: the band is cream with hairlines.
    - L-14: the photo figure is 440 px high, radius 24, alt starting "Illustrative photo:".
    - L-24: the kitchen photo is visible from `md` and hidden at 390.
    - L-26: the band order and backgrounds (page with radiance, cream, page, page, cream).
    - Review Focus 5: no horizontal scroll at 768 and 1024.
  - Update `landing-sections.steps.ts` for LAND-08, 18, 19 and 26 with the new words.
- [ ] **Step 2:** Run to fail, then implement. `page.tsx` composes the bands in the board order and passes each section its band.
- [ ] **Step 3:** Run `make check`. Commit `feat: landing sources, illustrated steps, photo band and questions from the boards (#86)`.

**Acceptance:** L-7 to L-14, L-23 to L-26, LW-3 to LW-5, LW-15. The photo band meets D-4 (no AI line, FE-94).

### Task 6: Landing: How to read showcase, assistant panel, Coming next (Wave 3; waits on W5)

**Interfaces:**
- Consumes: T2 `SchoolPinArt`, `AssistantArt`, `ComingNextArt`, `Icon`; T3 `surface-panel`, `SectionHeader`, `btn-quiet` (W5-4).
- Produces: `SampleSchool` gains `quality: { label: string; value: string } | undefined` and `inspectionSourceName: string | undefined`. `distance`, `name` and `inspected` stay unchanged for T8.

- [ ] **Step 1: Failing tests.**
  - `sample-school.test.ts`: `quality` is read from `NB1-4XY-AREA-SCHOOL-INSPECTION-1` ("Quality of education" and its judgement, from the data, never typed). `inspectionSourceName` comes from that record's source (L-17, LW-10). A missing field gives "Not known", never blank.
  - `HowToReadAResult.test.tsx`: four numbered call-outs with the W5-1 words, the school row, the well and the stamp.
  - `ComingNext.test.tsx`: the W5-2 words, still no control (LAND-05).
  - `UseInChatGptOrClaude.test.tsx`: the panel and `AssistantArt` label.
  - `parity/landing-showcase.spec.ts`:
    - L-15: at 1440 call-outs 2 and 3 are left and 1 and 4 right of a 520 px card; at 390 they stack under the card.
    - L-16: the card header is 64 px; the icon tile radius is 12.
    - L-19: the panel radius is 24, grid `1fr 300px`; the button style follows W5-4.
    - L-21: the border follows W5-3.
    - L-20 and L-22: illustrations present with names.
    - Review Focus 5: 768 and 1024 px.
  - Update `landing-showcase.steps.ts` (LAND-09, LAND-13; apostrophe-tolerant match for LW-11).
- [ ] **Step 2:** Run to fail, then implement. The leader lines are drawn in code, at desktop widths only.
- [ ] **Step 3:** Run `make check`. Commit `feat: How to read showcase, assistant and Coming next panels from the boards (#86)`.

**Acceptance:** L-15 to L-17, L-19 to L-22, the dark part of L-27, LW-6 to LW-12.

### Task 7: Inner pages, placeholder box, stubs, 404 (Wave 3; waits on W6)

**Interfaces:** consumes T3 `InnerPage`, `ArrowLink`; `PLACEHOLDERS` (unchanged).
- Produces: `Placeholder({ text, label, draft }: { text: string; label: string; draft?: boolean })`. The label "PLACEHOLDER · <WHAT>" (or "DRAFT") sits inside the box, in Geist Mono.

- [ ] **Step 1: Failing tests.**
  - `Placeholder.test.tsx` (PR-2, PR-3): the label is inside the box, the text equals the `PLACEHOLDERS` value byte-for-byte, and `data-placeholder` is kept.
  - Page tests: HW-5, PR-6 and AC-3 stand-alone `ArrowLink`s; HW-6 split; PR-4 list; PR-5 leads; AC-1 intro, with words per W6.
  - Privacy contains "London" and not "Frankfurt" (PRW-13); the Maps section keeps the FE-75 text (PRW-10, the existing PRIV-10 step).
  - `parity/inner-pages.spec.ts`:
    - HW-1: the main column is 720 px and centred.
    - HW-2: every h2 section has a 1 px top border.
    - HW-3: the back link has no underline and is at least 44 px.
    - HW-4: h1 44 / lead 18 / h2 26 / body 17 at 1440, and 28/17/22/16 at 390.
    - PR-2: the box has a 2 px dashed border, a striped background image and a mono label; dark colours per the board.
    - Stubs and 404 use `InnerPage` and the box.
  - Update `public-pages.steps.ts` where words changed (HOW, PRIV, A11Y).
- [ ] **Step 2:** Run to fail, then implement.
- [ ] **Step 3:** Run `make check`. Commit `feat: inner pages, placeholder box and stubs to the boards (#86)`.

**Acceptance:** HW-1 to HW-6, PR-1 to PR-6, AC-1 to AC-4, section 7 (stubs, 404), HWW, PRW and ACW per W6. PRW-10 and PRW-13 are never copied.

### Task 8: Display panel: phone sheet, track control, hint, preview (Wave 3; waits on W7)

**Interfaces:**
- Consumes: T3 `surface-card`, `Icon("display" | "close")`; T6's existing `sampleSchool().distance` (read only).
- Produces: `SegmentedControl` keeps its props; adds a track style and `data-selected` with a 1 px accent border.

- [ ] **Step 1: Failing tests.**
  - `DisplayPanel.test.tsx`:
    - the button name is per W2-1, with the half-circle icon (H-5);
    - below `md` a `Modal` opens with a visible "Display" heading and a Close button (D-1, DW-1);
    - the hint, preview and note per W7-1 (D-3, DW-2);
    - the preview figure equals `sampleSchool().distance` (rule 2).
  - `theme.spec.ts`:
    - at 390 the sheet has a scrim and the grab handle;
    - Escape, Close and a scrim tap each close it and focus returns to the button (DISP-06; Review Focus 3);
    - at 320 px and Larger, the sheet scrolls inside itself with no page sideways scroll;
    - the text sizes are per W7-2 (D-4).
  - `parity/display.spec.ts` with `support/contrast.ts`:
    - D-2: the track radius is 12 and options are at least 44 px;
    - the selected option's border is at least 3:1 against the track, in both themes (R25, WCAG 1.4.11);
    - legends are 16/600.
- [ ] **Step 2:** Run to fail, then implement. The popover is kept from `md` up.
- [ ] **Step 3:** Run `make check`. Commit `feat: Display bottom sheet and track control from the boards (#86)`.

**Acceptance:** H-5, D-1 to D-4, DW-1, DW-2, R25, DISP-01 to DISP-06 behaviour unchanged.

### Task 9: Repeatable board parity check (Wave 4)

**Files:** create `frontend/scripts/board-parity.mjs` and `board-parity.config.mjs`; modify `Makefile` (target `board-parity`, not in `check`) and `AGENTS.md` (Commands row).

**Interfaces:** `make board-parity BOARDS_DIR=<folder of *.dc.html>` writes `.artifacts/board-parity/{index.html,inventory.json,<board>-<theme>-<width>-NN.png,built-…png}` and exits 1 on an inventory shortfall.

- [ ] **Step 1:** The config maps each board to its route, width and theme:
  - Landing and LandingDark at 1280;
  - LandingPhone and LandingPhoneDark at 390;
  - LandingAssistantSection(+Phone), cropped to `#use-in-chatgpt-or-claude`;
  - HowItWorks, Privacy and Accessibility at 1440, 390 and dark;
  - DisplaySettings(+Dark) against the opened sheet at 390.

  Built pages are also shot at 390 and 1440 in both themes.
- [ ] **Step 2:** The script:
  - runs `next build` and the standalone server on a free port;
  - opens boards from `file://` with every non-`file:` request aborted, the project fonts injected and JavaScript off unless the board fails to render;
  - takes 1100 px slices and writes `index.html` with board and build side by side;
  - writes the inventory (`svg[role=img]` + `img`, h1 to h3, links, buttons, inputs) and fails when the build has fewer illustrations or images, or headings, than its board;
  - stops its server.
- [ ] **Step 3:** Run it against the saved boards. Give the output to the `visual-reviewer` (390, 768, 1024, 1280, 1440, light and dark). Fix P1s in the owning task's files (a follow-up commit by the controller). List the remaining P2s and P3s with reasons in the PR's "Board parity" section.
- [ ] **Step 4:** Run `make check`, then `make stop-test-servers`. Commit `test: repeatable board parity check (#86)`.

**Acceptance:** every A-row ID (S, H, F, L, HW, PR, AC, D) is either closed, with its test named, or listed with the founder's decision. `inventory.json` shows no shortfall.

### Task 10: Handover (Wave 5)

**Files:** `docs/planning/status.md`, `docs/decisions/README.md` (register lines reported by T2 to T9, e.g. footer order, text sizes, Menu, art palette), `docs/architecture/README.md` (the `nearbyPlaces` data flow), and the `in-scope.ts` header comment (LAND-06 is no longer deferred).

- [ ] **Step 1:** Map every A, B and C row ID and every Review Focus line to its test (file and test name) in the PR description. An ID with no test is a gap to fix.
- [ ] **Step 2:** Status: parity built; deploy unblocked after merge; launch blockers FE-93, FE-94, W1-4 (if c) and W4-2 (if b); #441's hero part closed (map and mark done; anything left listed).
- [ ] **Step 3:** Run `make check`. Commit `docs: status and records for board parity (#86)`.

After T10: the whole-branch Opus review (Code Review Rules, `code-security-reviewer`, `visual-reviewer`), then the PR (founder merge), `@codex review`, and the merge. Deploy follows in its own PR.

### Critical Files for Implementation
- /workspace/packages/vestagraph-area/src/vestagraph_area/area_check.py
- /workspace/packages/fixtures/schema/generated-area-result.schema.json
- /workspace/frontend/src/app/globals.css (with /workspace/frontend/src/styles/tokens.css)
- /workspace/frontend/src/components/landing/Hero.tsx
- /workspace/frontend/e2e/in-scope.ts (with /workspace/frontend/e2e/pages.spec.ts)