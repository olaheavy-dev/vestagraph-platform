# Privacy notice and About the data (batch 1, ticket D) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publish-ready records and pages for batch 1: the written legitimate-interest assessments (D1), a Privacy notice that covers only what is live (D2, SE-13), and About the data built from the sample data's sources (D3, FE-106).

**Architecture:** D1 is a decision record and two status or register edits. D2 changes the PRIV scenarios in `docs/specs/pilot/public-pages.feature`, their step definitions in `frontend/e2e/steps/public-pages.steps.ts` and the run lists in `frontend/e2e/in-scope.ts`, then rewrites `frontend/src/app/(site)/privacy/page.tsx`. D3 adds a pure data module `frontend/src/lib/about-data.ts` (tested with Vitest) that reads the bundled fixture copies, a page that renders it, and a new `docs/specs/pilot/about-the-data.feature`.

**Tech Stack:** Next.js (the existing web app), TypeScript, Vitest, Playwright with playwright-bdd, Gherkin.

**Spec:** [`docs/superpowers/specs/2026-12-05-privacy-notice-and-about-data-design.md`](../specs/2026-12-05-privacy-notice-and-about-data-design.md) (proposed 5 Dec 2026).

## Global Constraints

- Rules 1 and 3: every statement in the notice and every row on About the data comes from a record, a fixture or a cited source page; nothing is typed from memory.
- The controller's name appears only in `frontend/src/app/(site)/privacy/page.tsx` and PRIV-04 (decision 0065). Never in commits, pull requests, the register, the status file, this plan, steps or tests (the steps read it from the scenario, as today).
- Placeholder strings come only from `PLACEHOLDERS` (`frontend/src/lib/placeholders.ts`); `tools/launch_placeholders.json` does not change.
- Order: D1 first (founder merge). D2 starts after D1 is accepted and after tickets B and C have merged (it describes what they built). D3 needs only the bundled copies and can run in parallel with D1 and D2 (no shared files except `docs/planning/status.md`).
- `make check` before every push; a fresh-context Opus review using "Code Review Rules" plus `code-security-reviewer` (and `visual-reviewer` for D2 and D3) before pushing; `@codex review` on each pull request.
- Merges: D1 founder (privacy rule table, SE-13); D2 founder (agent's call 7 in the design); D3 agent, under AGENTS.md "When merging".
- Commit messages `docs:`, `test:`, `feat:`; no `Co-Authored-By` or "generated with" lines.
- Each pull request updates `docs/planning/status.md`.

## Review Focus

1. **A processing described that does not happen, or one left out** (SE-13): D2's Task 2.1 builds a checklist from B's and C's merged code before any wording.
2. **A fact with no record behind it** (rule 1): every new scenario sentence names its record in brackets, as PRIV scenarios do.
3. **The controller's name leaking** into a file outside 0065's list: `git grep` for it in the diff before each push (run locally, never typed into a commit).
4. **About the data reading as real data:** every row shows the fixture's "Synthetic sample, shaped like …" label and the page's "Sample data" label; no real licence or link.
5. **The launch guard:** after D2 exactly one SE-02 placeholder remains on `/privacy` (Contact), and none on `/about-the-data` after D3.

---

## D1: the records (founder merge)

Branch `docs/legitimate-interest-assessments`. Files: create `docs/decisions/0069-legitimate-interest-assessments-first-notice.md`; modify `docs/decisions/README.md` (a new line SE-14 and a dated note on SE-02), `docs/planning/status.md`.

### Task 1.1: Check the facts the record cites

- [ ] Re-read, and note the date read, each source the draft below cites: [UK GDPR Article 6](https://www.legislation.gov.uk/eur/2016/679/article/6), [recitals](https://www.legislation.gov.uk/eur/2016/679/introduction) (Recital 49), [ICO: how do we apply legitimate interests in practice?](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/lawful-basis/legitimate-interests/how-do-we-apply-legitimate-interests-in-practice/), [ICO: right to object](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/individual-rights/right-to-object/), [ICO: what privacy information should we provide?](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/the-right-to-be-informed/what-privacy-information-should-we-provide/), [Cloudflare customer DPA](https://www.cloudflare.com/cloudflare-customer-dpa/). All six were read by the planner on 5 Dec 2026 (quotes below). If any has changed, update the draft and tell the founder.
- [ ] Ask ticket C's builder (or read C's merged code) how the API gets the visitor's IP address for BE-50's limit, since Caddy strips it (infrastructure decision D9). If C has not settled it, keep the draft's wording "held in memory only for the limit's 10 minutes, never logged" and mark the mechanism as C's.

### Task 1.2: Write the record

- [ ] Create the file with the text below (copy it, then fix any fact Task 1.1 changed). The status is "Proposed until the founder merges and accepts it".

````markdown
# 0069: Legitimate-interest assessments for the first Privacy notice

**ID:** SE-14 (with SE-02, SE-10, SE-13, BE-50, FE-105)  
**Status:** Proposed until the founder merges and accepts it (a privacy rule table, on the founder-only merge list)  
**Date:** 2026-12-05  
**Stage:** 5b (batch 1, WW-33)  
**Applies, without changing:** [0063](0063-pilot-privacy-and-anonymous-chat-first.md) point 9 ("legitimate interests as the lawful basis for every processing of personal data in the pilot (with a written assessment for each)") and its design's §5 table; [0014](0014-privacy-and-data-protection.md); [0060](0060-pilot-foundation-hosting-and-database.md) (Cloudflare's own logs); [0068](0068-shared-server-on-digitalocean-london.md).  
**Design:** [`2026-12-05-privacy-notice-and-about-data-design.md`](../superpowers/specs/2026-12-05-privacy-notice-and-about-data-design.md).

## Context
The founder chose a first Privacy notice that covers only what is live (SE-13, 5 Dec 2026: "Only what's live; add as features open (Recommended)") and "Assessments now, DPIA with the chat (Recommended)". 0063 settled legitimate interests (UK GDPR Article 6(1)(f): "processing is necessary for the purposes of the legitimate interests pursued by the controller or by a third party, except where such interests are overridden by the interests or fundamental rights and freedoms of the data subject which require protection of personal data, in particular where the data subject is a child", [legislation.gov.uk](https://www.legislation.gov.uk/eur/2016/679/article/6), latest revised version, read 5 Dec 2026) as the basis, with a written assessment for each processing. The ICO says "The UK GDPR doesn't require you to do an LIA. But you should do one anyway", in three parts, "the purpose test", "the necessity test" and "the balancing test", and that you should record "the outcome, including all the relevant factors, whether or not they support your conclusion" ([ICO: how do we apply legitimate interests in practice?](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/lawful-basis/legitimate-interests/how-do-we-apply-legitimate-interests-in-practice/), read 5 Dec 2026).

This record assesses the processing that is live after batch 1: serving the site, the area check, and Report a problem. The chat, maps, the energy certificate lookup, ChatGPT and Claude calls and the device-storage choices are assessed in their own pull requests (SE-13). The controller is the person named in the Privacy notice (0065).

## Assessment 1: serving the site (Cloudflare, the server, Caddy, the app)
**Personal data:** the visitor's IP address and browser details (the ICO treats an IP address used to tell visitors apart as personal data, cited in 0014), and the address of the page asked for, which never holds a postcode (the postcode travels after the "#" or in a request body, 0014, 0046).
- **Purpose:** to deliver the pages and keep the site available and secure: blocking abuse with Cloudflare's rate limit, and keeping the server reachable only through Cloudflare. Recital 49 says processing "to the extent strictly necessary and proportionate" for network and information security "constitutes a legitimate interest of the data controller concerned" ([recitals](https://www.legislation.gov.uk/eur/2016/679/introduction), read 5 Dec 2026).
- **Necessity:** a page cannot be delivered without the visitor's IP address. Less intrusive choices already made: no access log for Vestagraph in Caddy; Caddy's error entries lose the visitor's address, the requested address and the headers; the app never receives the address (Caddy removes the forwarding headers); Cloudflare's request analytics (about 31 days, with IP addresses) are never exported or copied (0060 choice 8; the founder's infrastructure repository, `wiki/vestagraph-deployment.md`, decisions D4 and D9, read 5 Dec 2026). Cloudflare's rate limit counts requests to `/api/` by IP address at its edge: 60 in 10 seconds, starting values (same page, `cloudflare_ruleset.rate_limit`).
- **Balance:** visitors expect a website to receive their address to answer them. Nothing is used for adverts, profiling or sale (0063 design, anti-goals). The risk is that two US companies (Cloudflare and DigitalOcean) handle the address. Safeguards: DigitalOcean's DPA relies on the Data Privacy Framework's UK Extension, then a UK addendum, and does not promise to keep data in London (0068); Cloudflare's customer DPA (version 6.4, effective 3 April 2026, read 5 Dec 2026) covers the UK extension to the EU-US Data Privacy Framework and otherwise the EU standard clauses "as amended by" the UK "International Data Transfer Addendum (Version B1.0)" (clause 6.2(b)). The founder confirms that the Cloudflare account is under this DPA.
- **Keeping:** Cloudflare about 31 days; our own logs hold no IP address or postcode and are overwritten by size (the app's containers: 3 files of 10 MB each, `deploy/compose.yml`); the founder decides at the copy review whether a period in days is set first (design, "Hosting and logs").
- **Outcome:** legitimate interests apply.

## Assessment 2: the area check
**Personal data:** the postcode a visitor types, which can hint where someone may move (0014), sent with the request that Cloudflare and the server receive (Assessment 1).
- **Purpose:** to give the visitor the area result they asked for.
- **Necessity:** the postcode is the question; the result cannot be found without it. It travels after the "#" and in the body of `POST /api/area-check`, never in the address or a log, and is not stored (0014; SE-12). The sample postcodes and "Try a sample" use data inside the page and send nothing (FE-105).
- **Balance:** the visitor asks for this; nothing is kept against them, so there is no later use to object to. No special category data is asked for.
- **Keeping:** none; the postcode is dropped when the answer is sent.
- **Outcome:** legitimate interests apply.

## Assessment 3: Report a problem
**Personal data:** the visitor's IP address, held to apply the limit; the ALTCHA proof their browser works out; the report itself (source, topic, a public record ID only where REPORT-21 allows, council or area code, reason), which names no person.
- **Purpose:** to find facts that may be wrong, out of date or missing, so they can be checked (rule 1); and to stop one actor flooding the counts (the bot check and the limit).
- **Necessity:** a daily count per fact and reason is the least that shows what needs checking: no free text, no postcode, no time finer than the day, no row per report (FE-74). The bot check runs on our own server, so no outside company sees the visitor (BE-42). The limit, 20 reports per 10 minutes per IP address (BE-50), needs the address only for those 10 minutes, in memory, never logged (0014).
- **Balance:** the visitor chooses to report; nothing identifying is kept; the counts are never published (REPORT-29). Once counted, the totals are not personal data (0063 design §5).
- **Keeping:** the IP address for the limit's window, in memory; used proofs in memory until they expire (BE-42); the counts in the API's memory, lost on restart, until the database exists, then 90 days (BE-50, REPORT-28).
- **Outcome:** legitimate interests apply.

## Privacy requests
Answering a request sent to privacy@vestagraph.co.uk is on legal obligation (0063 point 9), answered within one month (0063 design §7). The mail service and how long request emails are kept are decided when the founder sets up the mailbox (SE-13); the notice carries a placeholder until then.

## Rights that follow
Because the basis is legitimate interests, visitors have a qualified right to object; the ICO says the controller can refuse only if it can "demonstrate compelling legitimate grounds for using the information, which override the person's interests" ([ICO: right to object](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/individual-rights/right-to-object/), read 5 Dec 2026). Data portability does not arise (0063 design §7). We hold almost nothing that identifies a visitor, so we act on a request when the person gives enough to find their data (UK GDPR Article 11(2), as 0063 point 5 does for chats).

## Decision
To be completed by the founder: accept the three assessments, confirm the Cloudflare DPA, and choose how our log keeping is stated (by size, or a period set first in the infrastructure repository).

## Consequences
- The Privacy notice states legitimate interests, and these interests, for the three processing kinds (D2), and the rights wording above.
- **Revisit when** a feature opens (its pull request adds its own assessment: chat, maps, energy certificates, ChatGPT and Claude, device storage), the database is created (group B: Neon is a new recipient), the API runs more than one copy (0063), or the project starts trading.
````

- [ ] Add register line SE-14 in `docs/decisions/README.md` beside SE-13: "Legitimate-interest assessments for the first Privacy notice | 5b | Proposed (founder merge) | [0069](0069-…)". Add a dated note to SE-02: "5 Dec 2026: the assessments for what is live after batch 1 are in 0069."
- [ ] Status file: in "Start of the next session" item 0000, mark D1 open with its pull request number.
- [ ] `make check` (documentation only, so it should pass unchanged); fresh-context review; commit `docs: legitimate-interest assessments for the first Privacy notice (SE-13)`; push; open the pull request with the `pr` skill; request `@codex review`; the founder merges.

---

## D2: the notice (founder merge, agent's call)

Branch `feat/privacy-notice-live-only`. Files: modify `docs/specs/pilot/public-pages.feature`, `frontend/e2e/steps/public-pages.steps.ts`, `frontend/e2e/in-scope.ts`, `frontend/src/app/(site)/privacy/page.tsx`, `docs/planning/status.md`; possibly `docs/specs/README.md` (the file's description).

### Task 2.1: Build the "what is live" checklist (before any wording)

- [ ] From `main` after B and C merged, record yes or no, with the file and line, for each: (a) B's `/area` page has an outbound link that carries the postcode (FE-11) and which sites; (b) C's Recent postcodes is merged (LAND-22 to LAND-24); (c) an area-check or report daily total is counted (FE-05); (d) how C's API gets the IP address for the 20-per-10-minutes limit; (e) what the npm `altcha` widget writes to the device (cookies, `localStorage`, `sessionStorage`) and whether its interaction-signature collector is on: run the page in the e2e browser and read `document.cookie` and storage after a report, and read the widget's documentation for the pinned version; (f) the Caddy log-size drift has been fixed or not (infrastructure page).
- [ ] Put the checklist in the pull request description. Each "no" removes the matching sentence or section in Task 2.2.

### Task 2.2: Change the scenarios (test first: red)

- [ ] In `public-pages.feature`:
  - **PRIV-02:** the section list becomes, in order: "Who we are", "What we collect and what we never collect", "Checking an area", ["Remembering things on your device" if 2.1(b)], "Report a problem counts", "The bot check", "Rate limits", ["Links to other sites" if 2.1(a)], "Hosting and security", "Your rights", "Contact". Title: "the sections are those of what is live (SE-13)".
  - **PRIV-03:** only one legal part remains a placeholder: the mail service sentence in "Contact" (PRIV-24); every other section has none.
  - **PRIV-05:** drop the priorities and City Explorer sentences (comment: they return with those features, SE-13); keep the "#" and request-body sentence, "searches are not kept against you", and "IP addresses are dropped or anonymised before logs are written"; the anonymous counts sentence only if 2.1(c); the lawful basis and retention point to "Checking an area" (PRIV-22) instead of a placeholder.
  - **PRIV-07:** BE-50's memory-only counts, lost on restart until the database exists, then 90 days; lawful basis: not personal data once counted, and receiving the report on legitimate interests (0069 assessment 3); no placeholder.
  - **PRIV-08:** ALTCHA for Report a problem (BE-42, BE-50), checked on our own server, used proofs in memory until they expire; "sets no cookies and stores nothing on your device" only if 2.1(e) confirms it; the chat's sentences move out (comment: return with the chat).
  - **PRIV-09:** Cloudflare's edge limit on the API by IP address (60 in 10 seconds, starting values) and, for Report a problem, the bot check and the overall cap (0069; its per-IP limit waits for #484 and is not described); the client-key, energy and ChatGPT sentences move out.
  - **PRIV-10:** if 2.1(a), names exactly the built links' sites and drops the full-list placeholder; else the scenario is kept for later.
  - **PRIV-14:** the other rights are written: access, erasure, restriction and objection (0069), answered within one month (0063 design §7); case by case (Article 11(2)); withdrawing consent only if 2.1(b) (turning the setting off); the ICO complaint link unchanged. The "Kept chat" sentence moves to PRIV-13 for later.
  - **PRIV-15:** "Links to other sites" (if kept) links "About the data"; the ChatGPT link moves out with its section.
  - **PRIV-19:** "Hosting and security" names Cloudflare (proxy, about 31 days of request analytics with IP addresses, never exported; its DPA's transfer basis), DigitalOcean (the London server; its transfer basis; no promise to keep data in London), Caddy (no access log; error entries without the address, the requested address or headers), the app (never receives the address; logs without postcode or IP address) and how long our logs are kept, as the founder confirmed in D1 (0046 note, 0060, 0068, 0069 assessment 1). No Neon (not created).
  - **New PRIV-22** "Checking an area": the postcode after the "#" and in the request body; used only to answer; never stored or logged; the sample postcodes send nothing (FE-105); a shared link keeps the postcode after the "#" (SHARE-04, SHARE-05); purpose and basis (0069 assessment 2).
  - **New PRIV-23** "each live section says why and on what basis": for each section of PRIV-02 that processes personal data, a "Why, and on what basis" line names its purpose and lawful basis, and no basis is stated that 0069 or 0063 does not decide.
  - **New PRIV-24** "Contact names privacy@vestagraph.co.uk and the mail service is still to be named": "Contact" gives the address; the sentence on the mail service that receives it and how long request emails are kept reads exactly "To be written before launch (SE-02)" in a box labelled "Placeholder · the mail service that receives privacy@ email" (SE-13).
  - **New PRIV-25** "each live section states its keeping period": as PRIV-21 does for the chat, for sections 2 to 9 of the design's table.
  - **Kept for later, unchanged, each with a comment line "Kept for when <feature> opens (SE-13)":** PRIV-06 (if 2.1(b) is no), PRIV-11, PRIV-12, PRIV-13, PRIV-18, PRIV-20, PRIV-21.
  - The feature's header: the launch-blocker paragraph keeps the chat's list; "Facts decided" gains a 5 Dec 2026 line for SE-13 and 0069; the board-to-scenario map notes that the Privacy boards still draw 14 sections (design, agent's call 10).
- [ ] In `frontend/e2e/in-scope.ts`: IN_SCOPE and IMPLEMENTED list PRIV-01 to PRIV-05, PRIV-07 to PRIV-10 (as kept), PRIV-14 to PRIV-17, PRIV-19, PRIV-22 to PRIV-25; the kept-for-later IDs leave both lists. Run `pnpm --dir frontend test` (the in-scope test checks each ID exists, is `@ui` and is not `@withdrawn`).
- [ ] Update `public-pages.steps.ts`: `PRIV_SECTION_NAMES` and the count in PRIV-02's step follow the new list; `PLACEHOLDERS_PER_SECTION` becomes `{ Contact: 1 }` with every other live section 0; new steps for PRIV-22 to PRIV-25 use `expectSentences` with the exact approved sentences and `expectBoxes` for PRIV-24.
- [ ] Run the PRIV scenarios (sandbox: inside the Playwright image, AGENTS.md "Commands" step 3, with `--grep` for PRIV). Expected: FAIL (the page still has 14 sections).

### Task 2.3: Rewrite the page (green)

- [ ] Rewrite `privacy/page.tsx`: keep `Section`, `Legal`, `Email` and the controller sentence; remove `DraftLine` and the sections that are kept for later; write each live section from the scenarios, ending with its "Why, and on what basis" line and keeping period; "Contact" ends with `<Legal covers="the mail service that receives privacy@ email" />`. Update the file's top comment (SE-13; the kept-for-later sections return with their features).
- [ ] Run the PRIV scenarios again. Expected: PASS. Run `make check` (sandbox: AGENTS.md "Commands" steps 2 and 3).
- [ ] Check by hand that the launch guard would find exactly one draft string on `/privacy`: `grep -c "To be written before launch" ` on the built page's HTML.

### Task 2.4: Hand over

- [ ] Status file: D2 open; founder to-do "set up privacy@vestagraph.co.uk and name its mail service and how long request emails are kept" (if not already listed).
- [ ] Pre-push review (Opus, `code-security-reviewer`, `visual-reviewer` at 390 and 1440 px, light and dark); commit `feat: Privacy notice covers only what is live (SE-13)`; push; pull request with "How it works" and "Concepts to learn" (Article 13, legitimate interests); `@codex review`; the founder merges.

---

## D3: About the data (agent merge)

Branch `feat/about-the-data`. Files: create `frontend/src/lib/about-data.ts`, `frontend/src/lib/about-data.test.ts`, `docs/specs/pilot/about-the-data.feature`, `frontend/e2e/steps/about-the-data.steps.ts`; modify `frontend/src/app/(site)/about-the-data/page.tsx`, `frontend/e2e/in-scope.ts` (IDs and `FEATURE_TITLES`), `docs/specs/screens/14-check-an-area.feature` (comments on AREA-25 and AREA-44), `docs/specs/README.md` (the new file's row), `docs/planning/status.md`.

### Interfaces

```ts
// frontend/src/lib/about-data.ts — pure functions, no React, no I/O beyond the imported JSON copies.

/** Where a source's link, licence and attribution come from. Today every value is "not-recorded";
 *  group B's `packages/fixtures/reference/source-register.json` (DA-05) will supply them through
 *  `SourceRegister` without changing the page. */
export type Recorded<T> = { kind: "recorded"; value: T } | { kind: "not-recorded" };

export interface SourceFacts {
    label: string;                 // the record's `source.label`, verbatim
    dates: string[];               // distinct `source.date` values, sorted oldest first, as recorded ("2025-01", "2026-10-23")
    sample: boolean;               // `source.synthetic`
    link: Recorded<string>;        // official page; `source.citationUrl` when present, else the register, else not recorded
    licence: Recorded<string>;
    attribution: Recorded<string>;
}

export interface TopicRow {
    key: string;                   // pilot-topics.json `key`
    name: string;                  // pilot-topics.json `name`
    sources: SourceFacts[];        // in first-seen order across the topic's records
    doesNotEstablish: string[];    // distinct record `doesNotEstablish`
    coverage: string[];            // distinct record `coverage`
    methods: string[];             // distinct `value.distanceMethod`, `value.walkingMethod`
    links: { url: string; text: string }[]; // distinct record `link`
}

/** Later: one entry per source label, read from the licence register (DA-05). Empty today. */
export type SourceRegister = ReadonlyMap<string, { link?: string; licence?: string; attribution?: string }>;

export function aboutTheData(register?: SourceRegister): TopicRow[];
/** "January 2025 and 23 October 2026": from recorded dates only, never typed. */
export function formatDataFrom(dates: readonly string[]): string;
```

The module reads `./generated/postcode-area.json` and `./generated/pilot-topics.json` (already copied by `make frontend-generate`). A topic's records are those whose `topic` is in its `recordTopics`. A topic with no record in the sample has no row (rule 7 is about facts on a result; About the data lists only sources the area check uses, AREA-25).

### Task 3.1: The scenarios (red)

- [ ] Create `docs/specs/pilot/about-the-data.feature` (`@screen @buying @renting`, Feature "About the data (batch 1: the sample data's sources)", header citing FE-106, FE-33, FE-34, AREA-25, #352, and the fixtures by file):
  - **ABOUT-01** the page says it shows sample data: a "Sample data" label under the heading, saying the sources and dates are those of the made-up sample town (FE-106; proposed wording).
  - **ABOUT-02** one row per area-check topic that has sample records, in `pilot-topics.json` order, each with its name and "Data from" and the dates quoted from the records (FE-33, AREA-25).
  - **ABOUT-03** each source shows its recorded label verbatim, so it reads "Synthetic sample, shaped like …" and never a real dataset name alone (design, agent's call 8).
  - **ABOUT-04** a source with no recorded link, licence or attribution says "Link not recorded yet", "Licence not recorded yet" and "Attribution not recorded yet" (proposed wording; FE-106, rule 1), and no real licence or official link is shown.
  - **ABOUT-05** opening a row by keyboard shows what it can't tell you, its coverage and its method, quoted from the records (FE-34, NEAR-13), and a record's own link where it has one.
  - **ABOUT-06** no status word (Cached, Fallback, Old, Unavailable, Live) and no "verified", "safe" or "approved" anywhere (FE-33, rule 4).
  - **ABOUT-07** sources not used by a live feature are not listed: map layers, the energy certificate register, City Explorer's sources, "How priorities are checked" (FE-105, PD-22, AREA-49, AREA-50).
  - **ABOUT-08** the page works by keyboard with 44 px targets at 390 px and at 1440 px, where the phone layout is widened (FE-106, #352), and has a dark twin in WCAG 2.2 AA contrast.
  - **ABOUT-09** the page carries no launch placeholder (OP-06).
- [ ] Add comments to AREA-25 ("the official link is shown when recorded; until DA-05's register exists, ABOUT-04's line", FE-106) and AREA-44 (map-layer sources join when the map ships, FE-105). In `in-scope.ts` add ABOUT-01 to ABOUT-09, AREA-25 and AREA-49 to IN_SCOPE and the feature titles to `FEATURE_TITLES`.
- [ ] Vitest, `about-data.test.ts` (plain-sentence `it(...)` names, as the other `src/lib` tests do, for example `postcode.test.ts`): worked examples, each expected value written by hand from the fixture with the record ID in a comment, never from the module:
  - getting-around has the NaPTAN-shaped and BODS-shaped labels, each dated "2026-10-23";
  - schools' Ofsted-shaped source has the dates "2025-01" and "2026-10-23", and `formatDataFrom` gives "January 2025 and 23 October 2026";
  - radon carries the record's UKradon link;
  - every source's link, licence and attribution is `not-recorded` with no register;
  - a register entry for a label turns that source's licence to `recorded` (the later path);
  - a topic with no sample records has no row.
- [ ] Run `pnpm --dir frontend test about-data`. Expected: FAIL (module missing).

### Task 3.2: The module and the page (green)

- [ ] Write `about-data.ts` to pass the tests. Then the page: `InnerPage` titled "About the data", the intro from the board ("Where each fact comes from, the date of the data we hold, how we use it and what it can't tell you. The same for every postcode."), the "Sample data" label, and each row as a disclosure (`<details>`/`<summary>`, keyboard-native) following the AboutData board's phone layout, widened on desktop. Remove the `pageNotBuilt` placeholder.
- [ ] Write `about-the-data.steps.ts`; run the ABOUT scenarios and `make check`. Expected: PASS.

### Task 3.3: Hand over

- [ ] `docs/specs/README.md`: add the new feature's row. Status file: D3 open. Pre-push review with `visual-reviewer` (390, 768, 1024, 1440 px; light and dark; against the AboutData board); commit `feat: About the data from the sample data's sources (FE-106)`; pull request with "How it works" and "Concepts to learn"; `@codex review`; merge under the rules.

---

## Scenario IDs at a glance

| Pull request | Changed | New | Kept for later (out of the run lists) |
|---|---|---|---|
| D2 | PRIV-02, 03, 05, 07, 08, 09, 10 (if kept), 14, 15, 19 | PRIV-22 to PRIV-25 | PRIV-06 (unless Recent postcodes is live), 11, 12, 13, 18, 20, 21 |
| D3 | AREA-25, AREA-44 (comments) | ABOUT-01 to ABOUT-09 | AREA-44 (map layers), AREA-45 (noise is a map layer), AREA-50 (energy) |

## Draft markers left after the batch

- `/privacy`: one, the mail service sentence in Contact (PRIV-24), plus PRIV-01's intro line that points to it. Both go when the founder sets up the mailbox.
- `/about-the-data`: none. PD-22's stubs (chat, energy certificate, "Use in ChatGPT or Claude") still block the release until go-live.

## Copy-review word list (WW-33, end of batch)

New or changed words for the founder's review, in prompt windows:
1. Privacy notice: the PRIV-01 intro line (unchanged text, now about one part), the new heading "Checking an area", every "Why, and on what basis" line, every keeping-period line, the trimmed "What we collect and what we never collect", the rewritten "Report a problem counts", "The bot check", "Rate limits", "Hosting and security", "Your rights", and the Contact box label "Placeholder · the mail service that receives privacy@ email".
2. The log-keeping wording: by size ("kept until newer entries replace them") or a period in days (needs an infrastructure change first).
3. About the data: the "Sample data" label and its sentence; "Link not recorded yet", "Licence not recorded yet", "Attribution not recorded yet"; showing the fixture labels ("Synthetic sample, shaped like …") instead of the board's short names; the date joining ("January 2025 and 23 October 2026").
4. Whether the Privacy boards on the canvas are redrawn to the live-only sections (design, agent's call 10).
