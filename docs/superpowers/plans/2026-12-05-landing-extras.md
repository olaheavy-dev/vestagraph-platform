# Landing extras (ticket C): Recent postcodes and Report a problem Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Recent postcodes on the landing and the result (C1), and Report a problem on each fact of a topic's detail with its API, bot check and daily counts in memory (C2).

**Architecture:** C1 is browser-only: a pure store over `localStorage` (one key, absent means off) and one `RecentPostcodes` component used under both search forms; B1's `onFound` adds entries. C2 adds two FastAPI routes under `/api/report-problem` (an ALTCHA challenge, then the report), checked against an index of the API's own records and counted in memory; the web app renders `ReportProblem` in B3's `renderFactAction` slot and solves the proof headless with `altcha/lib`.

**Tech Stack:** Next.js 16, React 19, TypeScript, Vitest with Testing Library, playwright-bdd with axe; FastAPI 0.165, pydantic-settings, structlog, pytest with httpx; `altcha` 2.5.0 (PyPI) and `altcha` 3.7.0 (npm).

**Spec:** `docs/superpowers/specs/2026-12-05-landing-extras-design.md` (founder's answers WW-33, BE-50, #484 (revised 6 Dec 2026), SE-08, SE-13, FE-37, FE-74).

## Global Constraints

- Two pull requests. **C1** `feat/recent-postcodes` (agent merge under AGENTS.md "When merging"): Tasks 1 and 2 may start from `main` at once; Task 3 needs B1 (`AreaCheck` with `onFound`, `PostcodeForm`) merged; open the pull request after B1 merges. **C2** `feat/report-a-problem` (**founder merge**: it adds the npm package, BE-50): starts after B3 merges (`TopicDetail` with `renderFactAction`, `FactContext`). C2 does not need C1.
- Pins: PyPI `altcha>=2.5.0,<2.6` (lock 2.5.0); npm `"altcha": "3.7.0"` exact. The 7-day release-age rule applies (`exclude-newer = "7 days"`, `minimumReleaseAge: 10080` strict): never add an exclude for these packages. No other new package.
- The storage key is `vestagraph.recent-postcodes`; the stored value is `{"version":1,"entries":[{"postcode":string,"addedOn":"YYYY-MM-DD"}]}`; at most 5 entries, newest first; an entry is kept while `addedOn` is on or after the same calendar day 12 months before today (local date; 29 Feb clamps to 28 Feb).
- Nothing is written to `localStorage` before "Turn on" except removing expired entries from a list that exists (RECENT-14). No Recent postcode in any request, header, log, error report, telemetry or `document.title` (RECENT-11).
- Paths are fixed (no special Cloudflare rule matches them; the existing `/api/` rule covers both): `GET /api/report-problem/challenge`, `POST /api/report-problem`.
- Report body, exactly these keys: `source`, `topic`, `recordId` (string or null), `council` (string or null), `reason`, `altcha`. No postcode, date, time, free text or client key.
- Settings (environment names): `REPORT_PROBLEM_OPEN` (bool, default false), `ALTCHA_HMAC_SECRET` (`SecretStr | None`, min length 32, default None), `REPORT_PROBLEM_LIMIT` (int > 0, default 60), `REPORT_PROBLEM_WINDOW_SECONDS` (int > 0, default 3600). Closed (503 on both routes) while `REPORT_PROBLEM_OPEN` is false or the secret is unset.
- ALTCHA challenge: `create_challenge("PBKDF2/SHA-256", 5_000, expires_at=now + 10 minutes, hmac_secret=<secret>)`.
- The day is `datetime.now(ZoneInfo("Europe/London")).date()` through an injectable clock; counts older than 90 days are dropped on each add.
- Every non-204 answer, and any thrown error, reads "Couldn't send. Try again." in the web app; offline reads the offline line.
- Words: built from the specifications and boards; proposed words go to the end-of-batch copy review (list at the end). FE-37's "Postcode, town or city" and "Search" override the boards' labels.
- `make check` before every push; pre-push review (Opus, Code Review Rules) with `code-security-reviewer` and `visual-reviewer`; `@codex review`. No agent attribution. In the founder's sandbox run the browser tests in the Playwright image (AGENTS.md "Commands").

## Review Focus

1. **Storage that throws or lies** (Safari or Firefox with site data blocked; `setItem` throwing `QuotaExceededError`; a value that is not JSON or has the wrong shape): the panel shows "unavailable" or treats the value as off, never crashes the search, never raises an error report. Pinned in Task 1 (`readRecent` with malformed values; `turnOn` when `setItem` throws) and Task 2 (component with a throwing storage).
2. **Hydration flash or mismatch:** the server cannot read storage, so the panel must not render an "off" state on the server and then jump to a list. Pinned in Task 2 (the panel renders nothing until mounted; a Vitest test that the server render of `RecentPostcodes` is empty).
3. **A report on a topic the API will refuse** (the Family view, a route-only topic, a record topic with no source key): the link would always fail. Pinned in Task 9 (`ReportProblem` renders nothing for `family-view`) and Task 5 (every record topic in the schema has a source key).
4. **Cloudflare's 429 page (from the existing `/api/` rule) is HTML, not JSON:** the client must not throw an unhandled parse error. Pinned in Task 8 (`sendReport` with a 429 HTML body gives `"failed"`).
5. **A replayed or forged proof, or one made by another server's key:** refused with 400 and nothing counted; the used-proof store never grows past the cap. Pinned in Task 7.

---

## PR C1: Recent postcodes (`feat/recent-postcodes`)

### Task 1: The Recent postcodes store

**Files:**
- Create: `frontend/src/lib/recent-postcodes.ts`
- Test: `frontend/src/lib/recent-postcodes.test.ts`

**Interfaces:**
- Produces: `type RecentEntry = { postcode: string; addedOn: string }`; `type RecentState = { kind: "off" } | { kind: "on"; entries: readonly RecentEntry[] } | { kind: "unavailable" }`; `RECENT_KEY = "vestagraph.recent-postcodes"`; `MAX_RECENT = 5`; `type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">`; `readRecent(storage: () => StorageLike, today: string): RecentState`; `turnOn(storage, today): RecentState`; `turnOff(storage): RecentState`; `clearRecent(storage, today): RecentState`; `addRecent(storage, postcode: string, today: string): RecentState`; `keptSince(today: string): string` (the earliest kept `addedOn`); `localToday(now?: Date): string`. `storage` is a function so that reaching `window.localStorage` itself may throw inside the store's `try`.

- [ ] **Step 1: Write the failing tests** (expected values worked by hand from the constraints, not from the code): key absent → `off`, and no `setItem` call; a getter that throws → `unavailable`; a value `"not json"` or `{"version":2}` → `off` and the bad key is left alone (never written before consent); `turnOn` writes `{"version":1,"entries":[]}` and returns `on` with no entries (RECENT-03); `turnOn` when `setItem` throws, or when the read-back differs, → `unavailable` and `removeItem` was attempted; `addRecent` while off writes nothing (RECENT-01); adding NB1 4XY, NB7 1RR, then NB1 4XY gives `[NB1 4XY, NB7 1RR]` (RECENT-05); adding six different postcodes keeps the last five, newest first; `keptSince("2026-12-05")` is `"2025-12-05"`, `keptSince("2028-02-29")` is `"2027-02-28"`; with today `2026-12-05`, an entry with `addedOn` `2025-12-04` is dropped on read and the stored value rewritten without it, `2025-12-05` is kept (RECENT-14); `clearRecent` leaves the key with no entries (RECENT-08); `turnOff` removes the key (RECENT-09); `localToday(new Date(2026, 11, 5, 23, 30))` is `"2026-12-05"`.
- [ ] **Step 2: Run to verify it fails.** Run: `pnpm --dir frontend exec vitest run src/lib/recent-postcodes.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** the functions in `frontend/src/lib/recent-postcodes.ts`. Every storage access is inside `try`; a shape check accepts only `version` 1 and entries whose `postcode` passes `isCompletePostcode` (`@/lib/postcode`) and whose `addedOn` matches `^\d{4}-\d{2}-\d{2}$`.
- [ ] **Step 4: Run to verify it passes.** Same command. Expected: PASS.
- [ ] **Step 5: Commit:** `feat: the Recent postcodes store, browser only (LAND-22)`.

### Task 2: The Recent postcodes panel on the landing

**Files:**
- Create: `frontend/src/components/recent/RecentPostcodes.tsx`, `frontend/src/components/recent/useRecentPostcodes.ts`
- Modify: `frontend/src/components/landing/SearchBox.tsx` (the panel under the "England only for now" line)
- Test: `frontend/src/components/recent/RecentPostcodes.test.tsx`

**Interfaces:**
- Consumes: Task 1.
- Produces: `useRecentPostcodes(options?: { storage?: () => StorageLike; today?: () => string }): { state: RecentState | null; turnOn(): void; turnOff(): void; clear(): void; add(postcode: string): void; cleared: boolean }` (`state` is `null` until mounted); `RecentPostcodes(props: { recent: ReturnType<typeof useRecentPostcodes> })`. Task 3 passes `add` to `onFound`.

States and words (RecentPostcodes board; RECENT-02 to RECENT-10): off: "Remember postcodes on this device", "Nothing is kept while this is off.", the consent text of RECENT-02, "Turn on"; on and empty: "On. Postcodes are kept until you clear them, at most 12 months, and only on this device.", "Nothing is kept yet. Postcodes you check from now on are listed here.", "Turn off"; on with entries: a list (`role="list"`) of links `/area#postcode=<encodeURIComponent>` named "Open the result for <postcode>", then "Clear" and "Turn off"; cleared: "Cleared. The list of postcodes is deleted from this device." and "Still on, with nothing kept."; unavailable: the RECENT-10 line and "You can still check postcodes.". Buttons and links at least 44 px tall.

- [ ] **Step 1: Write the failing tests:** the server render (`renderToString`) of the panel is empty (Review Focus 2); after mount with no key, the off words and "Turn on" show and `setItem` was never called (LAND-22); "Turn on" shows the on-and-empty words (RECENT-03, RECENT-04); with two entries the links read `NB7 1RR`, `NB1 4XY` in that order with `href` `/area#postcode=NB7%201RR` (LAND-23); "Clear" shows the cleared lines and "Turn off" (RECENT-08); "Turn off" returns to the off words (RECENT-09); a storage getter that throws shows the unavailable lines and no list (LAND-24); the landing's search box is still the first focusable control (LAND-22).
- [ ] **Step 2: Run to verify it fails.** `pnpm --dir frontend exec vitest run src/components/recent`. Expected: FAIL.
- [ ] **Step 3: Implement** the hook (reads in `useEffect`; date from `localToday`) and the component; add it to `SearchBox.tsx`. The landing's `client-bundle.test.ts` must still pass.
- [ ] **Step 4: Run to verify it passes,** then `pnpm --dir frontend exec vitest run src/components/landing`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat: Recent postcodes under the landing search box (LAND-22 to LAND-24)`.

### Task 3: Recent postcodes on the result (after B1)

**Files:**
- Modify: `frontend/src/components/area/AreaCheck.tsx` (one `useRecentPostcodes()`; `onFound={recent.add}`; the panel under `PostcodeForm`), `frontend/src/app/(site)/area/page.tsx` only if `AreaCheck`'s props change
- Test: `frontend/src/components/area/AreaCheck.recent.test.tsx`

**Interfaces:**
- Consumes: B1's `AreaCheck(props: { registry; samples; onFound? })`, `useAreaCheck(fragment, samples, onFound?)`; Task 2.

- [ ] **Step 1: Write the failing tests:** with the setting on, `#sample` (NB1 4XY) adds `NB1 4XY` once; a not-found answer (`NB9 9ZZ`) adds nothing (RECENT-07); with the setting off nothing is written (RECENT-01); the panel renders under the "Check another postcode" form; choosing a listed postcode while on `/area` changes the hash and shows that result without a full reload (RECENT-06; if B1 does not re-read the fragment on `hashchange`, add that to `useAreaCheck` with its own test).
- [ ] **Step 2: Run, FAIL;** **Step 3: implement;** **Step 4: run, PASS** (`pnpm --dir frontend exec vitest run src/components/area`).
- [ ] **Step 5: Commit:** `feat: Recent postcodes on the result, added on a found check (RECENT-07)`.

### Task 4: C1's scenarios and records

**Files:**
- Create: `frontend/e2e/steps/recent-postcodes.steps.ts`
- Modify: `frontend/e2e/in-scope.ts` (IN_SCOPE and IMPLEMENTED: LAND-22 to LAND-24, RECENT-01 to RECENT-14), `frontend/playwright.config.ts` (if `pilot/area-share.feature` is not already listed by B1), `frontend/e2e/pages.spec.ts` (axe on `/` with the setting on and a list), `docs/specs/pilot/area-share.feature` (RECENT-07: a comment that compare's part waits for the compare ticket), `docs/planning/status.md`

- [ ] **Step 1: Write the steps.** Seed storage with `page.addInitScript` only for "has turned on" givens; "storage blocked" replaces `localStorage` with a getter that throws in an init script. RECENT-11 records every request (B1's `areaApi.calls` plus `page.on("request")`) and asserts no URL, header or body holds a listed postcode other than the one being checked, in the body. RECENT-14 seeds an entry dated 13 months before the test's clock (`page.clock.setFixedTime`). RECENT-12: "Remember councils on this device" is not built; the step asserts the Recent postcodes key is the only Vestagraph key after turning it on and off.
- [ ] **Step 2: Run** `make frontend-e2e` (sandbox: the Playwright image command in AGENTS.md). Expected: the new scenarios PASS and every earlier scenario still PASSES.
- [ ] **Step 3: Status file:** C1 done or in review; the copy-review words added to the batch list.
- [ ] **Step 4: `make check`,** pre-push review, push, open the pull request with the `pr` skill ("How it works": the one key; "Concepts to learn": [Web Storage API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API), [React useSyncExternalStore or useEffect](https://react.dev/reference/react/useEffect), [ICO: cookies and similar technologies](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guide-to-pecr/cookies-and-similar-technologies/)).
- [ ] **Step 5: Commit:** `test: Recent postcodes scenarios (LAND-22 to LAND-24, RECENT-01 to RECENT-14)`.

---

## PR C2: Report a problem (`feat/report-a-problem`, founder merge)

### Task 5: The data contract

**Files:**
- Create: `packages/fixtures/schema/record-sources.schema.json`, `packages/fixtures/reference/record-sources.json`
- Modify: `packages/fixtures/schema/problem-report-counts.schema.json` (`areaCount.required` without `localAuthority`; its description: absent when our data holds no council code, never guessed), `packages/fixtures/reference/README.md`, `frontend/scripts/generate-types.mjs` (a fifth data copy, `record-sources.json`), `Makefile` and `AGENTS.md` ("four data copies" → "five"), `docs/specs/pilot/report-a-problem.feature` (REPORT-19, REPORT-20, REPORT-31 as the design's "Specification changes")
- Test: `packages/vestagraph-fixture-validator/tests/` (or the fixture test that holds the counts checks): `test_record_sources_cover_every_record_topic`, `test_problem_report_counts_area_count_without_council_is_valid`

**Interfaces:**
- Produces: `record-sources.json` = `{ "$schema": "../schema/record-sources.schema.json", "sources": { <record topic>: <source key> } }`; the web app's copy at `frontend/src/lib/generated/record-sources.json`.

The table (inputs, each from the record's own `source.label` in `postcode-area.json`): transport-stop naptan; bus-departures bus-open-data-service; amenity openstreetmap; school get-information-about-schools; school-inspection ofsted; school-demand council-school-admissions; planning planning-data-platform; flood-risk-postcode environment-agency; crime police-uk; sold-price hm-land-registry; broadband-coverage ofcom; air-quality defra-air-quality; radon bgs-ukhsa-radon; council-tax mhclg-council-tax; affordability ons-affordability; council-rent ons-private-rents; deprivation-rank indices-of-deprivation; transport-connectivity dft-transport-connectivity; green-space natural-england.

- [ ] **Step 1: Failing tests:** the keys of `sources` equal the record-topic enum of `postcode-area.schema.json` and each value is in the counts schema's `source` enum (Review Focus 3); an `areaCount` without `localAuthority` validates and a `factCount` without it does not; the sample counts still validate.
- [ ] **Step 2: Run** `uv run --locked pytest -k "record_sources or area_count_without_council"`. Expected: FAIL.
- [ ] **Step 3: Implement** the schema, the file and the schema change; `make generate` (writes the fifth copy); `make validate`.
- [ ] **Step 4: Run** the same tests and `make validate generated-check`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat: record sources table and counts without a council (REPORT-20, REPORT-31)`.

### Task 6: The record index, the counts and the cap (pure)

**Files:**
- Create: `packages/vestagraph-api/src/vestagraph_api/report_store.py`
- Test: `packages/vestagraph-api/tests/test_api_report_store.py`

**Interfaces:**
- Consumes: `vestagraph_area.records` (`Registry`, `PostcodeArea`, `records_of`), Task 5's file.
- Produces: `Reason = Literal["wrong", "out-of-date", "missing-something"]`; `@dataclass(frozen=True) ReportKey(source: str, topic: str, record_id: str | None, council: str | None)`; `build_index(registry: Registry, area: PostcodeArea, sources: Mapping[str, str]) -> frozenset[ReportKey]` (English postcodes, counted topics only, every status; council = the postcode's council-rent record `value.councilCode`, else None); `read_record_sources(path: Path) -> dict[str, str]`; `class ReportCounts(clock: Callable[[], date])` with `add(key: ReportKey, reason: Reason) -> None`, `export() -> list[dict[str, object]]` (schema shape, `localAuthority` left out when None), `take_finished_days() -> list[dict[str, object]]`; `class OverallCap(limit: int, window_seconds: int, clock: Callable[[], float])` with `allow() -> bool` (records the attempt when allowed); `class UsedProofs(clock: Callable[[], float])` with `use(signature: str, expires_at: float) -> bool` (False when seen and not expired; drops expired entries).

- [ ] **Step 1: Failing tests** (expected keys written from the records named): the index holds `("naptan", "getting-around", None, "E06999001")` and `("openstreetmap", "places-of-worship", None, "E06999001")`; it holds `("hm-land-registry", "sold-nearby", None, None)` (NB7 1RR's gap record `NB7-1RR-AREA-SOLD-PRICE-1`, REPORT-10, REPORT-11); it holds no key with topic `family-view` and none for the Welsh test postcode; no key has a `record_id` (#349). Counts: two adds of one key on 2026-12-05 export one count of 2 (REPORT-27); the same key on 2026-12-06 is a second count; a count dated 91 days before the clock is gone after the next add, 90 days is kept (REPORT-28); `export()` validates against `problem-report-counts.schema.json` (`retentionDays` 90) with `jsonschema`, and holds no `postcode`, `time`, `comment`, `clientKey`, `ipAddress`, `reportId` or `userId` (REPORT-25 to REPORT-27); `take_finished_days()` returns the earlier day's counts once. Cap: limit 3 → three `allow()` True, the fourth False, True again after the window. Proofs: the same signature twice → True then False; after expiry the store is empty.
- [ ] **Step 2: Run** `uv run --locked pytest packages/vestagraph-api/tests/test_api_report_store.py`. Expected: FAIL.
- [ ] **Step 3: Implement** in `report_store.py`; no I/O except `read_record_sources`.
- [ ] **Step 4: Run.** Expected: PASS. Then `uv run --locked mypy` on the package.
- [ ] **Step 5: Commit:** `feat: the report index, daily counts and overall cap, in memory (BE-50)`.

### Task 7: The two routes, ALTCHA and the settings

**Files:**
- Create: `packages/vestagraph-api/src/vestagraph_api/report_problem.py`, `frontend/src/lib/report/altcha-vector.test-data.json` (the shared test vector)
- Modify: `settings.py` (the four settings), `main.py` (lifespan builds the index, `ReportCounts`, `OverallCap`, `UsedProofs` on `app.state.reports`; logs `problem_report_counts` for `take_finished_days()` and on shutdown; includes the router), `packages/vestagraph-api/pyproject.toml` (`uv add --package vestagraph-api "altcha>=2.5.0,<2.6"`), `uv.lock`, `packages/vestagraph-api/openapi.json` and `frontend/src/lib/api/schema.d.ts` (`make generate`)
- Test: `packages/vestagraph-api/tests/test_api_report_problem.py`

**Interfaces:**
- Consumes: Task 6.
- Produces: `ReportRequest(BaseModel)`: `source: SourceKey` (Literal of the counts schema's sources), `topic: TopicKey` (Literal of its counted topics), `recordId: str | None` (pattern and max length 32 of `factRecordId`), `council: str | None` (the counts schema's `localAuthority`: pattern `^[EWSN]0[0-9]{7}$` and not `^[EWSN]0[01]`, so a neighbourhood or output-area code is refused), `reason: Reason`, `altcha: str` (max length 4096), `model_config = ConfigDict(extra="forbid")`. Route class `ClosedUntilReportsOpen` (as `area.ClosedUntilOpen`: 503 "Not available yet" before the body is read). `GET /api/report-problem/challenge` → `Challenge.to_dict()`; `POST /api/report-problem` → 204; documented responses 400, 422, 429 (with `Retry-After` = the window), 503 in the problem shape of `problems.py`.

The vector: a challenge made once with `create_challenge("PBKDF2/SHA-256", 10, hmac_secret="test-only-secret-not-for-production-0001")` (no expiry), solved with `solve_challenge`, saved as `{ "secret", "challenge", "solution", "payload" }`; its docstring in the test names the command used.

- [ ] **Step 1: Failing tests:** closed by default: both routes 503 and the body is not read; open with no secret: 503; the challenge has `parameters.algorithm` `PBKDF2/SHA-256`, `parameters.cost` 5000, an `expiresAt` 600 s ahead (frozen clock) and a `signature`; a valid report (a fresh challenge solved in the test with `solve_challenge`) for `naptan`/`getting-around`/`E06999001`/`out-of-date` → 204 and `export()` holds that count (REPORT-13, REPORT-21's area shape); the same payload again → 400 (Review Focus 5); a payload signed with another secret → 400; an expired challenge → 400; `council: null` for `hm-land-registry`/`sold-nearby`/`missing-something` → 204 (REPORT-11); `getting-around` with `source` `ofcom` → 400 (REPORT-31); `recordId: "490000077E"` → 400 (no record carries it, #349); `topic` `family-view`, an unknown reason, an extra key `postcode`, a `council` `E01999011` → 422 whose body holds none of the sent values; the cap at 2 → the third verified report 429 with `Retry-After`, a report that fails the bot check does not use the cap; the access log line of a report holds the path and status only, no body value; nothing is logged for a refused report; the vector's `payload` verifies with `verify_solution(payload, secret)`; `take_finished_days()` output is logged once as `problem_report_counts` when the day changes; `openapi.json` lists both paths.
- [ ] **Step 2: Run** `uv run --locked pytest packages/vestagraph-api/tests/test_api_report_problem.py`. Expected: FAIL.
- [ ] **Step 3: Implement** `report_problem.py` with the check order of the design (closed, schema, cap, bot check, proof unused, record exists, count). The route is `async def`; the store has no `await` between read and write.
- [ ] **Step 4: Run** the tests, then `make generate` and `make generated-check`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat: Report a problem API with ALTCHA, record check and overall cap (BE-50, REPORT-31)`.

### Task 8: The web app's report client

**Files:**
- Create: `frontend/src/lib/report/report-body.ts`, `frontend/src/lib/report/bot-check.ts`, `frontend/src/lib/report/send-report.ts`
- Modify: `frontend/package.json`, `frontend/pnpm-lock.yaml` (`pnpm --dir frontend add altcha@3.7.0`)
- Test: `frontend/src/lib/report/report-body.test.ts`, `bot-check.test.ts`, `send-report.test.ts`

**Interfaces:**
- Consumes: B3's `FactContext` (`recordId`, `topicKey`, `recordTopic`, `status`, `source`, `council`); `api` from `@/lib/api/browser`; the generated `record-sources.json`.
- Produces: `type Reason = "wrong" | "out-of-date" | "missing-something"`; `reportable(fact: FactContext, registry: TopicRegistry): boolean` (counted topic and a known source key); `reportBody(fact: FactContext, reason: Reason, altcha: string): ReportRequest` (from `components["schemas"]`; `recordId` always null, `council` = `fact.council?.code ?? null`); `solveBotCheck(signal: AbortSignal, fetchChallenge?: () => Promise<Challenge>): Promise<string>` (`solveChallenge({ challenge, deriveKey: pbkdf2.deriveKey, controller })` from `altcha/lib`; returns base64 of `JSON.stringify({ challenge: { parameters, signature }, solution })`); `sendReport(fact, reason, options: { signal; online: () => boolean; client?; solve? }): Promise<"sent" | "failed" | "offline">`.

- [ ] **Step 1: Failing tests:** `reportBody` for an NB1 4XY stop fact is exactly `{ source: "naptan", topic: "getting-around", recordId: null, council: "E06999001", reason: "out-of-date", altcha }` and has no other key (REPORT-20); for NB7 1RR's sold-price gap `council` is null; `reportable` is false for `family-view`; the vector: solving `vector.challenge` gives `vector.solution.counter` and `derivedKey`, and the encoded payload decodes to the same object as `vector.payload`; `sendReport`: 204 → `"sent"`; 400, 422, 429 with an HTML body (Review Focus 4), 503, 500, a thrown `TypeError` while online → `"failed"`; `online()` false → `"offline"` and no request; the request URL is `/api/report-problem` with no query string.
- [ ] **Step 2: Run** `pnpm --dir frontend exec vitest run src/lib/report`. Expected: FAIL.
- [ ] **Step 3: Implement.** If `altcha/lib` pulls `hash-wasm` into the client bundle, report the size in the pull request (design, "left to the builder").
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit:** `feat: the report client with a headless ALTCHA check (REPORT-13, REPORT-20)`.

### Task 9: The Report a problem control

**Files:**
- Create: `frontend/src/components/report/ReportProblem.tsx`, `frontend/src/components/report/ReportedFacts.tsx`
- Modify: `frontend/src/components/area/AreaCheck.tsx` (wraps the result in `ReportedFactsProvider`; passes `renderFactAction` to `TopicDetail`)
- Test: `frontend/src/components/report/ReportProblem.test.tsx`

**Interfaces:**
- Consumes: Task 8; B3's `TopicDetail(props: { detail; renderFactAction? })`; B1's `useOnline()`.
- Produces: `ReportedFactsProvider`, `useReportedFacts(): { has(key: string): boolean; add(key: string): void }` (React state only, key `${topicKey}|${recordId}`); `ReportProblem(props: { fact: FactContext; factTitle: string; registry: TopicRegistry; send?: typeof sendReport })` (renders nothing when `reportable` is false).

States (ReportProblem board): link "Report a problem" (a button, accessible name "Report a problem with <factTitle>"); choices with the heading "What's wrong with this fact?", "Wrong", "Out of date", "Missing something", "Cancel"; sending (the chosen button disabled, `aria-busy`); sent: "Reported" and "Thanks. We count reports for each fact to see what needs checking. We can't reply." in `role="status"`; failed: "Couldn't send. Try again." with the link back; offline: "You're offline. Try again when you're back online.". Controls at least 44 px.

- [ ] **Step 1: Failing tests:** the link opens the choices and sends nothing (REPORT-12); no text field exists; Cancel and Escape close and focus returns to the link (REPORT-14); "Out of date" calls `send` with `"out-of-date"` (REPORT-13); `"sent"` shows the status words, and after unmounting and remounting under the same provider the fact shows "Reported" (REPORT-15, REPORT-16); nothing is written to `localStorage`, `sessionStorage` or `document.cookie` (REPORT-16); `"failed"` shows the failed line and the link can be chosen again (REPORT-17, REPORT-19); `"offline"` shows the offline line (REPORT-18); a `family-view` fact renders nothing (Review Focus 3); no words "verified", "checked", "fixed" or a count appear (REPORT-15, REPORT-29).
- [ ] **Step 2: Run** `pnpm --dir frontend exec vitest run src/components/report`. Expected: FAIL.
- [ ] **Step 3: Implement** and wire it into `AreaCheck`.
- [ ] **Step 4: Run** it and `src/components/area`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat: Report a problem on each fact of a topic's detail (REPORT-01, REPORT-12 to REPORT-19)`.

### Task 10: C2's scenarios, references and records

**Files:**
- Create: `frontend/e2e/support/report-api.ts` (fixture `reportApi`, added to `test` in `fixtures.ts`), `frontend/e2e/steps/report-a-problem.steps.ts`
- Modify: `frontend/e2e/in-scope.ts` (REPORT-01, REPORT-06, REPORT-11 to REPORT-20, REPORT-29 to REPORT-31), `frontend/playwright.config.ts` (`pilot/report-a-problem.feature`), `frontend/e2e/pages.spec.ts` (axe on an open choices state), `docs/references/third-party.md`, `docs/decisions/README.md` (BE-50), decision 0069 (if merged; otherwise D1's branch), `docs/planning/status.md`

- [ ] **Step 1: Mocking.** `reportApi` routes `**/api/report-problem/challenge` (answers `vector.challenge`, cost 10, so solving is fast) and `**/api/report-problem`; it **fails the test** on an unexpected call and records method, URL and body. Steps set `reportApi.answer(status, body?, { contentType? })`. REPORT-19 answers 429 with an HTML body (Cloudflare's edge). REPORT-18 uses `context.setOffline(true)`. REPORT-20 asserts the recorded body's keys and that no URL, header or body holds "NB1 4XY". REPORT-31 is `@ui`: a 400 reads exactly as REPORT-17. REPORT-30 runs the keyboard path at 390 px and 1440 px, light and dark.
- [ ] **Step 2: Run** `make frontend-e2e` (sandbox: Playwright image). Expected: the new scenarios PASS, all earlier ones still PASS.
- [ ] **Step 3: Third-party rows** in `docs/references/third-party.md`: "ALTCHA (Python, `altcha`) | Proof-of-work bot check on our own server: challenges and verification for Report a problem | 2 (2.5.0; MIT; v2 protocol, `create_challenge` and `verify_solution`) | BE-42, BE-50 | [altcha-lib-py](https://github.com/altcha-org/altcha-lib-py), [ALTCHA docs](https://altcha.org/docs/)"; "ALTCHA (npm, `altcha`) | Solves the bot check in the browser, headless through `altcha/lib` (no widget element) | 3 (3.7.0; MIT; brings `hash-wasm`, MIT) | BE-50 | [altcha](https://github.com/altcha-org/altcha), [ALTCHA docs](https://altcha.org/docs/)".
- [ ] **Step 4: Records.** BE-50 gains a dated note recording both decisions: *5 Dec 2026 (#484, prompt window: "Cloudflare rule (Recommended)"): 20 reports per 10 minutes per IP address as a Cloudflare rate-limiting rule on `POST /api/report-problem`. Revised 6 Dec 2026 (prompt window: "Free: existing rule + bot check (Recommended)", over the Cloudflare Pro plan and a hashed address in the app): Cloudflare's free plan allows 1 rate-limiting rule with a 10-second period (https://developers.cloudflare.com/waf/rate-limiting-rules/, read 6 Dec 2026), already used for `/api/` (60 requests per 10 seconds per IP), which already covers `/api/report-problem`; per-person limiting is that rule plus the ALTCHA bot check on every report. The API never sees the address (D9) and adds an overall cap of 60 reports an hour (agent's call, `REPORT_PROBLEM_LIMIT`).* Decision 0069's Assessment 3 note: the per-IP limit for reports is the existing `/api/` edge rule, not a new rule (#484, revised 6 Dec 2026), and the cap is 60 an hour; the counts are also written to the API's log once a day (agent's call 6). #484 is already closed; do not close it again. Request no Cloudflare rule. The infrastructure service request is the existing infra #185, which now needs only `ALTCHA_HMAC_SECRET`; link it in the status file as a go-live dependency.
- [ ] **Step 5: Status file:** C2 in review (founder merge); founder to-dos: merge C2, merge the infrastructure change (the `ALTCHA_HMAC_SECRET` request, infra #185), set `REPORT_PROBLEM_OPEN` after D2.
- [ ] **Step 6: `make check`,** pre-push review, push, pull request with the `pr` skill ("How it works": the two calls, the checks in order, counts in memory; "Concepts to learn": [FastAPI additional responses](https://fastapi.tiangolo.com/advanced/additional-responses/), [proof of work in ALTCHA](https://altcha.org/docs/), [Web Crypto PBKDF2](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey), [Cloudflare rate limiting rules](https://developers.cloudflare.com/waf/rate-limiting-rules/)).
- [ ] **Step 7: Commit:** `test: Report a problem scenarios and records (REPORT-01 to REPORT-31, BE-50)`.

---

## Words for the end-of-batch copy review

Proposed (WW-33): RECENT-02's consent text and "Nothing is kept while this is off."; "On. Postcodes are kept until you clear them, at most 12 months, and only on this device."; "Nothing is kept yet. Postcodes you check from now on are listed here."; "Cleared. The list of postcodes is deleted from this device."; "Still on, with nothing kept."; "This can't be turned on here: your browser isn't allowing Vestagraph to keep anything on this device."; "You can still check postcodes."; "Open the result for <postcode>" (accessible name); "What's wrong with this fact?"; "Cancel"; "Reported"; "Thanks. We count reports for each fact to see what needs checking. We can't reply."; "Couldn't send. Try again."; "You're offline. Try again when you're back online."; "Report a problem with <fact>" (accessible name).

## Scenario map

| Scenario | Task (test) |
|---|---|
| LAND-22 to LAND-24 | 2 (`RecentPostcodes.test.tsx`), 4 (e2e) |
| RECENT-01 to RECENT-05, RECENT-08 to RECENT-10, RECENT-14 | 1 (store), 2 (panel), 4 (e2e) |
| RECENT-06, RECENT-07 | 3 (`AreaCheck.recent.test.tsx`), 4 (e2e); compare out |
| RECENT-11 to RECENT-13 | 4 (e2e) |
| REPORT-01, REPORT-06, REPORT-11 to REPORT-19, REPORT-30 | 9 (`ReportProblem.test.tsx`), 10 (e2e) |
| REPORT-20, REPORT-31 | 7 (pytest), 8 (`report-body.test.ts`), 10 (e2e) |
| REPORT-10, REPORT-21 to REPORT-28 | existing pytest-bdd data scenarios; 6 (store export shapes) |
| REPORT-29 | 9 (no count words), 10 (e2e) |
| REPORT-02 to REPORT-05, REPORT-07 to REPORT-09 | out (design, non-goals) |
