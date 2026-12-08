# Landing extras, ticket C: Recent postcodes and Report a problem (design)

Date: 5 Dec 2026. Size: a project, two pull requests. Status: **draft for the founder** (batch 1, WW-33: the questions were asked in one round before planning; the answers below are fixed). Plan: [`2026-12-05-landing-extras.md`](../plans/2026-12-05-landing-extras.md). It attaches to ticket B, the Check an area result page ([design](2026-12-05-area-result-design.md), [plan](../plans/2026-12-05-area-result.md)): B1 raises `onFound(postcode)`, B3 gives each fact and gap in a topic's detail a `renderFactAction(fact)` slot.

## Intent and why

Two small features from the pilot design batch (PD-21) that the founder put in batch 1:

- **C1, Recent postcodes:** a visitor who checks several postcodes can open them again without retyping. It keeps a short list **only in the visitor's browser**, and only after they turn it on, because storing a browsing history on a device needs consent (PECR, decision 0014). It sits under the search box on the landing and under the "Check another postcode" form on the result.
- **C2, Report a problem:** a visitor can say a fact looks wrong, out of date or missing, without giving anything about themselves. The API counts reports per fact, per reason, per day, never per person. This tells the founder which data to check first.

## The picture

```mermaid
flowchart LR
    subgraph Browser
        L["Landing: SearchBox<br/>+ RecentPostcodes"] -->|"/area#postcode=…"| R["Result: AreaCheck (B)<br/>+ RecentPostcodes"]
        R -- "onFound(postcode)" --> S[("localStorage<br/>vestagraph.recent-postcodes<br/>only while on")]
        L -. reads .-> S
        R -- "renderFactAction(fact)" --> RP["ReportProblem<br/>(choices, bot check)"]
    end
    RP -- "1. GET /api/report-problem/challenge" --> API
    RP -- "2. POST /api/report-problem<br/>{source, topic, recordId, council, reason, altcha}" --> CF["Cloudflare<br/>existing /api/ rule:<br/>60 per 10 s per IP"] --> API["API (FastAPI)<br/>bot check, record check,<br/>overall cap, counts in memory"]
```

The postcode list never leaves the browser. A report never holds the postcode.

## The founder's choices (quoted)

- **Batch and process (WW-33, 5 Dec 2026):** "We will plan tickets in bulk you will ask for clarifications and any approvals before hand then you just go on and work"; copy review "One batch at the end (Recommended)"; undecided items "Park it, carry on (Recommended)"; merging "Yes, per the rules (Recommended)".
- **Report a problem in batch 1 (BE-50, 5 Dec 2026):** "Build now, counts in memory" (over the agent's recommendation to park it until group B). By that option's wording the founder also approved the npm `altcha` widget; the Python `altcha` package is already approved (BE-42: "ALTCHA, self-hosted (Recommended)"). The pull request that adds the npm package is a founder merge.
- **The check that a reported fact was shown (REPORT-31, BE-50):** "Record exists in our data (Recommended)", over signed fact keys: the server accepts a report only when its source, topic, record and council exist together in its own data.
- **The per-IP limit (#484):** two decisions, in order. **5 Dec 2026:** "Cloudflare rule (Recommended)": a Cloudflare rule of 20 reports per 10 minutes per IP address on `POST /api/report-problem`, as an infrastructure service request. **6 Dec 2026 (revised, prompt window):** "Free: existing rule + bot check (Recommended)", over the Cloudflare Pro plan and a hashed address in the app. Reason: Cloudflare's free plan allows 1 rate-limiting rule with a 10-second period ([Cloudflare rate limiting rules](https://developers.cloudflare.com/waf/rate-limiting-rules/), read 6 Dec 2026), and that rule is already used for `/api/` (60 requests per 10 seconds per IP), which already covers `/api/report-problem`. So there is no new Cloudflare rule, and #484 is closed. Per-person limiting is that existing edge rule plus the ALTCHA bot check on every report. The API never sees the IP address (infrastructure decision D9) and keeps an overall cap (60 an hour, `REPORT_PROBLEM_LIMIT`) as defence in depth.
- **Recent postcodes (SE-08, 19 Nov 2026):** "12 months, like councils (Recommended)": entries older than 12 months are dropped.
- **Report a problem's reasons and places (FE-74, 19 Nov 2026):** "Pick a reason (Recommended)" and "Also City Explorer".
- **Search labels (FE-37):** the built box reads "Postcode, town or city" with the button "Search"; these override the board's older "Postcode" and "Check".
- **Privacy notice scope (SE-13, 5 Dec 2026):** "Only what's live; add as features open (Recommended)": each feature's section is added when it goes live (ticket D2 writes them).

## Goals

1. **C1:** LAND-22 to LAND-24 and RECENT-01 to RECENT-06, RECENT-07 (check and shared link), RECENT-08 to RECENT-14, on the landing and on the result's "Check another postcode" form.
2. **C2:** REPORT-01, REPORT-06, REPORT-10 to REPORT-22 and REPORT-24 to REPORT-31 on the area result's topic details; a new API endpoint pair with the ALTCHA bot check, the record-exists check, an overall cap and daily counts in memory.
3. The contract (`openapi.json`, the web app's `schema.d.ts`) regenerated by `make generate`; every new package row in `docs/references/third-party.md`.

## Non-goals

- Compare (RECENT-07's compare part, REPORT-02), City Explorer (REPORT-03, REPORT-04, REPORT-23's figure counts on a page), the chat (REPORT-05, REPORT-08), the ChatGPT and Claude widget (REPORT-09), the energy certificate page (REPORT-07; still a stub). Each comes with its own ticket.
- A database for the counts (group B, Neon). Until then the counts are lost on a restart (BE-50).
- A page or route that shows the counts (REPORT-29: internal only; an authenticated read-out comes with the database).
- A per-IP limit inside the API (#484: the existing Cloudflare `/api/` rule and the bot check cover it).
- Writing the Privacy notice sections (ticket D2).

**Anti-goals:** nothing written to the device before "Turn on"; no postcode, IP address, time of day, free text or client key in a report or a count; no Recent postcode in any request, log, error report or analytics event; no "verified", "checked" or "fixed" wording after a report.

## Constraints

- AGENTS.md rules 1, 2 (no figures typed), 4, 5, 7 and the Code Review Rules. Tests first for the 12-month cut-off, the 5-entry list and the count keys.
- Decision 0014 and RECENT-11: the postcode travels in a request body or after `#` only; Recent postcodes is never sent.
- The 7-day release-age rule: `exclude-newer = "7 days"` (uv) and `minimumReleaseAge: 10080` (pnpm, strict) refuse any version younger than 7 days.
- C2 changes no rule table, so it is a founder merge only because of the npm package (BE-50).
- The web app's Content-Security-Policy has no `worker-src` and no `blob:` scripts (`frontend/src/lib/csp.ts`), so a bot check that starts blob workers would be blocked.

## Pinned versions (checked 5 Dec 2026)

| Package | Pin | Released | Why this one |
|---|---|---|---|
| `altcha` (PyPI, MIT) | `altcha>=2.5.0,<2.6` in `packages/vestagraph-api/pyproject.toml`; the lock holds 2.5.0 | 21 Nov 2026 | Newest, 14 days old. Its default API is the v2 proof of work: `create_challenge(algorithm, cost, *, expires_at, hmac_secret, …) -> Challenge` and `verify_solution(payload, hmac_secret) -> VerifySolutionResult` (`verified`, `expired`, `invalid_signature`, `invalid_solution`). Source: [altcha-lib-py](https://github.com/altcha-org/altcha-lib-py) README and the 2.5.0 wheel's `altcha/v2.py`. |
| `altcha` (npm, MIT; depends on `hash-wasm` ^4.12, MIT) | `"altcha": "3.7.0"` (exact, as every web dependency) | 20 Nov 2026 | 3.8.0 (2 Dec 2026) is younger than 7 days, so pnpm refuses it. 3.x speaks the same v2 protocol. Source: [altcha widget](https://github.com/altcha-org/altcha) README in the 3.7.0 package and its `dist/lib/index.d.ts`. |

Dependabot may propose 3.8.0 after 9 Dec 2026; it is a minor bump of a non-`0.x` package, so it merges on green checks.

## How it works

### C1, Recent postcodes

- **One storage key**, `vestagraph.recent-postcodes`, holds `{ "version": 1, "entries": [{ "postcode": "NB1 4XY", "addedOn": "2026-12-05" }] }`. Key present means on; key absent means off. So "Turn off" is one `removeItem`, and nothing remains to show the setting was ever on (RECENT-09).
- **Page load reads only:** `localStorage.getItem` inside `try`. If reading throws, the state is "unavailable" (RECENT-10). Nothing is written on load, except dropping entries older than 12 months from a list that already exists (RECENT-14, which asks for that).
- **"Turn on"** writes the empty list and reads it back. If either step throws or the read-back differs, the state is "unavailable" and nothing is left behind.
- **Adding:** B's `onFound(postcode)` calls `addRecent(postcode)`. It does nothing while off. While on, it puts the postcode first, removes an older copy, keeps 5, stamps today's local date. Not found, not covered, closed and failed checks never call `onFound` (B), so they are never added (RECENT-07).
- **Both places** (landing and result) use one `RecentPostcodes` component with the same states as the board: off with consent text, on and empty, on with a list, cleared, unavailable. Each listed postcode is a plain link `/area#postcode=<encoded>`.

### C2, Report a problem

**The API: two routes under `/api/report-problem`.** The paths are fixed; no special Cloudflare rule matches them now (the existing rule covers all of `/api/`).

| Route | Answer |
|---|---|
| `GET /api/report-problem/challenge` | 200, the ALTCHA challenge as JSON (`Challenge.to_dict()`: `parameters` and `signature`), `Cache-Control: no-store` (the API's default). Algorithm `PBKDF2/SHA-256`, cost 5,000, expires after 10 minutes, signed with the server's secret. |
| `POST /api/report-problem` | **204** when counted. **400** "Report not accepted" when the bot check fails, the proof was used already, or the record check fails (one answer for all three, no detail). **422** when the body does not match the schema (never echoing a value). **429** "Too many reports" with `Retry-After` when the overall cap is reached. **503** "Not available yet" while closed. |

The request body, and nothing else (REPORT-20):

```json
{ "source": "naptan", "topic": "getting-around", "recordId": null, "council": "E06999001", "reason": "out-of-date", "altcha": "<base64 payload>" }
```

- `source`: a key from the counts schema's `source` list. `topic`: a counted topic key. `reason`: `wrong`, `out-of-date` or `missing-something`. `council`: a council code, or `null` when our data holds none for that area (never guessed, rule 7). `recordId`: the source's own public identifier, or `null`.
- **No record in our data carries a source's own identifier yet** (#349). So the web app always sends `recordId: null`, and the API refuses any other value, because no such record exists in its data. When #349 adds identifiers, the index gains them and REPORT-21's fact counts start.

**Checks, in this order:** closed (503) → body schema (422) → overall cap (429) → bot check (400) → proof not used before (400) → record exists (400) → count (204). The cap counts each request that passes the bot check, accepted or not, so an attacker cannot use up the cap without doing the proof of work, and the store of used proofs can never hold more than the cap.

**The record-exists index** (REPORT-31): built once at start-up from the API's own data. For each English postcode in `postcode-area.json`, for each counted registry topic, for each record of that topic (`records_of`, so amenities split between everyday places and places of worship), it holds `(source, topic, recordId=None, council)`. The source comes from the record's topic through one table (below); the council is that postcode's council code. Status does not matter: a gap record is reportable (REPORT-10, REPORT-11).

**Counts** (`ReportCounts`, in memory): one integer per key; the key is the schema's shape: `(date, source, reason, topic, localAuthority)` for an area count, plus `factRecordId` and `recordKind` for a fact count. The date is today in Europe/London, stamped by the server (REPORT-20). On every add, keys older than 90 days are dropped (REPORT-28). A test checks that the store's export validates against `problem-report-counts.schema.json`.

**The web app:** B3's `renderFactAction` renders `ReportProblem` for each fact and gap of a **counted** topic (not the Family view, which is not a counted topic). A tap opens the three reasons and Cancel. Choosing a reason fetches a challenge, solves it with `altcha/lib` (`solveChallenge` with the `pbkdf2` derive function, on the main thread, using the browser's Web Crypto), and posts the report. 204 → "Reported" plus the thanks line, kept in a page-level set so it survives closing and reopening the sheet, until the page closes (REPORT-16). Offline before or during the send → the offline line. Any other answer (400, 422, 429 from the API **or from Cloudflare's edge**, 503, 5xx, a network error, an answer that is not JSON) → "Couldn't send. Try again." (REPORT-17, REPORT-19).

## The agent's calls (open to the founder)

1. **The overall cap: 60 reports per rolling hour for the whole site**, as settings `REPORT_PROBLEM_LIMIT=60` and `REPORT_PROBLEM_WINDOW_SECONDS=3600`. Why: a pilot with little traffic should see a few reports a day. The existing edge rule (60 requests per 10 seconds per IP) is far looser than this cap, so the cap is the real ceiling. It limits how far one actor who gets past the edge rule and the bot check (many addresses) can skew a day's counts (at most 1,440 a day) and keeps the used-proof store small. The cost: an attacker who solves proofs can block honest reports for up to an hour; they see "Couldn't send. Try again." This trade is acceptable for internal signals (REPORT-29).
2. **A closed switch, `REPORT_PROBLEM_OPEN`, off by default**, like `AREA_CHECK_OPEN`. Both routes answer 503 while it is off or while the secret `ALTCHA_HMAC_SECRET` is unset. The founder turns it on together with the Privacy notice's Report a problem section (D2). Until then the link shows and a report reads "Couldn't send. Try again.".
3. **One table from record topic to source key**, as data: `packages/fixtures/reference/record-sources.json` with its schema `record-sources.schema.json` (each record topic in `postcode-area.schema.json` maps to one key of the counts schema's `source` list). The API reads it; `make frontend-generate` copies it into the web app (a fifth data copy). One source of truth means the web app and the API cannot disagree.
4. **`council: null` is accepted**, and an area count may then leave out `localAuthority`. NB7 1RR (Fellshire) has no council code in our data, and REPORT-11's gap scenario runs on it. Without this, every report on that postcode would fail. This changes `problem-report-counts.schema.json` (`localAuthority` no longer required on `areaCount`; a fact count still requires it). The server uses the same rule as B's `FactContext.council`: the council code of the postcode's council-rent record, otherwise none.
5. **Used proofs are kept in memory until they expire** (BE-42), keyed by the challenge signature.
6. **The founder reads the counts from the API's log, once a day.** When the first report of a new day arrives, and when the API shuts down, it writes one log event `problem_report_counts` listing the finished day's counts in the schema's shape. A count holds no personal data (0063 design §5). Without this, in-memory counts could never be read. The log is kept by size (3 files of 10 MB), so D2 and 0069 should say the counts are also in the API's log.
7. **Status codes:** honest codes on the API (400, 429, 503); the web app shows the same words for all of them. The 400 does not say which check failed.
8. **The bot check runs headless** through `altcha/lib` rather than the `<altcha-widget>` element. The check is invisible by design (REPORT-13), and the default widget bundle starts workers from `blob:` URLs, which the web app's CSP blocks. This is the same approved npm package, used through its documented `altcha/lib` entry.
9. **Recent postcodes stores the day, not the time** (`addedOn`), which is all the 12-month rule needs.
10. **C1 is one pull request,** started before B1 merges (its storage and panel touch no B file) and opened after B1 merges (it wires `onFound` and the result form).
11. **On a found result the panel sits under the "Check another postcode" link** (the AreaResult board shows a link, not a form; the RecentPostcodes board draws a form). On the states that have the postcode form (idle, loading, not found, not covered, closed, could not load) it sits straight under the form. For the founder's copy and look review.
12. **The panel follows the RecentPostcodes board's shape:** a divider above; the heading and state line on the left and "Turn on" on the right while off (the row wraps the control under the text when the line is too narrow); once on, an "On" badge by the heading, the list as 44 px rows and "Clear" and "Turn off" below. The state is told to screen readers by describing the heading, not by a live region (the area page keeps exactly one).

## What's left to the builder

- The exact layout and spacing from the boards `RecentPostcodes`, `ReportProblem` and `FeedbackKit` (light and dark), with `make board-parity`.
- How the "sending" moment looks: the chosen reason stays disabled with `aria-busy` while the proof is worked out; no new words.
- Whether `altcha/lib` pulls `hash-wasm` into the bundle: if it does and the size is large, import only the `pbkdf2` derive function if the package allows it, and say what was done in the pull request.
- Cross-tab updates of Recent postcodes (`storage` event): optional.

## Scenario coverage

| Scenarios | Where | Proof |
|---|---|---|
| LAND-22, LAND-23, LAND-24 | C1, landing | Playwright with axe |
| RECENT-01 to RECENT-06, RECENT-08 to RECENT-14 | C1, landing and result | Vitest (store) and Playwright |
| RECENT-07 | C1: a check and a shared link; **compare out** (no compare page) | Playwright |
| REPORT-01, REPORT-06, REPORT-10 (data), REPORT-11 to REPORT-20, REPORT-29 to REPORT-31 | C2, result topic details and API | Vitest, Playwright with mocked API, pytest |
| REPORT-21 to REPORT-28 (data scenarios on the sample counts) | Already run by pytest-bdd; C2 adds pytest checks that the in-memory store produces the same shapes | pytest |
| REPORT-02 to REPORT-05, REPORT-07 to REPORT-09 | Out: compare, City Explorer, chat, widget, energy certificate page | — |

## Specification changes in C2

- REPORT-31: replace "values it served on that page" with the founder's choice: the source, topic, record ID and council must exist together in the API's own data (BE-50).
- REPORT-19: the per-person limit is the existing `/api/` edge rule plus the bot check (#484, revised 6 Dec 2026); the API adds an overall cap; a 429 reads as a failure.
- REPORT-20: `council` may be `null` (agent's call 4).

## Privacy notice and assessments

- **C1** needs the notice's "Remembering things on your device" section (PRIV-06, SE-08) and the device-storage consent described. **C2** needs its "Report a problem counts", "The bot check" and "Rate limits" sections (PRIV-07 to PRIV-09). **Ticket D2 adds both**, after B and C merge (SE-13: only what is live).
- Decision 0069 (D1, draft) says the per-IP limit is "not in place". C2 updates that note: the per-IP limit for reports is the existing `/api/` edge rule (60 per 10 seconds per IP), not a new rule (#484, revised 6 Dec 2026), with the ALTCHA bot check on every report, and the overall cap is 60 an hour. If D1 has not merged when C2 is built, the note goes to D1's branch instead.

## Dependencies for going live (not for merging)

1. **Infrastructure service request** (`olaheavy-dev/infra`, "Service request" template): the secret `ALTCHA_HMAC_SECRET` (32 or more random bytes) in the API container's environment, tracked as #185 in that repository. The Cloudflare rate-limiting rule item is withdrawn (#484, 6 Dec 2026): both routes stay under the existing `/api/` rule (60 in 10 seconds). *8 Dec 2026: done as a secret file, not an environment variable: infra passes secrets only as files, so the API reads `/run/secrets/altcha_hmac_secret` (#507, infra PR #197).*
2. D2's notice sections published; then the founder sets `REPORT_PROBLEM_OPEN=true`.

## Words for the end-of-batch copy review

All proposed (WW-33): the RECENT consent text and the "On", "Nothing is kept yet…", "Cleared…", "Still on…" and unavailable lines; "You can still check postcodes." (board 6); "What's wrong with this fact?", "Cancel", "Reported", the thanks line, "Couldn't send. Try again." and the offline line; the accessible names "Report a problem with <fact>" and "Open the result for <postcode>". Approved already: "Remember postcodes on this device", "Turn on", "Clear", "Turn off", "Report a problem", "Wrong", "Out of date", "Missing something".
