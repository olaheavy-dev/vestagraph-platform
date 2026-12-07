# The Check an area result page (part of #153): design

Date: 5 Dec 2026. Size: a project, three pull requests (B1, B2, B3). Status: founder's answers given in the batch round (WW-33, 5 Dec 2026; register lines FE-105 and PD-22); the agent's calls below are listed for the founder to check at the end-of-batch review. Ticket B of the current batch (`docs/planning/status.md`, "Start of the next session", item 0000). Follows the [web app shell design](2026-11-30-web-app-shell-design.md), the [board parity design](2026-12-01-board-parity-design.md) and the [pilot API design](2026-11-26-pilot-api-design.md) (the `POST /api/area-check` contract).

## Intent and why

`/area` is a draft stub today: it shows the postcode from the fragment and a "Page not built yet" box, so the landing's search box and "Try a sample" lead nowhere. Check an area is the product's first public job ("What is around this postcode?", decision 0046). This change builds the real page: the postcode form, every state of a check, the result (At a glance, the topic rows, the gaps, the "Check this" rows, How we got this), each topic's detail as a phone sheet or desktop panel, and Share. It is built for real answers from the API, so opening the check later (the Privacy notice, SE-12 and SE-13) changes no page code; until then the three sample postcodes show the result from the web app's own copies of the fixtures.

## The picture

```mermaid
flowchart LR
    F["#postcode=… or #sample<br/>(read in the browser only)"] --> C{"Sample postcode?<br/>NB1 4XY, NB7 1RR, NB9 9ZZ"}
    C -- yes --> S["Bundled fixture copies<br/>shaped as found / notFound<br/>'Sample data', no request"]
    C -- no --> A["POST /api/area-check<br/>(typed browser client, body only)"]
    A -- "200 found / notFound / notCovered" --> R
    A -- "503 'Not available yet'" --> X["Plain 'not available yet' line"]
    A -- "anything else, network" --> E["Couldn't load this · Try again"]
    S --> R["Result view (tested pure code)<br/>B2 rows, B3 sheets and panels"]
```

## The founder's choices (5 Dec 2026, prompt windows; FE-105, PD-22)

- **Closed check:** "Just build it we will do the privacy right after". The page is built for real results and calls the API; while `AREA_CHECK_OPEN` is off a non-sample postcode gets a plain "not available yet" message, worded in the end-of-batch copy review, with no designed state. The Privacy notice and opening the check follow straight after.
- **Sample data:** "Bundled fixture copies (Recommended)": NB1 4XY, NB7 1RR, NB9 9ZZ and "Try a sample" come from the web app's fixture copies with the "Sample data" label and send no request.
- **Controls without pages:** "Build Share, leave others out (Recommended)": Share is built with the result header; Compare, Set priorities, Ask about this area and Print stay out until their tickets (a listed gap against the boards). The City Explorer link stays out too.
- **Maps:** not in this batch (the sample data has distances, no coordinates).
- **Stub pages (PD-22):** "Decide at go-live (Recommended)": links to the energy certificate and chat stubs stay; the result's energy certificate row links to `/energy-certificate` as drawn.
- Given with the ticket: Report a problem is ticket C2 (this page leaves it a hook); Recent postcodes' "add on a found check" (RECENT-07) is ticket C1 (this page raises an event for it).

## Goals

1. **B1, the data path and states.** The page reads the fragment (`#postcode=…`, `#sample`, and `&topic=…` from B3), checks the postcode with the FE-90 complete-postcode rule, and shows one state at a time: the form with the inline format message (AREA-04), loading skeletons per topic (AREA-06), not found (AREA-05), not yet covered with the nation (AREA-08), couldn't load with Try again (AREA-19), offline (AREA-30), the closed check's line, and a found result (header and topic names in B1; full in B2). The stub's "Page not built yet" box and `AreaFragment` go.
2. **B2, the result layout and Share.** At a glance (phone tiles; desktop row of four facts and the counts line), the jump row (desktop), one summary row per topic in registry order with its level and source stamps, gap lines, the flood link row, the "Check this" rows, "Not yet covered here", "Gaps on this page", the right column (Check in person, places nearest first), the outbound Google links with "Google will see this postcode", How we got this, Coming next, and Share in the header (SHARE-01 to SHARE-05).
3. **B3, topic details.** Each topic opens as a bottom sheet on a phone and a panel in place of the right column on desktop, one at a time, in the B29 order (headline, facts with the area each covers, gaps, What to do next, Explain this "not yet available", source stamps); the fragment names the open topic; Escape and Back close it and focus returns to the row. Each fact and gap in a detail renders an empty Report a problem slot for C2.
4. Every figure, distance, count, date and summary line comes from the API answer or the bundled copies (`area-result.json`, `postcode-area.json`, `pilot-topics.json`), shaped by tested pure functions; nothing is typed by hand (rule 2) and a gap never reads as zero, none or clean (rule 7).

## Non-goals

- Maps of any kind (header map, Map screen, the Schools panel's map), Compare, Set priorities, Ask about this area, Print, the City Explorer link, the desktop header's search box (a shell change).
- About the data (ticket D, FE-106), Recent postcodes (C1), Report a problem's form and API (C2, BE-50), place search.
- Opening the check (`AREA_CHECK_OPEN`), the Privacy notice section for it (SE-13), and any API or contract change.
- AREA-28 (postcode service down) and AREA-29 (rate limited): parked until the API contract defines them (see "Open items").

## Anti-goals

- The postcode in the query string, a request URL, a page title, the Referer or a log (decisions 0014, 0046; AREA-03, AREA-15, SHARE-05). The postcode travels only in the POST body.
- A request for a sample postcode, or a sample result without "Sample data".
- A summary, gap or figure worked out in the browser: the page selects and formats inputs and engine outputs, never calculates (no totals, averages, rounding of money or distances).
- "Not available yet" shown for any failure other than the closed check, or "We couldn't find that postcode" for a failure.
- The generated data files in the browser bundle for every visitor.

## Constraints

- Contract: `packages/vestagraph-api/openapi.json` (`Found`, `NotFound`, `NotCovered`; 422 and 503 problem bodies), through `frontend/src/lib/api/schema.d.ts` and the browser client. After #439 the client's base is `""` and it requests `/api/area-check`; the Next proxy forwards `/api/*` with the prefix kept. B1 starts after #439 merges.
- The FE-90 complete-postcode rule (`frontend/src/lib/postcode.ts`) decides whether the `/area` field and a fragment are searched.
- FE-20, FE-26 (one thing at a time), FE-27 (metres under 1 mile, miles from 1 mile; the engine's `display` strings), FE-33 (source stamp: icon, name, no status word, no date; the ↗ link is held back by FE-107), FE-34 (limits on About the data, a short How we got this), FE-11 (outbound links name the site and say they carry the postcode, `rel="noreferrer"`), DA-14 (each fact at its published level), decision 0061 (flood warnings are a link row), 0054 (no scores of ours).
- No new packages: `react-aria-components` (dialogs, focus), `openapi-fetch` and the existing shell (InnerPage, Display, `useIsPhone`) cover it.
- e2e: playwright-bdd against the production build at 390 and 1440 px, light and dark; scenarios run only when listed in `frontend/e2e/in-scope.ts`. There is no API in the e2e run, so every request to `/api/area-check` is mocked.

## Approaches

- **A. A client component that checks in the browser, samples from bundled copies (chosen).** The fragment is read in the browser only, so the postcode never reaches our server's page request. Sample answers are built from the generated copies and loaded with a dynamic `import()` only when a sample is checked; the topic registry comes from the server page as a prop.
- **B. A server-rendered result** (`/area/[postcode]` or a server action). Ruled out: the postcode would reach the server's request line or logs (0014, AREA-03).
- **C. Samples through the API too.** Ruled out by the founder ("Bundled fixture copies"); it would also show nothing while the check is closed.

## The agent's calls (for the founder to check)

1. **Agent calls already made with the ticket:** the e2e tests mock `/api/area-check` with contract-typed `notCovered` and `notFound` answers, for an FE-90-complete synthetic `NB` postcode that is not a sample (no Welsh postcode is invented; the WALES-1 home's `ZZ1 0AA` is not complete under FE-90); AREA-28 and AREA-29 are parked.
2. **Which postcodes are samples:** the postcodes in `postcode-area.json` with nation `england`, and its `unknownPostcodes` (today NB1 4XY, NB7 1RR, NB9 9ZZ). `#sample` is NB1 4XY (its `role` is `sample`). A sample is answered from the copies even once the check opens.
3. **Closed versus failed:** a 503 whose problem `title` is "Not available yet" is the closed check; every other non-200 (422, 429, 500, another 503), a network error or a 200 with an unknown `state` is "Couldn't load this · Try again". Until AREA-29 is specified, Cloudflare's rate limit (429) reads as Couldn't load.
4. **The fragment grammar:** `#sample` or `#postcode=<encoded>`, optionally followed by `&topic=<topic key>`. Opening a topic pushes a history entry, so Back closes it; Share's link never carries the topic (SHARE-04). A change to the topic part alone never re-runs the check.
5. **Share** uses the device's share sheet when `navigator.share` exists and copies the link otherwise; a cancelled share sheet shows nothing; a refused copy shows the link in a selected field (SHARE-03).
6. **The found event for C1:** the result raises `onFound(postcode)` once per found answer (sample or API, the tidy postcode), never for not found, not covered, closed or a failure. C1 wires it; nothing is stored in this ticket.
7. **Report a problem hook for C2:** each fact and gap in a topic's detail calls an optional `renderFactAction(fact)` slot, placed after the fact and before its source stamp (TOPIC-42), with the fact's record ID, topic key, record topic, status, source and council. Summary rows and the energy certificate row have no slot.
8. **Source stamps (changed 6 Dec 2026, FE-107):** the founder chose "Sample label, no link": until the licence register (DA-05, group B) records each real source, a stamp shows the record's own source label verbatim ("Synthetic sample, shaped like the NaPTAN stop data") with an icon chosen by the record's topic, and no official link or ↗, on this page and on About the data, so made-up figures are never presented as coming from a real dataset (rule 1). The hand-mapped real names and URLs were removed. AREA-26's wording (a link with ↗) is not met on purpose; the official *service* links the specs require (flood, planning, energy certificate and the like) are not stamps and stay.
9. **Fixed official links** not held in the data (GOV.UK flood warnings, long-term flood risk, the council's planning team, UKradon, Google Maps) live in one cited table. If Google's documented Maps URLs offer no satellite view for a postcode without coordinates, "Satellite view ↗" is left out and AREA-18 moves to the out list with a `noticed` issue.
10. **Gap lines:** a `source-failed` record reads the approved "Not known right now" with "We don't hold a current copy of this source." (and, for flood, "This is not the same as no flood risk."); a `no-record-in-source` or `not-covered` record quotes its own label as recorded, "(synthetic)" included.
11. **At a glance's four desktop figures** are, per slot (nearest bus stop, railway station, nearest GP surgery, primary school), the record with the smallest engine-made `metres`, compared as exact decimals; for the sample this gives the records AREA-38 names. A slot with no record says "Not known", never a zero.
12. **Real results** have no place name (the contract carries none): the header shows the postcode and "England" only; the sample shows its `placeName` and "Sample data: a made-up town".
13. **Money** is shown as published: pounds with a thousands comma and pence only when not `.00`; never rounded.
14. **"Every source unavailable"** (AREA-31, AREA-34) is shown when every counted topic is `not-known`; its e2e answer is the NB7 1RR sample with every record made `source-failed` by a small, unit-tested test helper.
15. **Not found is not a result:** a sample postcode that is not found (NB9 9ZZ) shows the not found state and no "Sample data" label; the label marks a result built from the bundled copies (B1 review, 5 Dec 2026).
16. **No draft markers** on the new words: they come from the specifications and boards, and the words that do not are listed for the copy review below. The page holds no launch-guard string once B1 lands.
23. **A sheet is at most 40 rem wide and centred (B3 visual review, P2-2):** at 1024 px and wider with Large or Larger text a full-width sheet ran 1438 px across.
24. **The desktop panel stays in view (B3 visual review, P2-3):** the right column's panel is sticky (`top-4`) with its own scroll, so the whole panel is visible and opening a lower row does not move the page away from that row.
17. **Sheet or panel (B3):** a topic opens as a bottom sheet below a window of 74 rem and as a panel in place of the right column from it. The right column only shows from a container of 70 rem (a window of 74 rem), so a panel has nothing to replace below that. The window is measured against 74 times the page's own text size (Large text is 19 px, so 1406 px), not a media query in rem, which always uses 16 px; a tablet therefore gets the sheet, not only a phone (the specifications say "phone" and "desktop").
18. **Where a limit shows (B3):** the specifications disagree about where a record's limit (`doesNotEstablish`) goes. Radon, broadband and school admissions put it under the fact (TOPIC-27, 31, 46), so it shows there. Buses, flood counts, council tax, air quality and connectivity put it in "How we got this, not under the fact" (TOPIC-44, 50, 52, 54), so How we got this now lists those records' own limits under their topic. Other records' limits stay on About the data (FE-34).
19. **Facts a topic cannot show (B3):** a recorded council-rent record holds only a council code (open item 2), so it has no fact in Housing affordability (its gap, when there is one, is shown). A school's inspection and admissions are facts of their own (so each can carry C2's slot) drawn inside the school's card; the neighbourhood team is a fact of the first crime record that names it.
20. **The sample's own tags (B3):** "(synthetic example)" and "(to confirm from the download)" are dropped from the values a detail shows, as "(synthetic)" already is; the "Sample data" label says the figures are made up, and a real answer carries none of these tags. The headline lines (the row's own, B2) are left as they were.

## Scenario coverage

| Pull request | `@ui` scenarios it adds to `IN_SCOPE` and `IMPLEMENTED` |
|---|---|
| B1 | AREA-03, AREA-04, AREA-05, AREA-06, AREA-08, AREA-15, AREA-19, AREA-30, AREA-52; SHARE-06, SHARE-07; DISP-01, DISP-03, DISP-05, DISP-06 |
| B2 | AREA-07, AREA-10, AREA-11, AREA-13, AREA-14, AREA-18, AREA-21, AREA-24, AREA-26, AREA-27, AREA-31, AREA-34, AREA-39, AREA-40, AREA-41, AREA-47; GLANCE-08, GLANCE-09, GLANCE-10; SHARE-01 to SHARE-05; DISP-02, DISP-04; TOPIC-12, TOPIC-35 to TOPIC-39, TOPIC-41 |
| B3 | GLANCE-07; TOPIC-02, TOPIC-04, TOPIC-06, TOPIC-07, TOPIC-08, TOPIC-10, TOPIC-13, TOPIC-15 to TOPIC-19, TOPIC-21 to TOPIC-25, TOPIC-27, TOPIC-28, TOPIC-31, TOPIC-44, TOPIC-46, TOPIC-48, TOPIC-50, TOPIC-52, TOPIC-54 |

AREA-52 passes because "Ask about this area" is not built; it stays true when it is. LAND-03 and LAND-04 keep passing (both open sample postcodes, so no request is made).

**Stay out, with the reason:**

| Scenarios | Reason |
|---|---|
| AREA-09, AREA-33, AREA-36, AREA-37, TOPIC-14 | They assert a map (FE-105: no maps this batch). The place header of AREA-37 is built without it. |
| TOPIC-01, TOPIC-03, AREA-43 | They assert the map (in the topic order, or "the map stays in the header"). The behaviour they describe (the order of the other parts, the panel replacing the right column, one at a time, focus, Escape) is built and pinned by B3's own tests. |
| GLANCE-06, AREA-42 | They assert "What matters to you · Set priorities" or "Ask about this area" (left out, FE-105). |
| AREA-12, AREA-16, AREA-17, AREA-20 | Print (FE-105). |
| AREA-48, TOPIC-33 | The City Explorer link (FE-105); TOPIC-33's council-wide rent is also not in the answer (open item 2). |
| TOPIC-34 | Its second half quotes `council-result.json`, which neither the answer nor the bundled copies hold (open item 2). |
| AREA-51, AREA-53 | Ask about this area (FE-105). |
| AREA-25, AREA-44, AREA-45, AREA-49, AREA-50 | About the data's own page: ticket D (FE-106). |
| AREA-28, AREA-29 | Parked until the API contract defines them. |
| AREA-32, AREA-35 | No border fixture and no contract field for a search that crosses a border (B9). |
| TOPIC-09 | The search distance is not in the answer (open item 1). |
| TOPIC-11 | No reviewed Explain this text exists yet (AI-12); TOPIC-24 is built. |
| TOPIC-42 | Report a problem: ticket C2, on B3's slot. |
| RECENT-01 to RECENT-14 | Recent postcodes: ticket C1, on B1's `onFound`. |
| NEAR-06 to NEAR-17 | The home's Nearby page (`/homes/[slug]/nearby`), not this route; the shared topic behaviour is covered by the AREA and TOPIC scenarios. |
| AREA-01, AREA-02, AREA-38, AREA-46 and the other untagged scenarios | Data scenarios, already run by pytest-bdd. |

## Open items (listed, not decided here)

1. **The search distance** ("No supermarket found within 3.1 miles in this source", the sparse area's "within 3.1 miles") is `SEARCH_LIMIT_METRES` shown by `display_distance` in Python, and neither `area-result.json` nor the API answer carries it. Until the result contract carries it, gap lines quote the record's label without a distance and TOPIC-09 stays out.
2. **The council** (code and name) and the council-wide rent are not in the `Found` answer: the code is only inside a recorded council-rent record, the rent caption is in `council-result.json`. C2 needs the council for every fact (BE-50: source, topic, record and council must exist together). Until the contract carries it, `FactContext.council` is taken from the result's local-authority records (name from the level's `areaName`, code from a council-rent record when recorded, otherwise `null`), and the rent line is left out.
3. **The place name** of a real postcode is not in the answer (agent's call 12).
4. **AREA-28 and AREA-29** wait for the contract to define the postcode service's failure and the area check's own rate limit.
5. **Batch overlap:** item 0000 lists "Share a link" under C as well; FE-105 puts the result's Share in B (SHARE-01 to SHARE-07), so C should not rebuild it.

## Left to the builder

- Component internals, styles (from the boards and the existing tokens), and how the skeletons are drawn.
- The exact shape of the source-stamp and fixed-link tables, within agent's calls 8 and 9.
- Which heading is the page's one `h1` in each state (the form's "Check an area", the result's postcode).
- The board-parity values (computed styles measured from the boards, as the board-parity design did).
- Whether a topic sheet uses react-aria's `Modal` or `Dialog` with a custom sheet, as long as focus is held, Escape and Back close it and focus returns to the row.

## New words for the end-of-batch copy review

Words not quoted from a specification or a board, each proposed by the builder in the pull request that adds it:

1. The closed check's line (503), and whether it offers "Try a sample".
2. The postcode form's message when the text is incomplete in a way other than the one drawn ("This one is missing its last character" fits only that case).
3. The right column's heading and line without a map (the board's "Places on the map" and "The numbers match the pins" no longer fit).
4. The headings of the lists a count opens (GLANCE-07) and of "Things to check in person" (GLANCE-08).
5. The Coming next panel's text for AREA-11 (saving a home, tracking questions and answers per home).
6. The share sheet's title and text (they must not hold the postcode).
7. The real result's header lines without a place name (agent's call 12).
8. The screen-reader names of the loading skeletons and of a topic sheet's or panel's region.
9. Two summary lines that cannot follow the board exactly: Places of worship (the data holds no building word such as "Church", so the line names the places) and Sold nearby (the street is not parsed from the address).
10. ~~The source stamp's name for the school admissions statistics~~ (withdrawn 6 Dec 2026, FE-107: stamps show the record's own label, so no stamp name is proposed).
11. **The closed check's line (item 1, as built in B1):** one line, "Checking a new postcode is not available yet.", with "Try a sample" as its action.
12. **Parked: the not covered state's action.** The AreaStatesPilot board's action "What England-only means ↗" has no target in the specifications (only CITY-20 names it). Until one is decided the state's one action is "Check another postcode" (focus to the field).
13. **Wording taken from the AreaStatesPilot board, not the specifications** (so the founder sees it once): the loading, not found, couldn't load, not yet covered and offline cause and reassurance lines, and the action "Check another postcode". Apostrophes are straight, as in the specifications' strings. The "Check" button's word is the builder's (the board draws a button with that word).
14. **Noise row (B2 review, P1-3): TOPIC-38's sentence assumes a map.** The spec says road noise "is shown as a layer on the map" and that "the source has no record of rail noise for this postcode". This batch has no map (FE-105) and the answer holds no noise record, so the row says only: "Road noise is modelled for 2021, not measured. We hold no noise figure for this postcode. For a home, check in person." (agent's ruling, rules 1 and 7). The founder decides the final wording, and whether TOPIC-38 changes, when maps arrive.
15. **For the founder's end-of-batch look review (B2 visual review, P3-4):** the Recent postcodes panel with its open consent text sits between the result header and At a glance. The RecentPostcodes board draws a form there; the AreaResult board does not. Where it belongs on a found result is the founder's call.
16. **Sentences beside a topic's facts (B3):** green space, "The Accessible Greenspace Standard is a voluntary standard, not a judgement." and "The figure is for the neighbourhood around this postcode, not this street or home." (TOPIC-48 asks for both but gives no wording); council tax, "The charges may include parish charges, so a home's bill can be higher or lower." (TOPIC-52).
17. **Labels in a detail (B3):** from the boards: the flood counts' "<category> likelihood" and "<type> properties", "Properties by flood likelihood", "Neighbourhood policing", the deprivation hints and "Rank among neighbourhoods in England"; builder's: "Premises with gigabit-capable broadband available", "Premises counted", "Snapshot", "Radon potential", "Edition", "Standard", "Published figure", "Median house price to median earnings", "Tax year", "Band A" to "Band H", "Route 12 to <destination>" (the specification's "<n> an hour at 8am, <n> at midday" is kept), "Year", "Measure", "Decile", and the crime categories' names, which are the police's own list (https://data.police.uk/api/crime-categories, read 6 Dec 2026; 15 entries, for example "Criminal damage and arson" and "Violence and sexual offences").
18. **Detail headings (B3):** "What to do next" (board) and "Explain this" (specification) as section headings; the "Ask: “…”" and "Check in person: …" item starts are the boards'.
19. **The screen-reader names of a sheet and a panel (item 8, as built):** each is named for its topic ("Flood"), and its close control is "Close".
20. **Wording the scenarios ask for that the data cannot bear (B3):** TOPIC-27's stamp "BGS and UKHSA" is replaced by the record's own label (FE-107), as AREA-26's; TOPIC-33 and TOPIC-34's rent line stays out (open item 2).
21. **For the founder's check (B3 review, P3-1):** call 20 drops the sample's own tags ("(synthetic example)", "(to confirm from the download)") in a topic's detail, while B2's row summaries still show them ("Class 2 (synthetic example), 2022 edition"). The two read differently for the same record until one rule is chosen.
22. **Stamps per fact (B3 review, P2-2):** each fact and each gap in a detail carries its own source stamp, after the Report a problem slot (REPORT-01), instead of one list at the end as the boards draw; a topic with neither lists its stamps at the end. The boards' look and REPORT-01 differ, so the founder may prefer to amend REPORT-01. `FactContext.shown` holds what the fact displayed (REPORT-31); `recordId` is Vestagraph's own id, for the client's lookup only (REPORT-21 stores the source's own identifier, waiting on #349).
23. **Flood's "Ask:" item (B3 visual review, P3-4):** the TopicPanelFlood board shows "Ask: Has the home or the street ever flooded..." under What to do next for NB1 4XY; the data has no flood gap question for that postcode (the question is asked only when flood is not known), so the page shows none. The founder decides whether the board or the rule wins.
24. **Flood's order and the sheet's focus (B3 visual review):** Flood draws "Flood warnings" with its link first, then the counts, then the long-term link, as the board does; a sheet opens with focus on its title.
