# Information Architecture: Vestagraph clickable prototype

**Phase 3 of the design flow, 11 Nov 2026.** Built on `DESIGN_BRIEF.md`, doc 03 §3 (navigation and glossary), §4 (stories) and §5 (screens and required states), and the fixtures in `packages/fixtures/data/` (`snapshot.json`: two stories, four steps each, snapshot date 23 Oct 2026). There's no app code yet; the Next.js App Router routes below are the target structure (FE-01, #73).

**Founder decisions (11 Nov 2026):**
- **My move is the main view** (the 80% screen).
- Story steps are moved through with a **labelled demo timeline**.
- Addresses are **readable, with the step in the URL**.
- The assistant is a **contextual "Ask about this home"** inside each home, not a top-level tab.

**Maximum depth:** three levels (My move → home → tab), with detail opening as a sheet or a sub-page.

## Site Map

- **Public site at launch** (stage 5b, decision 0046)
  - Landing `/`: search first, with the area check as the main action (see Landing below).
  - City Explorer `/council/<council-name>`, and its neighbourhood page `/council/<council-name>#n=<neighbourhood-code>` (decision 0055; see City Explorer under navigation below).
  - **Check an energy certificate** `/energy-certificate` (pilot, DA-09, 13 and 18 Nov 2026; design `docs/superpowers/specs/2026-11-18-energy-certificate-design.md`, specification `energy-certificate.feature`, boards on the canvas page "Pilot · public area check", section "Pilot 7 · Energy certificate"): one home's certificate looked up by its 20-digit number, shown with only the register's open (OGL v3.0) fields. **The certificate number is never in the path, the query string or the `#` fragment** (ENERGY-39, decision 0014): the browser sends it only in a POST body, and our server's own request to the register carries it in the register's query string, a URL that is never logged (ENERGY-40, ENERGY-53), so a result can't be bookmarked or shared as a link and the printout is the way to keep it. Nothing is stored, and the page behaves the same signed in or not. Entry points (agent's calls, approved by the founder on 19 Nov 2026, DA-32): the area result's route-only "Energy certificate of a home" row in "Not yet covered here" (TOPIC-41; "Check this", never counted), the landing's link under the search box (LAND-21), and the area printout's "Not yet covered here" entry (PRINT-21), which prints the official GOV.UK address and links nowhere in the page.
  - **The chat** (pilot, decisions 0063 and 0064, register lines FE-85 to FE-88; specification `chat.feature`; boards on the canvas page "Pilot · Anonymous chat"): `/chat`, the chat page, with no sign-in. Its first state is the consent card ("Agree and start chat"); then the chat in the middle and the full area result in a side panel on the right (a modal sheet on a phone), with no sidebar and no history. It is reached by "Ask about this area" on each covered area result (Check an area, Nearby, Nearby > Schools), a link beside the postcode box on the landing, "Ask about this council" on each council page and "Ask more about this" under a topic. A postcode, a council, a message or a search word is never in any address, and nothing about the chat is kept on the device: the area is handed over in the page's memory, and a reload or a new tab starts again. *21 Nov 2026 (0063): the signed-in chat, `/sign-in`, `/account`, `/account/areas` and `/account/chats` wait until sign-in opens; their specifications (`sign-in.feature`, `account.feature`, `chat-signed-in-later.feature`) are kept for then, and the boards move to "Home workspace (later)".*
  - Check an area `/area#postcode=…`: postcode in, the Nearby topic summary out (without the commute row, which needs the household's own destination), with Summary and Map views and a download with sources. Saving a home appears only in a "Coming next · not available yet" panel until accounts exist (no active button). No account to use it. *16 Nov 2026 (0058): saving an **area** is live: the result has an active Save and the "Ask about this area" entry with its AI badge, which lead signed-out visitors to `/sign-in` and back (AUTH-15 to AUTH-17, AUTH-26); saving a **home** still waits.* The map pin is labelled **Postcode centre**; address pins are only for homes the user has chosen. **The postcode goes in the URL fragment, never the query string**, so it never reaches server, application or hosting logs (0014); on live data the API call sends it in the request body (POST), never in a query string or URL path. The first public page (decision 0046, accepted); in the prototype it runs on sample data.
    - **Form:** a persistent "Postcode" label, the placeholder "Enter a postcode" inside the box and no example hint under it (FE-37; the one box for a postcode or a town, 15 Nov 2026, is the landing's; this page's box stays postcode-only (agent's call, 17 Nov 2026; approved by the founder on 18 Nov 2026 (prompt window, "Keep all (Recommended)"); the City Explorer specifications of 17 Nov 2026 leave the one box to the landing, `01-landing.feature` LAND-01); this departs from the GOV.UK text-input guidance, which advises against placeholder text, so the label stays visible and the placeholder text meets 4.5:1 contrast), a "Check postcode" button, and the link "Try a sample".
    - **States:**
      - loading: a skeleton per topic, never empty rows;
      - invalid format: an inline message, and nothing is searched until the postcode is complete;
      - **postcode not found** (well-formed but unknown or terminated): "We couldn't find that postcode", with nothing else shown (no empty topics, which would look like a clean result, rule 7);
      - outside England: per-topic coverage (#158); until then a "Not yet covered" card;
      - our stored copy of a source is missing or failed (corrected 14 Nov 2026, C3: the pilot reads only our stored copies, never a source live, so asking again changes nothing until our next refresh): that topic says **"Not known right now"** in its own text (About the data says "We hold no current copy" in place of a date, FE-33 amended 14 Nov 2026) with "We don't hold a current copy of this source", a general line ("This doesn't mean there's nothing to report"; the flood topic says "This is not the same as no flood risk" for a failed flood risk lookup) and an official link where one exists, with **no "Try again"**; the other topics still show;
      - the visitor's own request to us fails (network, or our API down): "Couldn't load this · Try again". This is a different state and is never shown as "not found" or as an empty result;
      - **flood warnings** (register line DA-12, replaced 20 Nov 2026 by [0061](../../docs/decisions/0061-pilot-data-pipeline-postcodes-and-walking-times.md), founder: "Reason + link (Recommended)"): we keep no copy of live flood warnings. The flood row reads "Flood warnings change hour by hour, so we don't keep a copy." followed by the link "Check GOV.UK flood warnings ↗" to GOV.UK's "Check for flooding in England" service, then the long-term link "Check the long-term flood risk for this area on GOV.UK". The row shows no warning status, no check time and no "live", "clear" or "safe" label, and never says or implies "no warnings". The flood risk by postcode record is kept and can be Unavailable. The printout's Flood page adds "This is not the same as no flood risk." (PRINT-15). Earlier wording (refreshed every 15 minutes, "when we last checked", Old after 1 hour and off after 1 day) is superseded; see DA-12.
    - **Export** ("Print or save as PDF"): a print-ready designed report made **in the browser** from the results on screen, which the visitor saves as PDF from the print dialog, so the postcode never goes back to the server and no PDF package is needed (register FE-06, FE-21). Its contents, pages and rules are in `docs/specs/pilot/area-printout.feature` (PRINT-01 to PRINT-21) and the canvas board AreaExport; the older contents list was removed when the design pass replaced it (19 Nov 2026).
    - **Share, Compare and Recent postcodes** (pilot design batch, PR 1, 19 Nov 2026; specifications `area-share.feature`, `area-compare.feature`; boards on the canvas page "Pilot · public area check", section 'Pilot 8 · Compare, share, report'): the result's header has **Share** (the device's share sheet on a phone; on desktop it copies the link and says "Link copied"; the link holds only the postcode, after the `#`) and **Compare with another postcode**, which opens compare with this postcode first (FE-73). Under the search box, **Recent postcodes** is off until the visitor turns it on ("Remember postcodes on this device"); it keeps at most 5 postcodes on this device, each for at most 12 months (SE-08), never sends them to us, and is separate from "Remember councils on this device" (PECR, decision 0014). The landing's search box has the same Recent postcodes panel. Until the AreaResult boards are redrawn (plan Task 7), `ShareStates` draws the header controls.
    - **Report a problem** (FE-74; specification `report-a-problem.feature`): on each fact in a topic's details, not on summary lines. It offers a reason ("Wrong", "Out of date", "Missing something"), sends only the fact, the reason and the day, never a postcode, an address, a time or free text, and counts reports per fact per day (`problem-report-counts.schema.json`). It appears in the topic details on the area result, on compare, on City Explorer's council and neighbourhood pages, on the council compare, and in the side panel of the signed-in chat. It is not on the energy certificate page or on the chat widgets.
  - **Compare two postcodes** `/compare#<first postcode>,<second postcode>` (pilot, FE-73; specification `area-compare.feature`, COMPARE-01 to 39): the two postcodes in the order picked, topic by topic with each side's own facts and gaps, no ranking or winner. Both postcodes are after the `#`, never in a query string (so they are not sent to the server or logged, decision 0014). The exact form is the builder's; the rule is fixed. Share this comparison copies that address. It is separate from the prototype's compare, which moves to `/prototype/compare?homes=…` wherever both exist (FE-83).
  - How it works `/how-it-works` (pilot design batch PR 2, 19 Nov 2026; `pilot/public-pages.feature`, HOW-01 to HOW-14; boards `HowItWorks` and `HowItWorksPhone`): static text, no figures. Seven sections in order: What Vestagraph is, Where the facts come from (links About the data), What it never does, What "Not known" and the source stamp mean, Explain this (pre-written reviewed text, not AI), Use in ChatGPT or Claude (links the how-to page) and Report a problem (links the Privacy notice). At most one illustration.
  - About the data `/about-the-data`: every source with its icon, name and official link, the date of the data we hold (a source with no current copy says "We hold no current copy"), with no status word, and attribution; one general page, the same for every postcode, as topic rows (icon, name, source links, data date) that open to the topic's method, limits and coverage, with "How At a glance is counted" and "How priorities are checked" as rows at the top; a fact on the page carries just its source's icon, name and ↗ link (FE-33, FE-34, 14 Nov 2026). Dated note, 20 Nov 2026: About the data no longer shows when flood warnings were last checked, because no copy is kept ([0061](../../docs/decisions/0061-pilot-data-pipeline-postcodes-and-walking-times.md)).
  - Privacy notice `/privacy`: live before launch (0014, 0046). It is drawn in the pilot design batch (PR 2, 19 Nov 2026; `pilot/public-pages.feature`; boards `Privacy`, `PrivacyPhone`). *13 Dec 2026 (#606): the separate accessibility statement `/accessibility` was dropped (founder, 13 Dec 2026, in the batch 4 design elevation); its scenarios A11Y-01 to A11Y-09 were deleted on 15 Dec 2026 (#654).*
    - **Privacy notice** (SE-07): a draft until SE-02 is written. Fourteen sections in order: Who we are, What we collect and what we never collect, Remembering things on your device, Report a problem counts, The bot check, Rate limits, Links to other sites, Maps, Using Vestagraph in ChatGPT or Claude, Energy certificate numbers, The chat, Hosting and security (a placeholder until hosting is decided), Your rights, Contact. Decided facts are quoted from their records. *21 Nov 2026 (0063, 0064, 0065; PRIV-03, PRIV-04, PRIV-13, PRIV-14, PRIV-20, PRIV-21):* Who we are names the controller and privacy@vestagraph.co.uk; The chat, Your rights (privacy@, withdrawing consent, complaining to the ICO), Contact (privacy@vestagraph.co.uk), the chat's lawful bases and its keeping periods are written out, and these chat parts are a launch blocker for the public chat. The parts still undecided (for example Hosting and security, PRIV-19, and the rights wording beyond the chat) stay labelled placeholders reading "To be written before launch (SE-02)". **Maps** (decision 0059, DA-37): the basemap tiles come from OpenFreeMap's public servers, which (and Cloudflare, its possible CDN) receive the visitor's IP address and the area around the postcode checked under their own policy; the notice may quote that policy, and our lawful basis and retention wording are placeholders. *20 Dec 2026 (0071, SE-15): the contact is hello@vestagraph.com, not privacy@vestagraph.co.uk, and the mail service and the 12-month keeping period of request emails are written, so the built notice has no placeholder.*
  - Account features appear only as "coming next" until they are live. *19 Nov 2026 (0058): in the pilot, sign-in, accounts, saved areas and chats are live, drawn on the canvas page "Pilot · Signed-in chat"; "coming next" applies to the home workspace's account features only.* *21 Nov 2026 (0063): that is superseded: the pilot has no sign-in, accounts, saved areas or kept chats; only the anonymous chat (`/chat`) is live, and every account feature is "coming next" or later.*
- **Prototype only** (private, decision 0045)
  - Example home `/example`: choose the buyer or renter example, then go to My move in that story.
  - Costs and comparison `/costs-and-comparison`: explains what Vestagraph works out and what it doesn't.
  - Sign in: simulated, labelled as such. It shares the route `/sign-in` with the real sign-in, which waits until sign-in opens (0063, 21 Nov 2026); once it does, the real page wins that route, and the simulated prototype screen is at `/prototype/sign-in` wherever both exist (register line FE-79). Until then the pilot has no `/sign-in`.
- **Check a home**
  - Choose buying or renting, then search the address `/check`
  - Confirm the exact home `/check/confirm?q=…`: matching units, a map pin, or "can't find it" (manual entry).
  - Not yet covered `/check/not-covered?q=…`: Wales, Scotland or Northern Ireland (WALES-1), with an illustration.
- **My move** `/move?story=buyer&step=1`: the main view across every home.
  - Homes list `/homes`: every home record. On a phone this is the same content as My move, grouped.
  - Compare `/prototype/compare?homes=flat-2-14-mill-court,9-orchard-row&step=1`: up to three homes. The pilot's Compare two postcodes owns `/compare` (line 33), so the prototype's compare is at `/prototype/compare` wherever both exist (register line FE-83).
- **Home record** `/homes/[home-slug]?step=n`
  - Overview `/homes/[home-slug]` (the default tab)
  - Nearby `/homes/[home-slug]/nearby` (list, the default)
    - Map view `…/nearby?view=map&selected=[area-item-id]`
  - Costs `/homes/[home-slug]/costs`
    - The working behind a category opens in a sheet: `…/costs?line=[figure-id]`
  - Viewings `/homes/[home-slug]/viewings`
    - A viewing note `…/viewings/[note-id]`
  - Questions `/homes/[home-slug]/questions`
    - Question detail `…/questions/[question-slug]`
    - Reply check `…/questions/[question-slug]/reply/[reply-slug]`
  - Documents `/homes/[home-slug]/documents`
    - Document and findings `…/documents/[document-slug]` (switch between the original and the findings)
  - Activity `/homes/[home-slug]/activity`
  - What changed (the hero moment) `/homes/[home-slug]/what-changed?step=n`
  - Evidence sheet: an overlay on any home page, `?evidence=[evidence-id]`
  - Ask about this home: an overlay, `?ask=1` (designed and static in the prototype, #78)
- **Share or snapshot** `/homes/[home-slug]/share` (a preview of what's shared, plus permissions; simulated)
- **Account menu (utility)**
  - Settings `/settings`: theme (light, dark, system), household members (simulated)
  - Plan `/settings/plan`: Move pass, a labelled simulated boundary (doc 02 §8)

**Home slugs** come from the fixture addresses:
- `flat-2-14-mill-court` (B1)
- `9-orchard-row` (B2)
- `flat-5-3-station-road` (R1)
- `21-canal-street` (R2)
- `7-harbour-mews` (WALES-1, not yet covered)

## Navigation Model

- **Primary navigation:**
  - **Public site (0046):** How it works · About the data · Sign in (once accounts exist), with the postcode box as the primary action.
  - **Prototype only:** How it works · Example home · Costs and comparison · Sign in (simulated), plus **Check a home**.
  - **Signed in (simulated):** **My move · Homes · Compare**, plus a persistent **Check a home**. That's three items, which is the maximum.
- **Secondary navigation (inside a home):** tabs, Overview · Nearby · Costs · Viewings · Questions · Documents · Activity. Detail opens from the fact or finding that raised it (an evidence sheet, a question, the working behind a line).
- **The example story timeline (demo control):**
  - A slim bar on My move, on every page of an example home, and on Compare: **"Example story · Demo: Step 1 · 2 · 3 · 4"**. Each step shows a one-line caption from `snapshot.json`, for example "Offer accepted; the conveyancer receives the management pack".
  - Moving forward sets `?step=n` everywhere.
  - When a step changes a figure or a status, a "What changed" link appears.
  - It's visibly a demo control: never part of the product's own chrome, and never on non-example homes.
- **Utility navigation:**
  - an account menu (settings, theme, plan, sign out);
  - a "Sample data" label on every example screen;
  - **Ask about this home**, a contextual entry inside a home (sheet or side panel).
  - **City Explorer** (pilot, decision 0055; design `docs/superpowers/specs/2026-11-15-city-explorer-design.md`): a council page at `/council/<council-name>` (for example `/council/northbridge`), found by council, city or town name, leading with what it costs; its neighbourhood map leads to a **neighbourhood page** at `/council/<council-name>#n=<neighbourhood-code>` (the code after the `#`, so it never reaches our logs; founder, 15 Nov 2026: "Code after # (Recommended)") showing only facts published at that level (founder, 15 Nov 2026: "Neighbourhood result page"). Typed searches and calculator inputs never go in the address (the design's Privacy constraint). **Compare councils** is at `/council/compare/<first-council-code>/<second-council-code>` (for example `/council/compare/E06999001/E06999002`): the two public council codes in the order picked, never the band, a budget or edited inputs, no query string and no `#` part (founder, 19 Nov 2026, FE-76; CITY2-32). Its two lists offer every council in England, and a council with nothing recorded shows its gaps as on its council page ("not published", never zero; FE-77; CITY2-03, CITY2-24). Reached from the landing's one search box (a town or council name; LAND-15), which is "the council search": no board draws a separate search page, and "← Check another place" returns to that box (agent's call, 17 Nov 2026; approved by the founder on 18 Nov 2026 (prompt window, "Keep all (Recommended)")). Linked from the landing footer ("Explore council areas"), from each area result ("About <council>", AREA-48) and from the footer. The link "No postcode yet? Explore a council area" under the search box is dropped (agent's call, 17 Nov 2026; approved by the founder on 18 Nov 2026 (prompt window, "Keep all (Recommended)"): the box now takes a town and the boards draw no such link).
  - **Use in ChatGPT or Claude** (pilot, decisions 0051 and 0056; specification `use-in-chatgpt-or-claude.feature`, HOWTO): a how-to page with steps for each app, linked from each area result (HOWTO-29), each City Explorer page (CITY-93, HOOD-34), the footer (HOWTO-31) and the landing's short section (HOWTO-32 to HOWTO-34). The pilot has no on-page "Ask about this area" chat (0056); that chat, with its "AI" badge (FE-13), is built in the signed-in workspace ("Home workspace (later)"), and `docs/specs/pilot/area-chat.feature` is withdrawn and kept for it. *16 Nov 2026 (0058): that chat is the pilot's signed-in chat, drawn on the canvas page "Pilot · Signed-in chat" (corrected 19 Nov 2026: the "Home workspace (later)" page still exists; only its chat boards were removed); the review of `area-chat.feature` is done (2 scenarios kept, 50 replaced, 1 retired), and the chat is specified in `sign-in.feature`, `chat.feature` and `account.feature`.*
- **Mobile navigation:**
  - **App level:** bottom tabs **My move · Homes · Compare**, plus a floating **Check a home** action.
  - **Inside a home:** a compact home header and a bottom bar of **Overview · Nearby · Costs · Questions**. A labelled **More** menu holds Viewings (one tap away during a visit), Documents and Activity (doc 03 §3).
  - The demo timeline sits under the header and collapses to "Step 3 of 4".

## Content Hierarchy

### My move (the main view; perfect it first)
0. **One next step,** above the cards: the first item from "Needs your attention" in a fixed order (replies to check, then missing cost lines, then questions not yet sent, then documents to review), naming its home, e.g. "Flat 2, 14 Mill Court: add a buildings insurance figure or ask the agent". No score or urgency styling.
1. **Your homes, each as a calm summary card**, in the order the household added them.
   - Each card shows:
     - a photo;
     - the address;
     - buying or renting;
     - the **monthly cost so far** (hero figure from the engine, with its "partial" label);
     - the budget line;
     - a one-line daily-life note ("Commute: your estimate 36 min · limit 40 min");
     - **open questions** (count and the most important one);
     - **what changed** since the last step.
   - This comes first because it answers "where are we with each home?" at a glance.
2. **Needs your attention:** replies to check, missing cost lines, questions not yet sent and documents to review (the order the next step uses). These are the next useful actions across all homes (doc 03 §5, "My move / activity"); no score or urgency styling.
3. **Compare:** a prominent "Compare these homes" link once there are two or more.
4. **Recent activity:** a short timeline with dates (step captions in the demo).
5. Below the fold: the dated decision snapshot (share) and the household members (simulated).

### Home overview
1. **The home:** photo, address, unit, tenure, mode and the sample-data label. Recognition first.
2. **Real cost so far:** the hero monthly figure, partial and budget lines, then upfront cash as one line. Links to Costs.
3. **What matters here:** up to three findings with source and scope labels (doc 03 §5), for example "Service charge: the listing says £2,400 a year; the management pack hasn't arrived".
4. **Daily life:** a three-line summary (commute against your limit, nearest stop, the count of gaps) with no score. Links to Nearby.
5. **Open questions:** each one's status, plus the next action.
6. **What changed:** shown when a step changed something.
7. Below: evidence gaps, documents received and the activity preview.

### Nearby (summary first; the map is equal)
The page opens as **one row per topic with its headline fact** (founder review, 11 Nov 2026: the full list was about four phone screens long). Tapping a topic opens its detail as a **bottom sheet on a phone and a side panel on desktop, never a separate page** (register line FE-20; corrected 14 Nov 2026, C1); the open topic is linkable through the `#` part (on Check an area, the same fragment as the postcode). The detail has the full list, List and Map views and the source line; it has no "How we got this" of its own: every topic's method and limits sit on the general About the data page; the result's short "How we got this" note at the bottom of the result (FE-34, one per page, 14 Nov 2026). The same summary, without the commute row, is the public Check an area page. Topic order:
1. **Your commute:** your estimate next to your limit, with no verdict until the engine produces one (#147).
2. **Getting around:** stops, with straight-line distances.
3. **Everyday places:** supermarket or shop, park, healthcare, police station and childcare, with gaps shown.
4. **Places of worship** (PD-13), its own topic: the nearest places of every faith recorded in the source, by distance; never counts or an area's religious makeup. In the fixtures it is the `place-of-worship` amenity subtype.
5. **Schools,** each with "Inspected <Month Year>"; the inspection framework sits on the general About the data page (FE-36, widened 14 Nov 2026; FE-34 amended).
6. **Flood:** "Flood warnings change hour by hour, so we don't keep a copy." followed by "Check GOV.UK flood warnings ↗" (the "Check for flooding in England" service), then "Check the long-term flood risk for this area on GOV.UK" ([0061](../../docs/decisions/0061-pilot-data-pipeline-postcodes-and-walking-times.md), DA-12 replaced 20 Nov 2026), with no warning status, no check time and no label on the row.
7. **Recorded crime:** counts by month and category; never on the map.
8. **Sold nearby:** history, not a valuation.
9. **Planning nearby** and **broadband.**

Limits (register line FE-34, 14 Nov 2026, replacing FE-28): there is **no visible limit line** on the landing cards, the rows or the top of a topic's sheet or panel. Each result page (Check an area, Nearby, Nearby desktop, Nearby › Schools) has **one** short **"How we got this"** section at the bottom of the result (FE-24, FE-34 one per page, founder 14 Nov 2026: "One per page"; amended the same day, founder: "General page + short note (Recommended)" and "I pick B but add the icons"): a short paragraph on what is specific to this search, one line per topic with its icon, name and source links, and the link "How each source works and what it can't tell you: About the data →". Each topic's method, limits and coverage live on the general About the data page. Topics carry no "How we got this" of their own, and area cards and chat answers just carry source links. A missing value is still said on the row, never zero (rule 7).

#### Layering (register line FE-26, founder, 14 Nov 2026: "one at a time")
One rule for what shows where; the feature files point here (WCHAT-01, WCHAT-03 to WCHAT-05, CARD-47). *15 Nov 2026 (0056): the chat lines below apply to the chat page, not an on-page chat; the pilot has no on-page chat.* *16 Nov 2026 (0058): the chat was drawn for signed-in users (canvas page "Pilot · Signed-in chat"); 21 Nov 2026 (0063): the pilot's chat is anonymous and has no sidebar.* The chat page `/chat` (0063, specified in `chat.feature`): **desktop (1440 px)** has two parts, the **chat** in the middle and the full area result in a **side panel** on the right, a labelled region, both visible at once (an empty state when no area is loaded). **Phone (390 px):** the chat fills the width, and "Open full result" opens the panel as a **modal sheet**; closing it returns focus to the control that opened it. The earlier three-part layout with a left sidebar (saved areas, past chats, the account link) waits until sign-in opens.
- **Desktop:** the topic list is on the left. The right column is the map until a topic opens, then that topic's side panel (with its own small map) replaces it. The pilot has no chat drawer over the result (0056, 0058): the chat is its own page, `/chat`, with the full result in a side panel (see below), and "Ask about this area" on the result leads to it (no sign-in, 0063).
- **Phone:** one sheet at a time on the public pages. "Ask more about this" under a topic leaves the sheet for the chat page, `/chat` (no sign-in, 0063), and the browser's Back returns to the topic.
- In the chat, the card's "Open full result" opens the side panel (desktop) or the modal sheet (phone); closing it returns to the chat (WCHAT-04, WCHAT-05, WCHAT-88).

Each topic detail ends with its source line. On a phone the map is a view inside each topic; on desktop it is a sticky column beside the list, with the selection kept in sync. The basemap tiles come from OpenFreeMap's public servers and are requested only when the visitor chooses "Show map" on a phone, and with the result on desktop, where the map is a large panel (FE-75 amended 29 Nov 2026, FE-89; the specs and Privacy notice follow in #421; MAP-28 to MAP-30; decision 0059, DA-37; the privacy notice's "Maps" section names it, and a map that cannot load shows "map unavailable" while every fact still shows, MAP-27). The map has category filters, a legend, a hover card (desktop) or tap card (phone), and an optional 3D switch.

### Costs
1. **The monthly hero figure,** with the partial label and what's missing named.
2. **The budget line** from the engine.
3. **The cost bar:** one segment per line from the engine's figures, with a fixed-width dashed "?" slot for each missing or not-calculated line.
4. **The receipt** (founder, 11 Nov 2026; replaces the category cards): one line per cost with its figure from the engine, a numbered source key underneath, and missing or not-calculated lines named in place, never pushed out of sight and never £0. It ends with the engine's "Total so far" with its Partial tag and a "?" for each line not included.
5. **Upfront cash,** a separate section with its own total.
6. **"How this was worked out"** in a disclosure.
7. **Assumptions you can edit,** with any change recorded as the user's own.

### What changed (the hero moment)
1. **One sentence of what changed and why,** with its source, for example "The management pack shows £3,720 a year, not £2,400".
2. **Before and after:** the old and new monthly figures side by side, with the changed line highlighted. Both figures come from the engine. **The "Before" label names the event that caused the change:** "Before you confirmed" when the change came from the user's confirmation (step 4 in both stories); "Before the management pack arrived" for a change a document brought (buyer step 3). Earlier changes are listed with a link to the full history.
3. **What it means for you:** the budget line before and after, and the effect on the comparison.
4. **Who confirmed it and what was checked:** an attributed confirmation.
5. **Still open:** questions and partial items that remain.

### Compare
1. The homes being compared (up to three), as headers with photo and address.
2. **Each month:** the totals with their partial labels, then the budget lines, then the category rows aligned.
3. **Daily life:** commute, stops, everyday places, flood and the latest sale, aligned with gaps visible.
4. **Upfront.**
5. No winner, no highlighted "best" cell, and no totals the engine didn't produce.

### Question detail and reply check
1. The question, its recipient role and its status.
2. The evidence that raised it.
3. Replies, each with its source and date.
4. **What's still uncertain.**
5. The confirm action, explicit and attributed.

### Landing (search first, decision 0046)
**Updated 12 Dec 2026 (batch 4, #581; the approved v2 landing review, `docs/reviews/2026-12-11-landing-page-review.md`, founder decision FE-111; FE-112 for the answers).** Items 1 to 8 below are the earlier plan. What changed: the page has three surfaces (a forest hero, warm paper, a linen or slate showcase band). The hero's sample is a sheet with the distance list outside the map (item 2), and the energy certificate link is the hero's bottom bar. The sections run: hero, How to read a result (item 5, ahead of the sources), the sources as a compact ledger with one link (item 3, no card per source), How it works with the park-bench photo beside its steps and the terraced street full width below it (item 4; step 3 is marked "Coming next"), Use in ChatGPT or Claude and Coming next as two borderless rows on the showcase band with the speaking-street and viewing-notebook pictures (items 6 and 7, no panel and no uppercase eyebrow; the assistant line is "Bring Vestagraph’s sourced area and council facts directly into your own ChatGPT or Claude conversations."), and Questions with the kitchen photo shown at every width (item 8). "England only for now. Free, with no account." sits above the headline, continuing on desktop with the nations sentence (item 1). No uppercase eyebrows remain. "Try a sample" and the sample sheet stay until the live switch (decision 0070).
1. The promise in a Bricolage Grotesque headline, with the **search box** (persistent label "Postcode, town or city", the placeholder "Enter a postcode or town" with no example hint, "Search", "Try a sample"; FE-37 amended 15 Nov 2026) as the main action. "England only for now" sits under it. A postcode opens the area check; a town, city or council name opens its council page (City Explorer, 0055). The link "No postcode yet? Explore a council area" under the box is dropped (agent's call, 17 Nov 2026; approved by the founder on 18 Nov 2026 (prompt window, "Keep all (Recommended)"): the box now takes a town and the boards draw no such link); the council link is in the footer (item 9).
2. A hero visual: the sample 3D map as a **static image** with a "Postcode centre" pin, a 400 m ring, crafted category pins (FE-08) and a compact summary card on the map (the nearest place of each Nearby kind, the four closest kinds, FE-95, and "+N" more nearby from the generated area result, FE-97), placed where no pin is under it. Its places, distances and count come from the postcode-level sample fixture (B6a), never typed by hand.
3. **Data from:** a source wall: one card per source shown in About the data (planned: Environment Agency, covering "Flood risk by postcode" (DA-16; flood warnings are a link to GOV.UK, not a copy, 0061), police.uk, HM Land Registry, Department for Education, Ofsted, NaPTAN, OpenStreetMap, Ofcom, Planning Data, and, added 14 Nov 2026, MHCLG ("Official deprivation measures (English Indices of Deprivation 2025)", founder, 30 Nov 2026, decision 0054; never "rank"), Department for Transport (transport connectivity, 0054), Natural England (access to green space, DA-16; *removed 24 Dec 2026 with green space, DA-58*) and the Office for National Statistics (housing affordability by council, DA-16); the final list follows DA-05), with each source and what it covers, and no limit line (FE-34); names only, no logos; links to About the data.
4. **How it works:** two illustrated steps (type a postcode or town, see what's around; FE-49). The board's step 3, "Print or save it", is hidden until printing is built (founder, 20 Dec 2026: "Hide the step first", decision 0071, FE-99; it had been kept as launch wording on 30 Nov 2026), followed by a full-width photo band (an AI-generated terraced street; alt text starting "Illustrative photo:"; no AI line for now, FE-94).
5. **How to read a result:** a showcase: the Schools card from the sample data, labelled Sample, large on the soft gloss surface with the school's isometric icon, and four numbered callouts joined to it by thin leader lines (distance; when it was inspected, shown as "Inspected March 2019" with the framework name on About the data; the source as icon and name, the record's synthetic source label and not a link (FE-103); callout 4, "At the bottom of every result: a short note on how this search was worked out. The full method and what each source can't tell you are on About the data."). On a phone the callouts stack under the card (FE-36).
6. **Use in ChatGPT or Claude** (decision 0056; founder, 15 Nov 2026: "Short section on landing (Recommended)"): one line ("Use Vestagraph’s area and council facts in your own ChatGPT or Claude."), a small illustration, a "How to connect" link to the how-to page and a small-print line on what is kept (`use-in-chatgpt-or-claude.feature`, HOWTO-32 to HOWTO-34). The postcode box stays first (0046).
7. **Coming next** (eyebrow "COMING NEXT · NOT AVAILABLE YET", heading "Found a home you like?"; founder, 30 Nov 2026, W5-2; "free" dropped in the copy review the same day): one sentence on what an account will offer (a monthly cost estimate with every assumption shown, comparing homes, keeping track of questions to agents), with no control (LAND-05). A light-edged panel, as the board draws it (W5-3: "Light border as drawn"), not a slate outline (FE-103).
8. **Questions:** a short FAQ (five questions, answers approved 30 Nov 2026, FE-99) beside a photo (kitchen table; alt text starting "Illustrative photo:"; no AI line for now, FE-94; shown from `md`).
9. Footer, in the board's order (FE-98), without Accessibility since 13 Dec 2026 (#606): How it works, About the data, Privacy notice, Use in ChatGPT or Claude (0056). "Explore council areas" (0055) waits for City Explorer.

(The "Honest by design" section was removed on 14 Nov 2026, FE-35: founder, prompt window, "Remove the whole section".)

In the private prototype the landing can also link the two example homes; the public landing doesn't until 0045 is revisited.

## User Flows

### Explore an example (the main showcase, private prototype)
1. The user opens `/example` and sees two example homes.
2. They choose **"See the buying example"** (or renting).
3. **My move** opens at the **Buyer story, step 1**, showing B1 and B2 cards with their costs so far and open questions.
4. They open B1, then its Overview, Costs and Nearby.
5. They press **Step 2** on the demo timeline. The B1 card shows "Reply received: partially answered", and the reply check shows that it gives no figure.
6. **Step 3:** the management pack arrives, and the documents and findings appear.
7. **Step 4:** the user confirms the budget. **What changed** opens with the before and after, explained. The card on My move now shows the new total and "£48.37 over budget before maintenance (not calculated)" (from the engine, `B1.from-step-4.monthly.budget`, a partial total).
8. **Compare** shows B1 and B2 aligned, with no winner.

### Check a home
1. `/check`: choose **Buying** or **Renting**, then type an address.
2. Matching units are listed.
   - **If one unit is clearly theirs:** they select it.
   - **If the postcode matches several flats** (B1 matches six): they must pick the exact flat. Nothing is guessed silently.
   - **If it can't be found:** they drop a pin on the map (founder choice) or enter the address manually.
   - **If the address is in Wales, Scotland or Northern Ireland:** a "Not yet covered" page with an illustration and no partial or empty results.
3. The home Overview opens with its evidence gaps visible, and the home card is added to My move.

### Ask a question, then check the reply
1. A finding or a missing cost (a receipt line on Costs, a card elsewhere) shows **Ask about this**.
2. The question draft is pre-filled from the evidence, with the recipient role.
3. The user copies or exports it, then **records it as sent**. This is labelled as a simulated action.
4. When a reply arrives (a demo step), it shows on My move under "Needs your attention".
5. The reply check shows the reply, its source and what's still uncertain.
   - **If it's partial:** the status stays "Partially answered" and nothing changes.
   - **If it's specific:** the user confirms it explicitly, and **What changed** opens if a figure changed.

### Look around the area
1. The user opens Nearby, which is a list.
2. They tap the map preview, and a full-screen map with a bottom sheet opens (desktop shows a split view).
3. Selecting a stop highlights it in both the list and the map.
4. Crime and flood stay in the list only (FE-25: except the pilot flood topic's own flat map).
5. Gaps ("no record in this source") are visible in the list.

### Compare homes
1. From My move or a home, the user chooses **Compare**.
2. They pick up to three homes.
3. The aligned view opens at the current story step.
4. On a phone, it shows one card per topic; they swipe between the homes.

## Naming Conventions

| Concept | Label in UI | Notes |
|---|---|---|
| Product | Vestagraph | Decision 0044 |
| The household's space | My move | Doc 03 glossary |
| Everything about one home | Home (the "home record" internally) | Users never see "record" or "passport" |
| Summary tab | Overview | |
| Daily-life context | Nearby | |
| Monthly and upfront figures | Costs. The hero figure is labelled "each month" | |
| An incomplete total | "so far", plus a "Partial" tag naming what's missing | Never "estimate" alone |
| Unknown cost line | "Missing" (always with "not £0") | Rule 7 |
| Line the engine doesn't calculate | "Not calculated" | |
| No data in a source | "No record in this source" | Plus "this doesn't mean there are none" |
| Out-of-date item | No label on the fact | The date of the data we hold is shown on About the data, with no "Old" word (FE-33 amended 14 Nov 2026) |
| No current stored copy of a source | "Not known right now" in the fact's own text; About the data says "We hold no current copy" in place of a date (FE-33 amended 14 Nov 2026) | With "We don't hold a current copy of this source", the official link and "This doesn't mean there's nothing to report"; no Try again in the pilot (C3) |
| The visitor's request to us failed | "Couldn't load this" | With "Try again" (C3) |
| Nothing found in a radius | "No <place> found within <radius>" | Never "none" or zero |
| Flood warnings | "Flood warnings change hour by hour, so we don't keep a copy. Check GOV.UK flood warnings ↗" then "Check the long-term flood risk for this area on GOV.UK" | A link to GOV.UK's service, not a copy; no warning status, no check time and no label; never says or implies "no warnings" (0061, replaces DA-12) |
| Distances (England) | Under 1 mile: metres to the nearest 10 m ("120 m", "1,450 m"); from 1 mile: miles to one decimal ("1.3 miles"); crime "within 1 mile" | Stored in metres; display follows the country (FE-27); the unit is chosen from the rounded value, so 1,605 m reads "1.0 miles" (FE-27 amended) |
| Wales, Scotland, Northern Ireland | "Not yet covered" | Per topic once #158 lands |
| Postcode not found | "We couldn't find that postcode" | Nothing else shown |
| Question states | To ask · Sent · Partially answered · Reply needs checking · Answered | Fixture statuses |
| A change after confirmation | What changed | The hero moment |
| Source of a fact | Source | Origin, date and coverage |
| Supporting document | Document | |
| Demo story control | Example story · Demo | Never "simulation" in product copy |
| Sample data marker | Sample data | Everywhere fixtures are shown |
| Assistant entry | Ask about this home | No "Copilot", no "AI" badge |
| Area assistant entry (the anonymous chat, 0063; "Ask about this area" sits on each covered area result and "Ask about this council" on the council page; both open `/chat` with no sign-in, WCHAT-150, WCHAT-153) | Ask about this area | "AI" badge on the entry and "Answers are written by AI from the sources below" in the header (FE-13); no "Copilot" |
| Paid tier (simulated) | Move pass | A labelled hypothesis, doc 02 §8 |
| Forbidden labels | — | Never "verified", "safe", "approved", scores or "best" (rule 4) |

## Component Reuse Map

| Component | Used on | Behaviour differences |
|---|---|---|
| Public layout (header and footer) | Landing, Check an area, How it works, About the data, Privacy; in the prototype also Example, Costs and comparison, Sign in | Editorial: more space, Bricolage Grotesque display |
| App layout (top bar on desktop, bottom tabs on mobile) | My move, Homes, Compare, Settings | — |
| Home layout (home header, tabs or bottom bar, demo timeline) | Every home page | Collapses on scroll on a phone |
| Demo story timeline | My move, home pages, Compare (example homes only) | Hidden on non-example homes |
| Hero figure | My move cards (compact), Overview, Costs, What changed (before and after), Compare headers | Sizes: compact, standard, hero |
| Cost category card and receipt line | Costs (as receipt lines), What changed (the highlighted line), home cards on My move and Homes | Status variants |
| Status tag and source line | Everywhere data appears | One pattern |
| Gap card | Nearby, Costs, Compare, Overview | — |
| Sheet (bottom sheet on mobile, side panel on desktop) | Evidence, cost working, map selection, Ask about this home | Full-screen on a phone for evidence |
| Home summary card | My move, Homes, Compare picker | Compact and full variants |
| Empty state with illustration | Homes (none yet), Questions (none), Not yet covered | Isometric illustration |

## Content Growth Plan

- **Homes:** a household may add many. My move lists them in the order added, with archive ("No longer considering") as the growth pattern. Compare is capped at three.
- **Questions, replies, documents and viewing notes** grow per home. Each list is filtered by status, with the newest first, and a filter appears once there are more than about eight.
- **Activity** is a dated timeline that loads in pages.
- **Area items** are fixed per home in the prototype. With real data (stage 6, #98) they grow by category, and sections collapse to the nearest three items with "Show all".

## URL Strategy

- **Pattern:** `/section/[slug]/tab/[item-slug]`, in lower case with hyphens.
- **Slugs:** readable and derived from the address; IDs stay internal. Question and document slugs come from their fixture IDs in lower case.
- **Query parameters:**
  - `step=1..4`: the example story step. It's on every example screen, so any screen at any step can be linked and tested (the playwright-bdd `@ui` scenarios use it, decision 0049).
  - `story=buyer|renter`: on My move.
  - `homes=a,b,c`: on Compare (at most three).
  - `view=list|map` and `selected=[area-item-id]`: on Nearby.
  - `evidence=[evidence-id]`, `line=[figure-id]` and `ask=1`: open sheets.
- **Sharing:** shared views exclude personal location and the dropped pin (from the engineering note).
