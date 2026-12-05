# The Check an area result page (part of #153) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the `/area` stub with the real Check an area page: every state of a check (B1), the result layout with Share (B2), and each topic's sheet or panel (B3).

**Architecture:** The server page passes the topic registry and the sample postcodes to one client component, `AreaCheck`. It reads the fragment in the browser, answers a sample postcode from the bundled copies (loaded with a dynamic `import()`, no request) and any other postcode with `POST /api/area-check` through the typed browser client. Pure, tested functions in `frontend/src/lib/area/` turn an answer into a view (counts, rows, gaps, places, details); the components only draw that view.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, `openapi-fetch` (browser client), `react-aria-components` (sheet, panel focus), Vitest with Testing Library, playwright-bdd 9 with axe.

**Spec:** `docs/superpowers/specs/2026-12-05-area-result-design.md` (founder's answers FE-105 and PD-22, 5 Dec 2026).

## Global Constraints

- Three pull requests in order, each on its own branch: B1 `feat/area-check-states`, B2 `feat/area-result-layout`, B3 `feat/area-topic-details`. B1 starts after #439 merges (browser client base `""`, request `/api/area-check`; #439 merged in #487 on 5 Dec 2026). **B1 ships from `docs/area-result-plan` together with the design and this plan, not from `feat/area-check-states`.**
- No new packages. No API, schema or fixture change (open items 1 and 2 of the spec stay open).
- Rule 2: every figure, distance, count, date and summary value is quoted from the answer or the bundled copies in `frontend/src/lib/generated/`; distances are the engine's `display` strings (FE-27); the browser selects and formats, never calculates. Money is shown as published, never rounded (pence only when not `.00`; `pricePence` formatted with integer arithmetic).
- Rule 7: a missing field reads "Not known"; a gap is never zero, "none" or a clean result.
- The postcode never appears in a request URL, the query string, `document.title`, a share link's topic part or a Referer (decisions 0014, 0046). Outbound links use `rel="noreferrer"` and `target="_blank"`.
- Browser components import no generated data module as a value (extend `client-bundle.test.ts`): the registry arrives as a prop; samples load with `import("@/lib/area/sample-answers")`.
- Words come from the specifications and boards; the spec's copy-review list names the only new words. No launch-guard string on `/area` after B1.
- The fragment grammar: `#sample` or `#postcode=<encodeURIComponent(postcode)>`, optionally followed by `&topic=<topic key>`.
- Each pull request: `make check` green (in the sandbox, the AGENTS.md "Commands" steps), the pre-push review, `docs/planning/status.md` updated, no `Co-Authored-By` or "generated with" lines.

## Review Focus

1. **A topic opening or closing re-runs the check**, or a slow answer for an earlier postcode replaces a newer one: a change to `&topic=` alone keeps the result; a new postcode aborts the old request. Pinned in Task 3 (`useAreaCheck` tests).
2. **A record missing a field a summary quotes** (a real answer that differs from the sample): the line says "Not known" for that value and the page still renders. Pinned in Task 6 and Task 10 (a test per kind with the field removed).
3. **A failure read as the closed check or as "not found"**: only a 503 titled "Not available yet" is closed; a 503 with another title, a 429, a 500, a 422, a network error or an unknown `state` is "Couldn't load this". Pinned in Task 2.
4. **The postcode leaking**: in `document.title`, in the share link with a topic, in any request URL, in an outbound link's Referer. Pinned in Task 4 (AREA-15), Task 8 (SHARE-04, SHARE-05) and Task 7 (outbound links' `rel`).
5. **Decimal-string metres compared as text** when picking At a glance's nearest record ("1300" sorting before "450"), or money rounded. Pinned in Task 6 (`glanceFigures` and `formatMoney` tests with mixed integer and decimal-string metres and `"1389.60"`).

## e2e approach (all tasks)

- **Features:** add to `FEATURES` in `frontend/playwright.config.ts`: `screens/14-check-an-area.feature`, `pilot/area-glance.feature`, `pilot/area-topics.feature`, `pilot/area-share.feature`, `pilot/area-display.feature`; add their feature titles to `FEATURE_TITLES` in `e2e/in-scope.ts` (B1 adds all five, so later pull requests only add IDs).
- **Mocking:** a new `e2e/support/area-api.ts` adds a fixture `areaApi` to `test` in `fixtures.ts`. It routes `**/api/area-check` for every bdd test; by default it **fails the test** on an unexpected call and records every call (method, URL, body). Steps set an answer with `areaApi.answer(status, body, { delayMs? })` or `areaApi.abort()`. Bodies are typed as `components["schemas"]["Found" | "NotFound" | "NotCovered"]` from `src/lib/api/schema.d.ts`, so `tsc` checks them against the contract. The 503 body is the API's problem shape with `title: "Not available yet"`.
- **Postcodes:** samples are typed as written (NB1 4XY, NB7 1RR, NB9 9ZZ). A non-sample check uses `NB2 2AA`, an FE-90-complete synthetic postcode that is in no fixture; its answer is whatever the step mocks (`notCovered` with `nation: "wales"` for AREA-08 and AREA-52; a delayed found answer built from the NB1 4XY sample for AREA-06).
- **Phone-only and desktop-only steps** follow the existing pattern: the step checks `width` (390 or 1440) and asserts the layout for that width; a scenario "on a phone" asserts the sheet at 390 and the panel at 1440 only where the scenario allows both.
- **Page checks:** add `/area#sample` (B2) and `/area#postcode=NB7%201RR&topic=flood` (B3) to `e2e/pages.spec.ts` so axe and contrast run on the result and an open detail.

---

## PR B1: the data path and states

### Task 1: Fragment, samples and sample answers

**Files:**
- Create: `frontend/src/lib/area/types.ts`, `frontend/src/lib/area/fragment.ts`, `frontend/src/lib/area/samples.ts`, `frontend/src/lib/area/sample-answers.ts`
- Test: `frontend/src/lib/area/fragment.test.ts`, `frontend/src/lib/area/samples.test.ts`
- Delete: `frontend/src/components/AreaFragment.tsx` and its test (their cases move to `fragment.test.ts`)

**Interfaces:**
- Produces (`types.ts`): `Found`, `NotFound`, `NotCovered` (from `components["schemas"]`), `AreaAnswer = Found | NotFound | NotCovered`, `AreaRecord = Found["records"][number]`, `TopicRegistry = PilotTopics` (from `fixtures/types/pilot-topics`), `SampleSet = { postcodes: readonly string[]; default: string }`.
- Produces (`fragment.ts`): `type Fragment = { kind: "none" } | { kind: "sample"; topic: string | null } | { kind: "postcode"; value: string; topic: string | null }`; `readFragment(hash: string): Fragment` (decodes, tolerates a malformed `%`); `fragmentFor(target: "sample" | { postcode: string }, topic?: string | null): string`; `shareUrl(origin: string, postcode: string): string` (never a topic).
- Produces (`samples.ts`, server and tests only): `sampleSet(): SampleSet` (nation `england` postcodes plus `unknownPostcodes`; `default` is the `role: "sample"` postcode).
- Produces (`sample-answers.ts`, browser via `import()`): `sampleAnswer(postcode: string): AreaAnswer | undefined` (found: that postcode's `area-result.json` entry as `result` and its `postcode-area.json` records; an unknown postcode: `{ state: "notFound" }`); `samplePlaceName(postcode: string): string | null`.

- [ ] **Step 1: Write the failing tests:** `readFragment("#postcode=nb1%204xy&topic=flood")` gives `{ kind: "postcode", value: "nb1 4xy", topic: "flood" }`; `readFragment("#sample&topic=radon")` keeps the topic; `fragmentFor({ postcode: "NB1 4XY" }, "flood")` is `"#postcode=NB1%204XY&topic=flood"`; `shareUrl("https://x", "NB1 4XY")` is `"https://x/area#postcode=NB1%204XY"`; `sampleSet()` is `{ postcodes: ["NB1 4XY", "NB7 1RR", "NB9 9ZZ"], default: "NB1 4XY" }` (read from the generated copy, the expected list written from `postcode-area.json`); `sampleAnswer("NB1 4XY")` has `state: "found"`, the same `result` as the `area-result.json` entry and every NB1 4XY record ID; `sampleAnswer("NB9 9ZZ")` is `{ state: "notFound" }`; `sampleAnswer("NB2 2AA")` is undefined; the old `AreaFragment` cases (malformed `%`, other text never shown) pass on `readFragment`.
- [ ] **Step 2: Run them and see them fail:** `pnpm --dir frontend exec vitest run src/lib/area`; expected: FAIL (no module).
- [ ] **Step 3: Implement** the four files (one `as unknown as` conversion per JSON file, as `sample-school.ts` does).
- [ ] **Step 4: Run them:** same command; expected: PASS.
- [ ] **Step 5: Commit:** `feat: area fragment and sample answers (#153)`.

### Task 2: Checking a postcode

**Files:**
- Create: `frontend/src/lib/area/check.ts`
- Test: `frontend/src/lib/area/check.test.ts`

**Interfaces:**
- Consumes: Task 1's types and `sampleAnswer`; `api` from `@/lib/api/browser`.
- Produces: `type CheckOutcome = { kind: "answer"; answer: AreaAnswer; sample: boolean; placeName: string | null } | { kind: "closed" } | { kind: "couldNotLoad" }`; `checkPostcode(postcode: string, options: { samples: SampleSet; signal: AbortSignal; client?: Pick<typeof api, "POST">; loadSamples?: () => Promise<typeof import("./sample-answers")> }): Promise<CheckOutcome>`. An aborted call rejects with the `AbortError` (the caller ignores it).

- [ ] **Step 1: Write the failing tests** with a fake client: a sample postcode never calls the client and gives `sample: true`; 200 `found`, `notFound`, `notCovered` give the answer with `sample: false`; 503 with `title: "Not available yet"` gives `closed`; 503 with another title, 429, 500, 422, a thrown `TypeError` and 200 `{ state: "other" }` each give `couldNotLoad`; the body sent is exactly `{ postcode }` and the path is `/api/area-check`; an aborted signal rejects.
- [ ] **Step 2: Run and see them fail:** `pnpm --dir frontend exec vitest run src/lib/area/check.test.ts`; expected: FAIL.
- [ ] **Step 3: Implement** `checkPostcode` (`client.POST("/api/area-check", { body: { postcode }, signal })`, reading `response.status` and the problem body's `title`).
- [ ] **Step 4: Run them:** expected: PASS.
- [ ] **Step 5: Commit:** `feat: check a postcode, closed and failed answers apart (#153)`.

### Task 3: The page, the form and the states

**Files:**
- Create: `frontend/src/components/area/AreaCheck.tsx`, `useAreaCheck.ts`, `useOnline.ts`, `PostcodeForm.tsx`, `StateNotice.tsx`, `ResultHeader.tsx` (B1 version: postcode, place line, "Sample data", "← Check another postcode"), `TopicSkeletons.tsx`
- Modify: `frontend/src/app/(site)/area/page.tsx` (server: `sampleSet()`, the registry, `<AreaCheck />`; no Placeholder), `frontend/src/app/(site)/stub-pages.test.tsx` (Check an area leaves the stub list), `frontend/src/components/landing/client-bundle.test.ts` (the `components/area/*.tsx` files import no data module as a value)
- Test: `frontend/src/components/area/AreaCheck.test.tsx`, `useAreaCheck.test.ts`, `PostcodeForm.test.tsx`

**Interfaces:**
- Consumes: Tasks 1 and 2; `isCompletePostcode`, `normalisePostcode` (`@/lib/postcode`).
- Produces: `AreaCheck(props: { registry: TopicRegistry; samples: SampleSet; onFound?: (postcode: string) => void })`; `type CheckState = { kind: "idle" } | { kind: "invalid"; text: string } | { kind: "loading"; postcode: string } | { kind: "closed" | "couldNotLoad" | "notFound"; postcode: string } | { kind: "notCovered"; postcode: string; nation: NotCovered["nation"] } | { kind: "found"; postcode: string; answer: Found; sample: boolean; placeName: string | null }`; `useAreaCheck(fragment: Fragment, samples: SampleSet, onFound?: (postcode: string) => void): { state: CheckState; retry(): void }`; `useOnline(): boolean`; `PostcodeForm(props: { initial: string; onSubmit(text: string): void; invalid: boolean })`; `StateNotice(props: { title: string; cause: string; reassurance: string; action?: ReactNode })`. B2 replaces the found branch's body with `AreaResult`.

States and words (AreaStatesPilot board): loading "Checking <postcode>…" with one skeleton per registry topic (AREA-06); invalid "Enter a full postcode, like NB1 4XY." and "Nothing is searched until the postcode is complete." (AREA-04; a reason line is copy-review item 2); not found "We couldn't find that postcode" (AREA-05); not covered "Not yet covered", "<postcode> is in <Wales | Scotland | Northern Ireland>. Vestagraph covers England only for now." (AREA-08); couldn't load "Couldn't load this" and "Try again" (AREA-19); offline "You're offline", results kept, "Try again" re-checks when back (AREA-30); closed: one plain line (copy-review item 1), the form stays.

- [ ] **Step 1: Write the failing tests:** `useAreaCheck`: a new postcode aborts the previous request and its late answer is ignored; a change of `topic` alone does not call `checkPostcode` again; `onFound` is called once with `"NB1 4XY"` for a found answer and never for notFound, notCovered, closed or couldNotLoad; `retry()` checks again. `PostcodeForm`: `" nb1  4xy "` submits and sets the fragment `#postcode=NB1%204XY`; `"NB1 4X"` shows the inline message under the "Postcode" field, sends nothing and keeps focus in the field. `AreaCheck`: each state renders its board words; `#sample` renders "Sample data"; a found result shows no "Ask about this area", Compare, priorities or Print control; `document.title` never contains the postcode.
- [ ] **Step 2: Run and see them fail:** `pnpm --dir frontend exec vitest run src/components/area "src/app/(site)"`; expected: FAIL.
- [ ] **Step 3: Implement** the components and hooks; the fragment is read with `useSyncExternalStore` (as `AreaFragment` did); submitting sets `location.hash`.
- [ ] **Step 4: Run the web app's unit tests:** `pnpm --dir frontend test`; expected: PASS.
- [ ] **Step 5: Commit:** `feat: Check an area states, the stub removed (#153)`.

### Task 4: B1's scenarios and records

**Files:**
- Create: `frontend/e2e/support/area-api.ts`, `frontend/e2e/steps/area-check.steps.ts`
- Modify: `frontend/playwright.config.ts` (`FEATURES`), `frontend/e2e/in-scope.ts`, `frontend/e2e/support/fixtures.ts`, `frontend/e2e/steps/landing-search.steps.ts` only if LAND-03's `getByText("NB1 4XY")` now matches twice (make it exact), `docs/planning/status.md`

**Interfaces:**
- Consumes: Task 3's page; the e2e approach above.
- Produces: `areaApi` fixture (`answer`, `abort`, `calls`); common steps "the user is on Check an area", "the user checks a complete postcode", "the result for {string} is open" (later pull requests reuse them).

- [ ] **Step 1: Add the IDs** to `IN_SCOPE` and `IMPLEMENTED`: AREA-03, AREA-04, AREA-05, AREA-06, AREA-08, AREA-15, AREA-19, AREA-30, AREA-52, SHARE-06, SHARE-07, DISP-01, DISP-03, DISP-05, DISP-06; run `pnpm --dir frontend exec vitest run e2e/in-scope.test.ts`; expected: PASS (each ID exists, is `@ui`, not withdrawn).
- [ ] **Step 2: Write the steps;** run `make frontend-e2e` (sandbox: the Playwright image command in AGENTS.md); expected: the new scenarios FAIL only where a step is wrong, then PASS; LAND-01 to LAND-26 and the public pages still PASS. AREA-15 asserts every recorded request URL lacks the postcode while the POST body holds it; AREA-30 uses `context.setOffline(true)`.
- [ ] **Step 3: Pre-flight:** search for `pageNotBuilt`, `AreaFragment`, "Page not built yet" and "/area" across `frontend/`, `docs/` and `tools/`; fix what is stale (the launch guard list keeps the string, other stubs use it).
- [ ] **Step 4: `make check`**, then the status file: B1 open, B2 next.
- [ ] **Step 5: Commit:** `test: Check an area states in the scenarios (#153)`.

---

## PR B2: the result layout and Share

### Task 5: Source stamps and fixed links

**Files:**
- Create: `frontend/src/lib/area/sources.ts`, `frontend/src/lib/area/fixed-links.ts`
- Test: `frontend/src/lib/area/sources.test.ts`

**Interfaces:**
- Produces: `type SourceStamp = { name: string; icon: SourceIcon; url: string | null }`; `sourceStamp(record: AreaRecord): SourceStamp` (keyed by the record's `source.label` with the "Synthetic sample, shaped like " prefix removed); `FIXED_LINKS: { floodWarnings; longTermFlood; councilPlanning; ukradon; googleMaps(postcode: string): string; googleSatellite?: (postcode: string) => string }` with each entry's text and URL. Ticket D reuses `sourceStamp` (spec, agent's call 8).

Names as the boards draw them: NaPTAN, Bus Open Data Service, OpenStreetMap, Department for Education, Ofsted, Planning Data, Environment Agency, police.uk, HM Land Registry, Ofcom, Defra, BGS and UKHSA, MHCLG (council tax and deprivation), Office for National Statistics, Department for Transport, Natural England; the school admissions source's name is not drawn: proposed in the pull request. Each URL carries a comment citing its line in `docs/references/data-sources.md` or the official page and the date read; the flood warnings URL is `https://check-for-flooding.service.gov.uk/` (AREA-14). Google's links follow Google's Maps URLs documentation; if it offers no satellite view for a postcode without coordinates, `googleSatellite` is left out (spec, agent's call 9).

- [ ] **Step 1: Failing tests:** every `source.label` in the bundled `postcode-area.json` has a stamp with a non-empty name; no stamp holds a status word or date; `url` is `null` or starts with `https://`; `FIXED_LINKS.googleMaps("NB1 4XY")` encodes the postcode.
- [ ] **Step 2: Run, see FAIL;** **Step 3: implement;** **Step 4: run, see PASS:** `pnpm --dir frontend exec vitest run src/lib/area/sources.test.ts`.
- [ ] **Step 5: Commit:** `feat: source stamps and the area result's official links (#153)`.

### Task 6: The result view

**Files:**
- Create: `frontend/src/lib/area/view.ts`, `frontend/src/lib/area/summaries.ts`, `frontend/src/lib/area/format.ts`
- Test: `frontend/src/lib/area/view.test.ts`, `summaries.test.ts`, `format.test.ts`, `frontend/e2e/support/every-source-failed.ts` with `every-source-failed.test.ts`

**Interfaces:**
- Consumes: Tasks 1 and 5.
- Produces: `resultView(answer: Found, registry: TopicRegistry, options: { sample: boolean; placeName: string | null }): ResultView`, where `ResultView = { postcode; placeName; sample; glance: GlanceView; topics: TopicRowView[]; notYetCovered: RouteOnlyRow[]; gaps: GapLine[]; places: PlaceView[]; checkInPerson: { topicKey; topicName; items: string[] }[]; howWeGotThis: { widerAreas: string[]; lines: { topicKey; name; stamps: SourceStamp[]; links: Link[] }[] }; everySourceUnavailable: boolean; council: CouncilRef | null }`; `GlanceView = { found; notKnown; coverageFound; coverageTotal; questions: { recordId; topicKey; text }[]; figures: GlanceFigure[] }`; `GlanceFigure = { slot: "bus-stop" | "rail-station" | "gp-surgery" | "primary-school"; recordId: string | null; name: string | null; display: string | null; stamp: SourceStamp | null }`; `TopicRowView = { key; name; outcome: "found" | "not-known" | "not-covered" | "uncounted"; lines: string[]; level: string | null; gaps: GapLine[]; checkThis: CheckThisRow[]; stamps: SourceStamp[]; note: string | null }`; `GapLine = { recordId; topicKey; status: "no-record-in-source" | "not-covered" | "source-failed"; label: string; reassurance: string | null }`; `CouncilRef = { name: string; code: string | null }`; `format.ts`: `formatMoney(amount: string): string`, `formatPence(pence: number): string`, `compareMetres(a: number | string, b: number | string): number` (exact decimal comparison), `monthYear(yyyyMm: string): string`.

Summary lines (`summaries.ts`; patterns from the AreaResult board; values from records and `result.distances`; a missing value reads "Not known"):

| Topic | Line | Selection (agent's call where the board names no rule) |
|---|---|---|
| Getting around | "Bus stop 120 m · Railway station 900 m" | nearest record of each `stopType`, in the order bus stop, railway station, tram stop |
| Everyday places | "Pharmacy 250 m · Supermarket 400 m · GP surgery 650 m" and "<Subtype>: no record in this source" per gap | nearest pharmacy, supermarket and GP surgery present; subtype names from `subtypeNames` with a capital letter |
| Places of worship | nearest three, by recorded name and distance | the data holds no building word ("Church"): copy review |
| Schools | "Primary 450 m · Secondary 1,100 m" | nearest school of each phase |
| Family view | "Primary school 450 m · Park 550 m", the childcare gap, the registry's `note` | as the board |
| Planning nearby | "“<description>”: <status> · <distance>" and the level line | nearest application |
| Flood | the link row words (AREA-14, AREA-21) and "This postcode" | fixed words, whatever we hold |
| Recorded crime | "Counts within 1 mile for <Month> and <Month Year>" | the records' months |
| Sold nearby | "Latest: £<price> for a <tenure> <property type>, <Month Year>" | latest `saleDate`; no street (the address is not parsed) |
| Broadband, Radon, Council tax by band, Housing affordability, Deprivation, Transport connectivity, Green space, Air quality | the board's sentence for each, values quoted | council tax: first and last band; affordability: the ratio line only (spec, open item 2) |

Levels (DA-14): `from-postcode-centre` "From the postcode centre"; `postcode` "This postcode"; `neighbourhood` "Neighbourhood: <areaName>"; `local-authority` "Council area: <areaName>"; `grid-square` "The 1 km square around this postcode" (TOPIC-27; only `sideMetres` 1000 is in the data); `radius` 1609.344 "within 1 mile" (FE-27); another radius is shown as recorded with " m" only when it is a whole multiple of 10 under 1,609 (a unit test runs every level in the bundled data through this).

- [ ] **Step 1: Failing tests** (expected values written from the records named, not from the code): NB1 4XY's glance figures are the records AREA-38 names (TRANSPORT-STOP-1, TRANSPORT-STOP-2, AMENITY-10, SCHOOL-1) with their `display`; `compareMetres(1300, "450.5")` is positive; `formatMoney("1440.00")` is "£1,440" and `formatMoney("1389.60")` "£1,389.60"; `formatPence(17800000)` "£178,000"; NB7 1RR gives `notKnown` 3 and gap lines for radon (source-failed, the approved two lines), broadband and both affordability records (their labels) (AREA-47); NB1 4XY has no commute row (AREA-10); route-only topics land in `notYetCovered` with `officialRoute` and, for the energy certificate, `/energy-certificate` (TOPIC-37, TOPIC-41); `everySourceUnavailable` is true for the helper-made answer and false for both samples; each summary line per topic as in the table; a record with its value's fields removed gives "Not known" in that place (Review Focus 2); `council` for NB1 4XY is `{ name: "Northbridge (synthetic)", code: "E06999001" }` and for NB7 1RR `{ name: "Fellshire Council (synthetic)", code: null }`. The `every-source-failed` helper's test: every record `source-failed` with no `value`, every counted topic `not-known`, `found` 0.
- [ ] **Step 2: Run, see FAIL:** `pnpm --dir frontend exec vitest run src/lib/area e2e/support`.
- [ ] **Step 3: Implement** the three modules and the helper.
- [ ] **Step 4: Run, see PASS.**
- [ ] **Step 5: Commit:** `feat: the area result view, built from the records (#153)`.

### Task 7: The result layout

**Files:**
- Create in `frontend/src/components/area/`: `AreaResult.tsx`, `AtAGlance.tsx` (phone tiles; desktop row of four figures and the counts line), `GlanceList.tsx` (the list a count or "Things to check in person →" opens, inline), `JumpRow.tsx` (desktop), `TopicList.tsx`, `TopicRow.tsx`, `CheckThisRow.tsx`, `NotYetCovered.tsx`, `GapsOnThisPage.tsx`, `RightColumn.tsx` (Check in person; places nearest first), `OutboundLinks.tsx`, `HowWeGotThis.tsx`, `ComingNextPanel.tsx`, `SourceStampLink.tsx`, `EveryUnavailableNotice.tsx`
- Modify: `AreaCheck.tsx` (found branch renders `AreaResult`), `ResultHeader.tsx` (place header on desktop, no map)
- Test: one `*.test.tsx` per component with behaviour

**Interfaces:**
- Consumes: Task 6's `ResultView`.
- Produces: `AreaResult(props: { view: ResultView; onOpenTopic?: (key: string) => void; openTopic?: string | null; detail?: ReactNode })`: B3 passes the panel as `detail` and fills `onOpenTopic`; until then rows are not buttons. `TopicRow` has `id="topic-<key>"` and a heading the jump row moves focus to.

Layout and words follow AreaResult, AreaResultDesktop and AreaStatesPilot (sparse and all-down frames), without the map, Compare, Set priorities, Ask about this area or Print. A count of zero reads "None to list" with no link (GLANCE-10, AREA-40). The right column's heading and line are copy-review item 3. "Google will see this postcode" sits beside the two Google links (AREA-18); every outbound link has `rel="noreferrer"`.

- [ ] **Step 1: Failing tests:** At a glance quotes NB7 1RR's counts from the view; a zero count has no link; GLANCE-08's list is the registry's `checkInPerson` per counted topic and leaves out the Family view; the jump row lists "Questions to ask", "Check in person", every shown topic in registry order, then "Not yet covered here", and choosing one focuses that heading; every stamp is a link with "↗" or plain text when `url` is null, and holds no status word or date; every outbound link has `rel` containing `noreferrer`; Coming next has no button, link or field; the all-unavailable notice links to About the data and offers no "Try again" (AREA-34).
- [ ] **Step 2: Run, see FAIL;** **Step 3: implement;** **Step 4:** `pnpm --dir frontend test`, PASS.
- [ ] **Step 5: Commit:** `feat: the area result layout (#153)`.

### Task 8: Share

**Files:**
- Create: `frontend/src/components/area/ShareButton.tsx`
- Modify: `ResultHeader.tsx`
- Test: `ShareButton.test.tsx`

**Interfaces:**
- Consumes: `shareUrl` (Task 1).
- Produces: `ShareButton(props: { postcode: string })`.

Behaviour (ShareStates board): with `navigator.share`, open the share sheet with `{ title, url }` (title: copy-review item 6, no postcode); an `AbortError` shows nothing; otherwise `navigator.clipboard.writeText(url)` and the label becomes "Link copied" in a polite live region for about 3 s with the button's width fixed; a refused copy shows "Couldn't copy. Here's the link to copy yourself" with the link in a read-only field labelled "Link", selected.

- [ ] **Step 1: Failing tests:** the share sheet gets `/area#postcode=NB1%204XY` with no topic while a topic is open; copy success shows "Link copied" then returns to "Share"; copy refusal shows the field selected and no "Link copied"; the URL has no `?`.
- [ ] **Step 2–4:** run, FAIL; implement; run, PASS (`pnpm --dir frontend exec vitest run src/components/area/ShareButton.test.tsx`).
- [ ] **Step 5: Commit:** `feat: Share on the area result (#153)`.

### Task 9: B2's scenarios, parity and records

**Files:**
- Create: `frontend/e2e/steps/area-result.steps.ts`, `frontend/e2e/parity/area-result.spec.ts`
- Modify: `frontend/e2e/in-scope.ts`, `frontend/e2e/pages.spec.ts` (`/area#sample`), `frontend/scripts/board-parity.config.mjs`, `docs/planning/status.md`

- [ ] **Step 1: Add the IDs:** AREA-07, AREA-10, AREA-11, AREA-13, AREA-14, AREA-18, AREA-21, AREA-24, AREA-26, AREA-27, AREA-31, AREA-34, AREA-39, AREA-40, AREA-41, AREA-47, GLANCE-08, GLANCE-09, GLANCE-10, SHARE-01 to SHARE-05, DISP-02, DISP-04, TOPIC-12, TOPIC-35 to TOPIC-39, TOPIC-41. If "Satellite view" was left out (Task 5), AREA-18 stays out and a `noticed` issue is opened. SHARE-01 stubs `navigator.share` with `page.addInitScript`; SHARE-02 grants clipboard permissions; SHARE-03 makes `writeText` reject. AREA-31 and AREA-34 mock the helper's answer for `NB2 2AA`. AREA-24's steps read the expected strings from `area-result.json` `display` for NB1 4XY and NB7 1RR (rule 2), plus "within 1 mile" for crime.
- [ ] **Step 2: Parity spec:** computed styles of the topic row, the stamp, At a glance's figures and counts line, the header and Share, at 390 and 1440, light and dark, with the board values measured as the board-parity design describes.
- [ ] **Step 3: Board-parity entries:** AreaResult and AreaResultDark at `/area#sample`, 390; AreaResultDesktop and its Dark twin at 1440, `informational: true` (the board's map has no counterpart this batch); AreaStatesPilot and ShareStates `informational: true` (several frames).
- [ ] **Step 4: `make frontend-e2e`, then `make check`;** expected: PASS. Pre-flight: search the specs and docs for statements this layout makes stale (the stub notes in `docs/planning/status.md`, `pages.spec.ts` comments). Update the status file: B2 open, B3 next; the copy-review items so far.
- [ ] **Step 5: Commit:** `test: the area result in the scenarios and board parity (#153)`.

---

## PR B3: topic sheets and panels

### Task 10: The topic detail view

**Files:**
- Create: `frontend/src/lib/area/topic-detail.ts`
- Test: `frontend/src/lib/area/topic-detail.test.ts`

**Interfaces:**
- Consumes: Task 6 (`ResultView`, `GapLine`, `CouncilRef`, `format.ts`), Task 5.
- Produces: `topicDetail(key: string, answer: Found, view: ResultView, registry: TopicRegistry): TopicDetailView`; `TopicDetailView = { key; name; headline: string[]; facts: FactView[]; gaps: GapLine[]; whatToDoNext: { asks: string[]; checks: string[] }; explainThis: string | null; stamps: SourceStamp[]; links: Link[] }`; `FactView = { context: FactContext; title: string; lines: string[]; level: string | null; stamp: SourceStamp }`; `FactContext = { recordId: string; topicKey: string; recordTopic: AreaRecord["topic"]; status: AreaRecord["status"]; source: SourceStamp; council: CouncilRef | null }`.

Per topic, the facts quote their records as TOPIC-04, 06, 07, 13, 18, 22, 23, 27, 31, 44, 46, 48, 50, 52 and 54 state and TopicSheets and TopicPanelFlood draw: schools with phase, type, distance and walking time, inspection date ("Inspected March 2019") and framework, no status word on the stale record; crime counts by month and category and the neighbourhood team; deprivation's one sentence; flood's link row, the counts by likelihood category and property type kept apart, the long-term link; buses "<n> an hour at 8am, <n> at midday" from `busesPerHour`, never a stop total; school admissions as a past year's facts; council tax's eight bands with the tax year and council name. `whatToDoNext.asks` are the glance questions whose record belongs to the topic; `checks` the registry's `checkInPerson`. `explainThis` is `null` for every topic (TOPIC-24 shows "Explanation not yet available").

- [ ] **Step 1: Failing tests,** one per scenario above, with the expected values written from the named records; a failed record (NB7 1RR flood by postcode) gives "Not known right now" with "This is not the same as no flood risk." and no figure (TOPIC-25); a missing field reads "Not known" (Review Focus 2); no fact line contains "chance", "likely", "safe", "low risk" or a ratio of applications to places (TOPIC-46, TOPIC-50).
- [ ] **Step 2–4:** run, FAIL; implement; run, PASS (`pnpm --dir frontend exec vitest run src/lib/area/topic-detail.test.ts`).
- [ ] **Step 5: Commit:** `feat: the topic detail view (#153)`.

### Task 11: Sheets, panels and the open topic

**Files:**
- Create in `frontend/src/components/area/`: `TopicDetail.tsx`, `TopicSheet.tsx` (phone), `TopicPanel.tsx` (desktop), `useOpenTopic.ts`
- Modify: `AreaResult.tsx` and `TopicRow.tsx` (rows become buttons; the panel replaces the right column), `AreaCheck.tsx`, `GlanceList.tsx` (each item opens its topic, GLANCE-07)
- Test: `TopicDetail.test.tsx`, `TopicSheet.test.tsx`, `useOpenTopic.test.ts`

**Interfaces:**
- Consumes: Task 10.
- Produces: `TopicDetail(props: { detail: TopicDetailView; renderFactAction?: (fact: FactContext) => ReactNode })` (the slot sits after each fact and each gap, before its stamp; summary rows and route-only rows have none: C2's hook); `useOpenTopic(fragment: Fragment): { openTopic: string | null; open(key: string): void; close(): void }` (open pushes `&topic=<key>` as a new history entry; close goes back when this page pushed it, otherwise replaces the hash; an unknown key opens nothing).

Order inside a detail (B29, without the map): title and headline, facts with their levels, gaps, What to do next, Explain this, source stamps. Phone: a bottom sheet with "Close", focus held while open. Desktop: a panel in place of the right column, focus to its heading. Both: one topic at a time, Escape closes, focus returns to the row that opened it, Back closes (TOPIC-02, TOPIC-15, TOPIC-16).

- [ ] **Step 1: Failing tests:** opening Flood sets `#postcode=NB1%204XY&topic=flood` and shows its detail; a second topic replaces the first; Escape closes and focus returns to the Flood row; a `popstate` to the fragment without `topic` closes it; the order of parts matches the list above; `renderFactAction` is called once per fact and gap with the right `FactContext` (record ID, topic, source, council) and never for the summary row or the energy certificate row; with no `renderFactAction` nothing extra renders; "Explanation not yet available" shows.
- [ ] **Step 2–4:** run, FAIL; implement; `pnpm --dir frontend test`, PASS.
- [ ] **Step 5: Commit:** `feat: topic sheets and panels, one at a time (#153)`.

### Task 12: B3's scenarios, parity and records

**Files:**
- Create: `frontend/e2e/steps/area-topics.steps.ts`, `frontend/e2e/parity/area-topics.spec.ts`
- Modify: `frontend/e2e/in-scope.ts`, `frontend/e2e/pages.spec.ts` (`/area#postcode=NB7%201RR&topic=flood`), `frontend/scripts/board-parity.config.mjs` (TopicPanelFlood at `/area#postcode=NB1%204XY&topic=flood`, 1440; TopicSheets `informational: true`), `docs/planning/status.md`

- [ ] **Step 1: Add the IDs:** GLANCE-07, TOPIC-02, TOPIC-04, TOPIC-06, TOPIC-07, TOPIC-08, TOPIC-10, TOPIC-13, TOPIC-15, TOPIC-16, TOPIC-17, TOPIC-18, TOPIC-19, TOPIC-21, TOPIC-22, TOPIC-23, TOPIC-24, TOPIC-25, TOPIC-27, TOPIC-28, TOPIC-31, TOPIC-44, TOPIC-46, TOPIC-48, TOPIC-50, TOPIC-52, TOPIC-54. The steps read every expected value from the records named in each scenario (`postcode-area.json`) and from `area-result.json`.
- [ ] **Step 2: Parity spec** for the sheet (390) and the panel (1440): heading, fact rows, What to do next, stamps.
- [ ] **Step 3: `make frontend-e2e`, then `make check`;** expected: PASS.
- [ ] **Step 4: Records:** the status file (ticket B done when merged; the out-of-scope scenarios and the spec's open items 1 to 5 listed under next steps; C1 and C2 can start on `onFound` and `renderFactAction`); the batch's copy-review list gains every new word from B1 to B3 (spec, "New words").
- [ ] **Step 5: Commit:** `test: topic sheets and panels in the scenarios (#153)`.

## Copy review

The new words are listed in the design ("New words for the end-of-batch copy review", items 1 to 10; items 9 and 10 are Task 6's table and Task 5's admissions source). Each pull request names the items it adds in its description; the founder reviews them once, at the end of the batch (WW-33).
