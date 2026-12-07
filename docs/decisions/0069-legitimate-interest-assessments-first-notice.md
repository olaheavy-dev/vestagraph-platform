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
- **Balance:** visitors expect a website to receive their address to answer them. Nothing is used for adverts, profiling or sale (0063 design, anti-goals). The risk is that two US companies (Cloudflare and DigitalOcean) handle the address. Safeguards: DigitalOcean's DPA relies on the Data Privacy Framework's UK Extension, then a UK addendum, and does not promise to keep data in London (0068); Cloudflare's customer DPA relies on the UK extension to the EU-US Data Privacy Framework and otherwise the EU standard clauses, with clause 6.2(b)(i) saying "The EU SCCs shall be deemed amended as specified by the UK Addendum"; clause 1.1(q) defines "UK Addendum" as "the International Data Transfer Addendum (Version B1.0) issued by the Information Commissioner's Office" ([Cloudflare customer DPA](https://www.cloudflare.com/cloudflare-customer-dpa/), version 6.4, effective 3 April 2026, text re-read 5 Dec 2026). The founder is asked to confirm that the Cloudflare account is under this DPA.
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
**Personal data:** none that the API can tie to a person (it never receives the IP address, Assessment 1); the ALTCHA proof their browser works out; the report itself (source, topic, a public record ID only where REPORT-21 allows, council or area code, reason), which names no person.
- **Purpose:** to find facts that may be wrong, out of date or missing, so they can be checked (rule 1); and to stop one actor flooding the counts (the bot check and an overall cap of 60 reports an hour, BE-50).
- **Necessity:** a daily count per fact and reason is the least that shows what needs checking: no free text, no postcode, no time finer than the day, no row per report (FE-74). The protection against abuse is the bot check (ALTCHA), which runs on our own server so no outside company sees the visitor (BE-42), the check that the reported record exists (REPORT-31) and an overall cap of 60 reports an hour for the whole site (BE-50). Limiting one person is the existing `/api/` edge rule (60 requests per 10 seconds per IP address, applied by Cloudflare, not a new rule; #484, revised 6 Dec 2026), because Caddy removes the visitor's address before the request reaches the API (infrastructure decision D9), so the API cannot apply a per-IP limit itself. Because of this, the API holds no IP address for Report a problem.
- **Balance:** the visitor chooses to report; nothing identifying is kept; the counts are never published (REPORT-29). Once counted, the totals are not personal data (0063 design §5).
- **Keeping:** used proofs in memory until they expire (BE-42); the counts in the API's memory, lost on restart, until the database exists, then 90 days (BE-50, REPORT-28); each finished day's counts are also written to the API's log once a day and at shutdown (a count holds no personal data), and the log is kept by size (3 files of 10 MB).
- **Outcome:** legitimate interests apply.

## Privacy requests
Answering a request sent to privacy@vestagraph.co.uk is on legal obligation (0063 point 9), answered within one month (0063 design §7). The mail service and how long request emails are kept are decided when the founder sets up the mailbox (SE-13); the notice carries a placeholder until then.

## Rights that follow
Because the basis is legitimate interests, visitors have a qualified right to object; the ICO says the controller may refuse only if it can "demonstrate compelling legitimate grounds for using the information, which override the person's interests, rights and freedoms" or "show that the processing is for the establishment, exercise or defence of legal claims" ([ICO: right to object](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/individual-rights/right-to-object/), read 5 Dec 2026). Data portability does not arise (0063 design §7). We hold almost nothing that identifies a visitor, so we act on a request when the person gives enough to find their data (UK GDPR Article 11(2), as 0063 point 5 does for chats).

## Decision
To be completed by the founder: accept the three assessments, confirm the Cloudflare DPA, confirm that DigitalOcean's DPA (an addendum to its terms of service, which 0068 left for group C to confirm) is accepted, and choose how our log keeping is stated (by size, or a period set first in the infrastructure repository).

## Consequences
- The Privacy notice states legitimate interests, and these interests, for the three processing kinds (D2), and the rights wording above.
- **Revisit when** a feature opens (its pull request adds its own assessment: chat, maps, energy certificates, ChatGPT and Claude, device storage), the database is created (group B: Neon is a new recipient), the API runs more than one copy (0063), or the project starts trading.
