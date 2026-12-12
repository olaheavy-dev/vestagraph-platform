# Privacy notice and About the data (batch 1, ticket D): design

**Date:** 5 Dec 2026. **Size:** a project (three pull requests). **Status:** proposed, for the founder's approval; the founder's answers below are fixed (register lines SE-13, FE-106, BE-50, PD-22 and WW-33, written on branch `docs/status-after-web-deploy`, #483). The agent's calls are marked and can be changed. A builder check (a fresh-context reader) has not been run on this design; it should be run before the founder approves it. **Plan:** [`2026-12-05-privacy-notice-and-about-data.md`](../plans/2026-12-05-privacy-notice-and-about-data.md).

**Records it follows:** decisions [0014](../../decisions/0014-privacy-and-data-protection.md), [0057](../../decisions/0057-chatgpt-call-details.md), [0059](../../decisions/0059-pilot-basemap-from-openfreemap.md), [0060](../../decisions/0060-pilot-foundation-hosting-and-database.md), [0063](../../decisions/0063-pilot-privacy-and-anonymous-chat-first.md), [0064](../../decisions/0064-pilot-chat-ai-multi-agent-claude-langsmith.md), [0065](../../decisions/0065-controller-name-in-the-privacy-notice.md), [0067](../../decisions/0067-own-server-in-london-and-neon-london.md), [0068](../../decisions/0068-shared-server-on-digitalocean-london.md); the [stage 5b privacy design](2026-11-20-stage-5b-privacy-design.md) (§5 lawful basis, §6 DPIA, §7 requests) and [data design](2026-11-20-stage-5b-data-design.md); register lines SE-02, SE-07 to SE-13, DA-05, DA-35, FE-11, FE-33, FE-34, FE-74, FE-75, FE-99, FE-105, FE-106, BE-42, BE-50, OP-06, PD-22.

## Intent and why

The area check (`POST /api/area-check`) stays closed until the Privacy notice covers typed postcodes (SE-12). Batch 1 builds the `/area` page (ticket B, FE-105) and Report a problem (ticket C, BE-50), so the notice has to describe what those features really do before the founder opens the check. Today's `/privacy` page describes the whole pilot as designed: the chat, maps, ChatGPT and Claude, energy certificates, City Explorer and priorities. None of these is live, and most of their legal parts are placeholders.

The founder chose a smaller notice that is true on the day it is published (SE-13): it covers only what is live, and each later feature's pull request adds its own section. The same batch builds About the data (FE-106), the page every fact's source links to (FE-33), from the sample data's own sources and dates.

Success: the notice states, for every live processing, the facts UK GDPR Article 13 needs (who, why, the lawful basis and the legitimate interest, who receives it, transfers, how long, rights, complaint), each from a record; one draft marker remains (the mail service behind privacy@vestagraph.co.uk) until the founder sets up the mailbox; the written legitimate-interest assessments exist; and About the data lists every source the area check uses, with its date, and says plainly what is not recorded.

## The founder's choices (5 Dec 2026, prompt windows; quoted from the register lines)

- **SE-13, scope:** "Only what's live; add as features open (Recommended)" (over marking unbuilt sections "when this opens", and over keeping the approved text, "which would describe processing that does not happen"): "each feature's pull request adds its own section; this batch adds the area check and Report a problem; PRIV-02's section list changes with it."
- **SE-13, assessments:** "Assessments now, DPIA with the chat (Recommended)": "the written legitimate-interest assessments for what goes live now are drafted in this batch (a founder merge); the short DPIA comes with the chat."
- **SE-13, mailbox:** "Not set up yet": "the Contact section names privacy@vestagraph.co.uk and the founder sets up the mailbox, whose mail service the notice then names, before the notice is published."
- **BE-50, Report a problem:** "Build now, counts in memory": "Daily counts live in the API's memory and are lost on a restart until Neon exists (group B)"; the npm `altcha` widget approved; "a rate limit of 20 reports per 10 minutes per IP address"; "Record exists in our data (Recommended)" for checking a reported fact (REPORT-31).
- **FE-106, About the data:** "Fixture sources + 'Sample data' (Recommended)" (over "We hold no current copy" everywhere and waiting for group B): "rows come from the fixtures' sources and dates with the 'Sample data' label; a source whose link, licence or attribution is not recorded says so plainly (rule 1); the data path is shaped to read the licence register (group B) later; desktop reuses the phone layout widened until a desktop board exists (#352)."
- **FE-105, the result page:** sample postcodes "come from the web app's fixture copies with the 'Sample data' label and send no request"; maps are not in this batch.
- **PD-22:** the chat, energy certificate and "Use in ChatGPT or Claude" stubs stay until go-live; "Until then the launch guard keeps blocking releases."
- **WW-33:** words users see "are reviewed by the founder once, in prompt windows, at the end of the batch."

## Goals

1. A records pull request (D1, founder merge): the written legitimate-interest assessments for the processing that is live after batch 1, as a decision record, with a register line and the status file.
2. The notice pull request (D2): PRIV-02's section list and the PRIV scenarios changed to SE-13's scope, test first, then `/privacy` rewritten to match. Only one guard-listed draft marker remains (the mail service).
3. The About the data pull request (D3): a data module that builds the page's rows from the bundled fixture copies, shaped so the licence register can feed it later, and the page built from it, with new ABOUT scenarios.

## Non-goals

- The short DPIA (with the chat, SE-13).
- Opening the area check (`AREA_CHECK_OPEN` is the founder's switch, SE-12) and setting up the mailbox (founder).
- Sections for the chat, maps, ChatGPT and Claude, the energy certificate lookup, City Explorer and priorities: each feature's own pull request adds them (SE-13).
- The licence register `source-register.json` (group B, DA-05) and real source links or licences.
- A desktop board for About the data (#352).
- Redrawing the Privacy boards on the canvas (agent's call below).

## Anti-goals (a failure even if it works)

- The notice describes processing that does not happen, or leaves out processing that does (SE-13's reason).
- A legal position, period, processor or transfer basis is stated that no record decides or cites (rules 1 and 3).
- A placeholder shown as finished text (SE-07); or the notice published while the mail-service sentence is unwritten.
- About the data shows a licence, link or attribution for a real dataset beside synthetic sample data, as if we used that dataset (rule 1; DA-05: nothing goes live unless `cleared`).
- The controller's name written anywhere except the files 0065 lists (the built Privacy notice page and PRIV-04).

## Constraints

- The launch guard (OP-06) blocks every web release while any string in `tools/launch_placeholders.json` is on a page it reads (`/privacy` included), so the notice cannot be released while its draft marker remains; PD-22's stubs block releases until go-live anyway.
- The e2e steps for PRIV hard-code the section list and the placeholder count per section (`frontend/e2e/steps/public-pages.steps.ts`), so a change to the PRIV scenarios turns `make check` red until the page changes with it. This is why the specification changes move to D2 (see "Approaches").
- Rules 1, 3 and 7; AGENTS.md "Founder merges these" (privacy rule tables; the merge rules).
- 0065: the controller's name only in the built page and PRIV-04.

## Approaches considered

### Where the assessments live (agent's call)
| Option | What it means | Chosen? |
|---|---|---|
| **A decision record, `docs/decisions/0069-legitimate-interest-assessments-first-notice.md`** | Follows the naming rules (`NNNN-short-title.md`), sits with 0063 which asked for "a written assessment for each", gets a register line, and is a founder merge by the merge rules | **Chosen** |
| A new folder `docs/privacy/` | Room for the DPIA later, but `docs/README.md` has no such folder; adding one is a structure change (0017) for one file | No (revisit when the DPIA comes) |
| Inside this design | Designs record choices; an assessment is a standing record the founder accepts | No |

The number 0069 was free on 5 Dec 2026; if another batch pull request takes it first, D1 takes the next free number.

### How the pull requests split (agent's call; differs from the split first suggested)
The brief put the PRIV specification changes in D1. The e2e suite reads the scenarios and compares them with the page (constraint above), so specification changes without the page would push a red `make check`, which the house rules forbid. **D1 holds only records** (the assessments, a register line, the status file); **D2 holds the specification changes, the step definitions and the page together**, test first. The founder still approves every statement, because D2 quotes D1's accepted record, and the founder reviews the words at the end of the batch (WW-33).

### Keeping sections that are not live (agent's call)
The scenarios for sections that are not live (PRIV-06, PRIV-10 if no link carries the postcode, PRIV-11, PRIV-12, PRIV-13, PRIV-18, PRIV-20, PRIV-21) stay in the file unchanged, each with a comment "Kept for when <feature> opens (SE-13)", and leave the e2e run lists (`frontend/e2e/in-scope.ts`). They are not `@withdrawn`: they come back with their feature. New scenarios take new IDs from PRIV-22, so no ID moves.

## The notice, section by section

"Live now" means live once batch 1 merges and the founder opens the area check. The order is the new PRIV-02 list.

| # | Section | Status | What it says (facts only; words at the copy review) | Record that settles it |
|---|---|---|---|---|
| 1 | Who we are | **Write** (unchanged) | What Vestagraph is; the controller by name, a private individual; privacy@vestagraph.co.uk | 0063 point 6, 0065, PRIV-04 |
| 2 | What we collect and what we never collect | **Write** (trimmed) | The page visit (IP address and browser details, handled by Cloudflare and our server), the postcode you check, a report's reason; never: an account, a cookie, a postcode or IP address in our logs. The City Explorer and priorities sentences leave until those features ship. "Only anonymous counts, for example the number of checks per day" stays only if B builds an area-check count (FE-05); otherwise the "for example" clause goes | 0014, 0053 (later), FE-05, SE-13 |
| 3 | Checking an area (**new**, PRIV-22) | **Write** | The postcode travels after the "#" and in the body of `POST /api/area-check`, is used only to answer, and is never stored or logged; the sample postcodes (NB1 4XY, NB7 1RR, NB9 9ZZ) and "Try a sample" use data in the page and send nothing; a shared link carries the postcode after the "#", which browsers do not send to servers (SHARE-04, SHARE-05). Lawful basis: legitimate interests (giving you the result you asked for) | 0014, 0063 §5 row 2, FE-105, D1's record |
| 4 | Remembering things on your device | **Write only if ticket C's Recent postcodes is live** (else omit); C's pull request adds it if C merges after D2 | One choice, "Remember postcodes on this device": off until you turn it on, only in your browser, never sent to us, at most 12 months, clear or turn off at any time; PECR position: storing on your device needs your consent, and turning it on is that consent | SE-08, 0014, 0063 §8, RECENT-01 to RECENT-14 |
| 5 | Report a problem counts | **Write** (rewritten for BE-50) | What a report holds (source, topic, record ID only where REPORT-21 allows, council or area code, reason), no free text; never stored: postcode, a row per report, a time finer than the day, IP address; until our database exists the day's counts are kept only in the server's memory and are lost when it restarts; once stored, kept 90 days; used only by us, never published. Lawful basis: the counts are not personal data once counted; receiving the report is on legitimate interests (0069 assessment 3) | FE-74, BE-50, REPORT-20, REPORT-26 to REPORT-29, REPORT-31, 0063 §5 row 7, D1's record |
| 6 | The bot check | **Write** (Report a problem only) | Report a problem sends an ALTCHA proof of work that your device works out and our own server checks; no outside company sees you; used proofs are kept in memory until they expire so none can be replayed. "Sets no cookies and stores nothing on your device" only after the builder confirms it for the npm widget (see "Left to the builder"). The chat's check leaves with the chat's section | BE-42, BE-50, 0063 point 4, REPORT-13 |
| 7 | Rate limits | **Write** | Cloudflare limits requests to our API by IP address at its edge (60 requests in 10 seconds, starting values); Report a problem's own per-IP limit (BE-50) is not in place: the API never sees the address (infrastructure decision D9), so it waits for #484; until then the notice names only Cloudflare's edge limit and Report a problem's bot check and the overall cap that ticket C builds (#484; dropped if C builds none) (0069). The website's anonymised-client-key limit (0056), the energy lookup's limit (DA-35) and ChatGPT's caps (0057) leave until built | BE-50, #484, 0069, DA-35 (later), infrastructure repository `wiki/vestagraph-deployment.md` (`cloudflare_ruleset.rate_limit`) |
| 8 | Links to other sites | **Write only if B's page has a link that carries the postcode** (else omit) | Exactly the sites B's built links send the postcode to, each named; nothing is sent until you click; `rel="noreferrer"`. The full-list placeholder goes, because the build fixes the list | FE-11, AREA-18, PRIV-10 |
| 9 | Hosting and security | **Write** (was a placeholder) | See "Hosting and logs" below | 0046 note, 0060, 0068, infrastructure wiki |
| 10 | Your rights | **Write** (other rights no longer a placeholder) | Access, erasure, restriction and objection (objection because the basis is legitimate interests), answered within one month; we hold almost nothing that identifies you, so we act on a request when you give enough to find your data (Article 11(2)); withdrawing consent only if section 4 is live (turn the setting off); the right to complain, linking "the ICO's complaint page" | 0063 §7, D1's record, PRIV-14, ICO right-to-object guidance |
| 11 | Contact | **Write, with one draft marker** | privacy@vestagraph.co.uk. The sentence naming the mail service that receives it, and how long request emails are kept, is the SE-02 placeholder (guard-listed) until the founder sets up the mailbox | SE-13 (mailbox), 0063 §5 last row |
| — | Maps | **Later** (the map pull request; FE-105: no maps in batch 1) | | 0059, FE-75, PRIV-18 |
| — | Using Vestagraph in ChatGPT or Claude | **Later** (the MCP server and its page; PD-22 stub; 0057 still Proposed) | | 0056, 0057, PRIV-11 |
| — | Energy certificate numbers | **Later** (the energy page; PD-22 stub) | | DA-09, DA-35, PRIV-12 |
| — | The chat | **Later** (the chat batch; needs the Anthropic and LangSmith accounts) | | 0063, 0064, PRIV-13, PRIV-20, PRIV-21 |

Each live section ends with a short "Why, and on what basis" line and its keeping period (Article 13(1)(c), (d) and 13(2)(a)), as "The chat" did (PRIV-20, PRIV-21), rather than one separate table (agent's call: it keeps each fact beside its processing, which is how the approved chat section reads).

### Hosting and logs (section 9), as found on 5 Dec 2026
Read from the founder's infrastructure repository (`olaheavy-dev/infra`, `main`, 5 Dec 2026) and this repository; the founder confirms them at the copy review.
- **Cloudflare** proxies every request to `vestagraph.com`, so it receives visitors' IP addresses and browser details. It keeps its own request analytics with IP addresses (no postcodes, because postcodes never travel in the address) for about 31 days on the free plan; we never export or copy them (0046 note and [foundation design](2026-11-19-stage-5b-foundation-design.md) choice 10, citing [security events](https://developers.cloudflare.com/waf/analytics/security-events/)). Transfer: Cloudflare's [customer DPA](https://www.cloudflare.com/cloudflare-customer-dpa/) (version 6.4, effective 3 April 2026, read 5 Dec 2026) relies on the UK extension to the EU-US Data Privacy Framework and, for UK data otherwise, on the EU standard clauses; clause 6.2(b)(i) says "The EU SCCs shall be deemed amended as specified by the UK Addendum", and clause 1.1(q) defines "UK Addendum" as "the International Data Transfer Addendum (Version B1.0) issued by the Information Commissioner's Office". **No Vestagraph record had recorded this; 0069 records it and the founder is asked to confirm the account is covered by that DPA.**
- **DigitalOcean** runs the server (a Droplet in London). DigitalOcean is a US company; its DPA relies first on the Data Privacy Framework's UK Extension, then a UK addendum, and does not promise to keep data in London (0068).
- **Caddy** (the web server in front of the app) has no access log for Vestagraph; its error entries have the visitor's address, the requested address and the headers removed by a global filter, at INFO level (infrastructure `wiki/vestagraph-deployment.md`, "The Caddy Global Block", decision D4).
- **The app** (the `web` and `api` containers) never receives the visitor's IP address: Caddy removes `Cf-Connecting-Ip`, `X-Forwarded-For` and the related headers first (same page, decision D9). Their logs hold no postcode or IP address (0014; `packages/vestagraph-api/src/vestagraph_api/log.py`).
- **How long our logs are kept:** no period in days is set anywhere. The app containers use Docker's `json-file` driver, 3 files of 10 MB each per container (`deploy/compose.yml`), so old lines are overwritten by size, not by date. Caddy's own container log on the server has no size limit yet (infrastructure page, "Known drift"; it is aligned "at the next planned Caddy recreate"). No journald setting for these containers was found in the infrastructure repository (searched: `wiki/log-retention.md`, `wiki/vestagraph-deployment.md`, `ansible/roles/docker`, the Phase 21 and 27 plans). **Missing fact for the founder:** whether to state retention as the size rule ("kept until newer entries replace them, up to 30 MB per service") or to set a period (for example a daily `logrotate` with a fixed count, as the sandbox proxy log has) in an infrastructure change first.
- **Neon** is not created yet (group B), so it is not named; group B's pull request adds it.

## What About the data shows (D3)

| Part | Shown | From |
|---|---|---|
| Page label | "Sample data" at the top, saying the facts and dates are from a made-up town | FE-106, FE-105's label |
| One row per topic the area check uses, in `pilot-topics.json` order | Topic name; each distinct source of that topic's records with its recorded label (for example "Synthetic sample, shaped like the NaPTAN stop data") and "Data from <date>" from `source.date`, several dates joined as the board does ("January 2025 and 23 October 2026") | bundled copies `frontend/src/lib/generated/postcode-area.json` and `pilot-topics.json` |
| Opened row | What it can't tell you (`doesNotEstablish`), coverage (`coverage`), method where a record holds one (`distanceMethod`, `walkingMethod`), and the record's own `link` where it has one (for example radon's UKradon link) | the same records |
| Link, licence, attribution | "Link not recorded yet", "Licence not recorded yet" (proposed wording, copy review) for every source that has none, which is every sample source today | FE-106, rule 1 |
| Flood | GOV.UK flood warnings link (DA-12 reversed for the pilot, 0061) only if a record holds it; otherwise not shown | 0061, records |
| Not shown in D3 | Map-layer sources (flood zones, surface water, listed buildings, conservation areas, noise: maps are not in batch 1), "How priorities are checked" (priorities not built), the energy certificate register (energy page is a stub), City Explorer's sources (AREA-49), "We don't hold this yet" rows | FE-105, PD-22, AREA-49, AREA-50 |
| "How At a glance is counted" | Only if ticket B ships At a glance; wording from the GLANCE scenarios at the copy review | AREA-25, B |

**Facts missing (said plainly on the page, not invented):** every sample source's official link, licence and attribution (the fixtures hold none; DA-05's register does not exist yet); edition years shown on the board (radon 2022, broadband January 2026, noise 2021) are in record values (`value.edition`, `value.snapshot`), not in `source.date`.

## The agent's calls (open to the founder)

1. The assessments are decision record 0069 (above).
2. D1 is records only; the PRIV specification changes go into D2 with the page (above).
3. Not-live PRIV scenarios stay, commented and out of the e2e run lists; new ones start at PRIV-22.
4. Each live section carries its own basis and keeping period; no separate table.
5. The mail-service sentence reuses the existing guard string "To be written before launch (SE-02)" with the label "Placeholder · the mail service that receives privacy@ email", so `tools/launch_placeholders.json` and the guard do not change. PRIV-01's intro line stays while it remains.
6. The rights section is written from 0063 §7 and the ICO's guidance, not left as a placeholder: SE-02's "other rights" waited on the lawful basis, which D1 records.
7. D2 is treated as a **founder merge** as well: it publishes the lawful basis of each processing, which is the public form of D1's record (the founder-only list names "privacy rule tables"; if unsure, treat it as founder-only). D3 is an agent merge.
8. About the data shows the fixture's own source label (which already says "Synthetic sample, shaped like …"), not a short real name such as "NaPTAN" as on the board, so the page never reads as if we hold the real dataset. A deliberate gap against the board, for the copy review.
9. About the data reads only the two bundled copies; map layers join with the map.
10. No canvas edits: the Privacy boards keep 14 sections. "Words follow specs" (founder, 30 Nov 2026), and the founder decided the scope in SE-13; the board-to-scenario map notes the gap.
11. New ABOUT scenarios go in a new file `docs/specs/pilot/about-the-data.feature`, so they cannot collide with AREA IDs that ticket B may add.

## Risks found while designing (for the founder and tickets B and C)

- **Report a problem's per-IP limit (decided 6 Dec 2026, #484).** The API never receives the visitor's address (Caddy strips it, infrastructure decision D9), so it applies no per-IP limit. Founder's choice, prompt window: "Free: existing rule + bot check (Recommended)": limiting one person is Cloudflare's existing `/api/` rule (60 requests per 10 seconds per IP address) plus the ALTCHA bot check on every report, and the API adds an overall cap of 60 reports an hour for the whole site. The notice describes these, not a per-IP limit of its own.
- **ALTCHA's "no cookies" claim** is the vendor's; 0063 asked for it to be checked before the notice repeats it (the "human interaction signature" collector). The agent could not read ALTCHA's widget documentation on 5 Dec 2026 (the page returned no text).
- **Article 13 for the privacy mailbox:** the mail service and how long request emails are kept are both undecided.

## Left to the builder

- D2: confirm from B's and C's merged code which links carry the postcode, whether Recent postcodes and an area-check count are live, whether #484 has been decided and built, and whether C builds an overall cap and with what value (drop the overall-cap sentence if it builds none), and what the ALTCHA widget stores; write only what is true then. Re-read Cloudflare's DPA page and the ICO pages cited in D1 before the copy review.
- D3: the module's exact shape (see the plan's Interfaces), the date joining, the row order and the wording of "not recorded" lines (copy review).
- The copy-review list in the plan, for WW-33's end-of-batch review.
