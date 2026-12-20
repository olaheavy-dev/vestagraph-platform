@screen @buying @renting
Feature: Landing
  Question it answers: "What can this help me do?"
  Modes: both (and anyone, with no account; decision 0046)
  Fixtures: the postcode-level sample area data for the hero, `packages/fixtures/data/postcode-area.json`
    (postcode NB1 4XY); inputs: its recorded distances; figures: none.
  Route: / (the landing is the area check: the one search box, for a postcode or a town, is the main action; decision 0046, FE-37 amended 15 Nov 2026).
  Updated 17 Nov 2026 (PR C of the City Explorer plan, Task 14c; decisions 0055 and 0056; register lines FE-37 amended and FE-49): the postcode box became one box for a postcode, town or city (LAND-01, LAND-02, LAND-11, LAND-14 to LAND-16); the four wording edits and the FAQ answer "Do you keep my search?" are LAND-17 to LAND-19; the City Explorer council link and the how-to section are in the section list below (LAND-20; the section's own scenarios are HOWTO-32 to HOWTO-34). Boards: Landing, LandingDark, LandingPhone and LandingPhoneDark, and LandingAssistantSection and LandingAssistantSectionPhone with their Dark twins, on the canvas page "Pilot · public area check" (design canvas version 407). Quoted strings are the canvas's, word for word.
  The link "No postcode yet? Explore a council area" under the box (the site plan's item 1, which left "kept or dropped" to this task) is dropped: the one box now takes a town, the boards draw no such link, and a second way in under it would compete with the box (agent's call, approved by the founder on 18 Nov 2026 (prompt window, "Keep all (Recommended)")). The council link stays in the footer (LAND-20).
  Updated 12 Dec 2026 (batch 4, #581; founder decision FE-111: the approved v2 design review, `docs/reviews/2026-12-11-landing-page-review.md`, replaces the canvas board as the floor for this page): the page has three surfaces (a forest hero, a warm paper reading canvas and a linen or slate showcase band), the sample sheet puts its distance list outside the map, the sources are a ledger with one link, the uppercase eyebrows are gone, and unfinished destinations say "In development" or "Coming next". The wording changes are dated on the scenarios below (LAND-02, LAND-05, LAND-06, LAND-08, LAND-17) and the new states are LAND-30 to LAND-32. LAND-29 waits for the live switch (see its note). Quoted strings are the review's, word for word, except where a scenario says its wording is proposed (LAND-17, LAND-30 to LAND-32) or the founder chose it (LAND-13's line under the heading).
  Updated 13 Dec 2026 (batch 4, #581): the landing keeps its page-entrance animation (`rise`, a fade and a 14 px slide on the hero copy, the sample sheet, the steps (two since 20 Dec 2026, 0071) and the two parts of How to read a result), by the founder's choice ("Add the old entrance animation please", 13 Dec 2026, after seeing a side-by-side demo). This departs from the v2 review's "Keep the landing still on arrival and when scrolling". It is off completely under prefers-reduced-motion: reduce. The browser checks wait for it to finish or run with reduced motion.
  Sections, in order (v2, 12 Dec 2026): the forest hero (the scope line, the promise, the search box, the sample sheet with its map and distance list, and the energy certificate bar); How to read a result (a showcase card, FE-36; heading "Every fact comes with its context", W5-1); the sources ledger (heading "Official and open sources, named on every fact"); How it works with the park-bench photo and the full-width terraced street; Use in ChatGPT or Claude (a short row with a "How to connect" link, decision 0056; its scenarios are HOWTO-32 to HOWTO-34 in `use-in-chatgpt-or-claude.feature`); Coming next (status mark "Coming next — not available yet", heading "Found a home you like?", W5-2); Questions with the kitchen photo; the footer, with the City Explorer council link "Explore council areas" (decision 0055) and "Use in ChatGPT or Claude" (LAND-20)
    ("Honest by design" removed 14 Nov 2026, FE-35).
  Required states (doc 03 §5):
    basic/paid boundaries -> LAND-05
    narrow and mobile layouts with a list alternative to the map -> LAND-11
    text the one box cannot search as a postcode -> LAND-14 (LAND-12, the postcode-only message, is withdrawn)
    a town, city or council name; a place outside England -> LAND-15, LAND-16
    the hero's wording, How it works and the FAQ answer for the one box -> LAND-17 to LAND-19
    the link to Check an energy certificate -> LAND-21
    Recent postcodes under the search box, off by default, on with its list, storage unavailable -> LAND-22 to LAND-24 (the behaviour is `pilot/area-share.feature`, RECENT-01 to RECENT-14)
    the footer links to How it works and Privacy notice (and, until 13 Dec 2026, Accessibility, #606), and the How it works section's link -> LAND-25, LAND-26 (the pages are `pilot/public-pages.feature`)
    the chat link beside the postcode box, shown with the chat paused too -> LAND-27, LAND-28 (the chat itself is `pilot/chat.feature`; 0063 point 8, FE-85)
    the "How to read a result" showcase and where "How we got this" is -> LAND-13
    A complete postcode hands over to Check an area (14-check-an-area.feature), which holds the
    loading, not found, source failed and outside England states.
  Free and paid: the area check is free and needs no account. Account features (cost estimate,
    compare, questions) are described only in the "Coming next — not available yet" row (LAND-05; decision 0046).

  @ui
  # Changed 14 Nov 2026 (FE-37): placeholder "Enter a postcode", no example hint; the label stays.
  # Changed 17 Nov 2026 (FE-37 amended 15 Nov 2026): one box for a postcode, town or city: label "Postcode, town or city", placeholder "Enter a postcode or town", button "Search".
  Scenario: LAND-01 the search box is the main action
    Given the user is not signed in
    When the user opens the landing page
    Then the first action is a field with a persistent "Postcode, town or city" label, the placeholder "Enter a postcode or town" meeting 4.5:1 contrast, no example hint under it, and a "Search" button

  @ui
  # Changed 17 Nov 2026: under the search box; the desktop board adds a second sentence, the phone board has the first only.
  # Changed 12 Dec 2026 (batch 4, #581; the approved v2 review, "Put the England scope and search near the top"): the scope is a sentence above the headline, "England only for now. Free, with no account.", and on desktop it continues with the nations sentence as before. The founder asked for that sentence to stay (12 Dec 2026, "Put it back").
  Scenario: LAND-02 the landing says it covers England only
    Given the user is not signed in
    When the user opens the landing page
    Then "England only for now. Free, with no account." is shown above the headline, before the search box, and on desktop it continues "Wales, Scotland and Northern Ireland aren’t covered yet."

  @ui
  Scenario: LAND-03 checking a postcode opens Check an area with the postcode in the fragment
    Given the user is on the landing page
    When the user checks a complete postcode
    Then Check an area opens with the postcode after "#postcode=", and the query string holds no postcode

  @ui
  # Changed 14 Nov 2026 (FE-37): the link reads "Try a sample".
  # Replaced by LAND-29 (11 Dec 2026; decision 0070, founder 8 Dec 2026, "Remove; illustration instead (Recommended)"). Stays active and tested until F4 removes "Try a sample"; F4 then marks it @withdrawn and removes it from frontend/e2e/in-scope.ts.
  Scenario: LAND-04 the sample link opens the sample area
    Given the user is on the landing page
    When the user chooses "Try a sample"
    Then Check an area opens on the sample postcode, labelled "Sample data"

  # Changed 1 Dec 2026 (W5-2, founder 30 Nov 2026)
  # Changed 12 Dec 2026 (batch 4, #581; the approved v2 review): the panel is a borderless row on the showcase band, and the uppercase eyebrow "COMING NEXT · NOT AVAILABLE YET" is a status mark, "Coming next — not available yet". The sentence is unchanged.
  @ui
  Scenario: LAND-05 account features are described, never offered
    Given the user is not signed in
    When the user opens the landing page
    Then the cost estimate, compare and tracking questions appear only in the "Coming next — not available yet" row headed "Found a home you like?", described in one sentence ("With an account you’ll be able to build a monthly cost estimate with every assumption shown, compare homes side by side, and keep track of your questions to agents until you decide."), with no active control

  # fixture: packages/fixtures/data/postcode-area.json (NB1 4XY, the hero's nearest places)
  # Changed 1 Dec 2026: the card shows the nearest place of each Nearby kind (FE-95), not the four nearest places.
  # Changed 12 Dec 2026 (batch 4, #581; the approved v2 review): the sheet's header reads "Sample area" with the postcode, the distance list sits outside the map (below it on a phone and on desktop, beside it on a tablet), and the old "AROUND NB1 4XY · SAMPLE" line is gone. The places, distances and count still come from the sample data. LAND-29 replaces this example at the live switch (decision 0070); until then the v2 hero keeps it and this scenario stays.
  @ui
  Scenario: LAND-06 the hero's places come from the sample data
    Given the user is not signed in
    When the user opens the landing page
    Then the nearest place of each Nearby kind (the four closest kinds, FE-95), their distances and the "+N more nearby" count come from the postcode-level sample data, the pin is labelled "Postcode centre", and the hero map and card carry a visible "Sample area" label (M5: the town is invented and the page sits beside real data)

  @ui
  Scenario: LAND-07 the hero map is a static image
    Given the user is not signed in
    When the user opens the landing page
    Then the hero map is a static image, and the live map library is not loaded

  @ui
  # Changed 12 Dec 2026 (batch 4, #581; the approved v2 review: "Show all source names, coverage lines and the caveat in a compact list with one clearly labelled link"): the 13 cards are a ledger of rows with no card shell and no link of their own, so there is one link to About the data in the section, and the "DATA FROM" eyebrow is gone.
  # Changed 14 Nov 2026 (FE-34): the "can't tell you" line is gone from the cards; each source's limits live on the general About the data page (FE-34 amended 14 Nov 2026).
  Scenario: LAND-08 the source wall names each source and links About the data
    Given the user is not signed in
    When the user opens the landing page
    Then each row of the sources ledger shows a source's name and what it covers, with no logo and no "can't tell you" line, and the section has one link to About the data, where the sources' limits are

  # Replaced by the figure-free showcase board LandingShowcase (canvas version 464, FE-108), built by F4; stays active until then.
  @ui
  Scenario: LAND-09 the example result is labelled as a sample
    Given the user is not signed in
    When the user opens the landing page
    Then the Schools card in "How to read a result" is labelled "Sample"

  @ui
  Scenario: LAND-10 the landing never calls an area or home safe
    Given the user is not signed in
    When the user opens the landing page
    Then no text calls an area or a home "safe", "verified" or "approved" (AGENTS.md rule 4)

  @ui
  # Changed 17 Nov 2026 (FE-37 amended): the search box.
  Scenario: LAND-11 on a phone the search box comes first and the hero's places are text
    Given the user is not signed in
    And the screen is 390 pixels wide
    When the user opens the landing page
    Then the search box is the first control, and the hero's places and distances are readable as text, not only in the image

  # Withdrawn 17 Nov 2026 (FE-37 amended 15 Nov 2026): the box is no longer postcode-only, so text that is not a complete postcode is searched as a place, not refused with the postcode format. Replaced by LAND-14; kept unedited for its ID.
  @ui @withdrawn
  Scenario: LAND-12 an incomplete postcode on the landing is not searched
    Given the user is on the landing page
    When the user checks an incomplete postcode
    Then an inline message under the "Postcode" field explains the format, and the page does not move to Check an area

  # Added 14 Nov 2026 (FE-34, FE-36): the showcase's fourth callout points to the page-level section.
  # Changed 14 Nov 2026 (FE-34, FE-24 amended; founder: "General page + short note (Recommended)"): the callout points to the short note at the bottom of every result, with the full method and limits on About the data.
  # Approved 14 Nov 2026: the founder kept the callout 4 wording (prompt window: "Keep it (Recommended)").
  # Changed 12 Dec 2026 (batch 4, #581): the uppercase eyebrow "HOW TO READ A RESULT" is replaced by a line under the heading. The review's draft said every figure carries its distance, which is not true of area figures; the founder chose this wording (12 Dec 2026, "…its source, and a distance where it has one"). For the copy review.
  @ui
  Scenario: LAND-13 the "How to read a result" showcase explains where "How we got this" is
    Given the user is not signed in
    When the user views "How to read a result"
    Then the sample card carries no "How we got this" row, and callout 4 reads "How we got this" with "At the bottom of every result: a short note on how this search was worked out. The full method and what each source can't tell you are on About the data."
    And the line under the heading reads "Every figure names the public record behind it, and a distance where it has one; dates are on About the data."

  # Added 17 Nov 2026 (Task 14c). FE-37 amended 15 Nov 2026: a postcode opens the area check; a place name opens its council page or "choose a council"; a place in Wales, Scotland or Northern Ireland says "not yet covered". The behaviour after the box is City Explorer's (CITY-22, CITY-08 to CITY-21); these scenarios check what the landing box sends where.
  # Replaces LAND-12. The design does not say how a postcode-shaped but incomplete entry is told from a place name: this scenario takes the plain reading (it is searched as a place, and nothing matching it gives CITY-21's "couldn’t find" page). Proposed behaviour (agent's), approved by the founder on 18 Nov 2026 (prompt window, "Keep all (Recommended)"); no postcode format message is shown.
  @ui
  Scenario: LAND-14 text that is not a complete postcode is searched as a place
    Given the user is on the landing page
    When the user types an incomplete postcode in the search box and chooses "Search"
    Then the entry is searched as a place name, the page does not move to Check an area, and a match of nothing gives the "We couldn’t find" page of CITY-21

  @ui
  Scenario: LAND-15 a town or council name opens its council page, or asks the visitor to choose
    Given the user is on the landing page
    When the user types "Northbridge (sample)" and chooses "Search"
    Then the page for council "E06999001" opens (CITY-08), and a name that matches several councils asks the visitor to choose and picks none (CITY-10, CITY-12)

  @ui
  Scenario: LAND-16 a place in Wales, Scotland or Northern Ireland says not yet covered
    Given the user is on the landing page
    When the user types "Afonbryn (sample)" and chooses "Search"
    Then the page says "Not yet covered", as CITY-20 specifies, and no council page opens (rule 6)

  # Changed 12 Dec 2026 (batch 4, #581; the approved v2 review: "Use a shorter introduction and surface England coverage earlier ... Keep topic detail in 'How it works'"): the long topic list, "each council’s published figures" and "Free, no account" moved out of the subline (the scope line above the headline now says "Free, with no account."; How it works step 2 lists the topics and the council figures). Wording proposed by the review, for the founder's copy review.
  # FE-49 (founder, 15 Nov 2026: "Approve all four (Recommended)"). The boards: Landing (desktop) and LandingPhone; the phone's subline ends after "Free, no account." because the phone board has less room.
  @ui
  Scenario: LAND-17 the hero's subline is one short sentence with a named public source for every fact
    Given the user is not signed in
    When the user opens the landing page
    Then the line under the headline reads "Explore schools, transport and daily life around a postcode, with a named public source for every fact." on every width

  @ui
  Scenario: LAND-18 How it works says to type a postcode or town and separates the postcode from the town result
    Given the user is not signed in
    When the user reads "How it works"
    Then step 1 is titled "Type a postcode or town" with "Any postcode, town or city in England. No account, nothing to install."
    And step 2, "See what’s around", reads "For a postcode: transport, shops, parks, health, schools, places of worship, flood risk and recorded crime. For a town or city: its council’s published figures. Each with its source."

  # Founder's wording, 17 Nov 2026 (prompt window, FE-49 amended): the clause "unless you sign in and save an area" was added because signed-in users can save areas (0058). The landing FAQ boards now carry the approved answer below (canvas version 440; formerly to be redrawn, #318).
  @ui
  Scenario: LAND-19 the FAQ answers "Do you keep my search?" for a postcode or a place name
    Given the user is not signed in
    When the user opens "Do you keep my search?" in Questions
    Then it reads "No. What you type, a postcode or a place name, is only used to show your result. We don’t keep it or link it to you."
    # Replaced 21 Nov 2026: the earlier ending, "unless you sign in and save an area", is untrue in the pilot (no sign-in or Save). The founder approved the replacement in the chat copy review on 21 Nov 2026 (prompt window, "Proposed replacement (Recommended)").

  # The boards draw a footer of How it works, About the data, Privacy and Accessibility (Accessibility left on 13 Dec 2026, #606). The site plan's footer also lists "Explore council areas" (0055) and "Use in ChatGPT or Claude" (0056); neither is drawn on the landing boards, so this scenario is proposed wording, approved by the founder on 18 Nov 2026 (prompt window, "Keep all (Recommended)"), finalised in the build.
  @ui
  Scenario: LAND-20 the footer links the council pages and the how-to page
    Given the user is not signed in
    When the user reaches the footer of the landing page
    Then it links "Explore council areas", which opens the landing page's one search box, the council search (CITY-07 to CITY-22; no board draws a separate search page, agent's call, 17 Nov 2026; approved by the founder on 18 Nov 2026 (prompt window, "Keep all (Recommended)")), and "Use in ChatGPT or Claude", which opens that page (HOWTO-31)

  # Added 18 Nov 2026 (energy certificate design: "the landing gets a link under the search box or in the footer (the boards decide)"). Drawn on the four landing boards (19 Nov 2026, canvas version 413; "Current" labels from version 414), under the search box (DA-32, founder-approved 19 Nov 2026: "Keep all (Recommended)"); the wording was approved by the founder on 19 Nov 2026 (copy review, "Approve as written (Recommended)"), finalised in the build.
  @ui
  Scenario: LAND-21 the landing links to the energy certificate page
    Given the user is not signed in
    When the user reads the landing page
    Then it links "Check an energy certificate" to "/energy-certificate", described as "Have a certificate number? See what that home's energy certificate says."
    And the link carries no postcode, no search text and no certificate number

  # Added 19 Nov 2026 (pilot design batch, PR 1; design `docs/superpowers/specs/2026-11-19-pilot-design-batch-design.md`, section "3. Recent postcodes"; plan Task 2). The behaviour is RECENT-01 to RECENT-14 in `pilot/area-share.feature`; these three scenarios place it on the landing. Drawn on the `RecentPostcodes` board (canvas version 1795107206-3e0d), so the wording is proposed, for the founder's copy review before build.
  @ui
  Scenario: LAND-22 under the search box Recent postcodes is off by default and names its consent
    Given the user is not signed in and has never turned Recent postcodes on
    When the user reads under the search box
    Then "Remember postcodes on this device" is shown with the action "Turn on" and "Nothing is kept while this is off." (RECENT-02), under the "England only for now" line
    And nothing is written to the browser, and the search box stays the first control (LAND-01, LAND-11)

  @ui
  Scenario: LAND-23 with Recent postcodes on, the landing lists up to 5 postcodes, newest first
    Given the user has turned on "Remember postcodes on this device" and has checked postcodes
    When the user opens the landing page
    Then up to 5 postcodes are listed under the search box, newest first, each a link that opens its result with the postcode after "#postcode=" (LAND-03; RECENT-05, RECENT-06)
    And "Clear" and "Turn off" are available, the list is never sent to us (RECENT-11), and no analytics event, error report or page title holds a postcode from the link (SHARE-05)

  @ui
  Scenario: LAND-24 if browser storage is unavailable the landing says Recent postcodes can't be turned on here and the search still works
    Given a private window or a browser that blocks storage
    When the user reads under the search box
    Then the setting says it can't be turned on here (RECENT-10) and no list is shown
    And the postcode search works exactly as before

  # Added 19 Nov 2026 (pilot design batch, PR 2; `pilot/public-pages.feature`). LAND-22 to LAND-24 are the area features pull request's (#350). The boards draw the footer of How it works, About the data, Privacy and Accessibility (LAND-20's comment); this scenario only says where its links go. Proposed wording, for the founder's copy review. Changed 13 Dec 2026 (#606; the separate Accessibility page was retired, founder, 13 Dec 2026): it covers the two links that remain.
  @ui
  Scenario: LAND-25 the footer links How it works and Privacy notice to their pages
    Given the user is on the landing page
    When the user reaches the footer
    Then "How it works" opens "/how-it-works" (HOW-01) and "Privacy notice" opens "/privacy" (PRIV-01)
    And the links carry no postcode, no search text and no certificate number

  @ui
  Scenario: LAND-26 the landing's How it works section links to the How it works page
    Given the user is on the landing page
    When the user reads "How it works" (LAND-18)
    Then it offers a link "More on how it works" (proposed wording) that opens "/how-it-works" (HOW-01)
    And the link carries no postcode or search text

  # 21 Nov 2026 (0063 point 8, FE-85): the chat is offered beside the postcode box, as well as the area check. The link's wording is approved (founder, 21 Nov 2026, copy review: "Approve both (Recommended)").
  @ui
  Scenario: LAND-27 a link beside the postcode box opens the chat, empty, with no postcode in the address
    Given the user is on the landing page
    When the user chooses the chat link beside the postcode box
    Then the chat page opens on its consent card with no area loaded (WCHAT-152); the link reads "Ask about an area in the chat" (approved by the founder, 21 Nov 2026, copy review: "Approve both (Recommended)"), and no request carries the box's text in its URL path, query string or Referer header
    And the postcode box itself still searches as before (LAND-01)

  @ui
  Scenario: LAND-28 the chat link still shows when the chat is paused or down
    Given the chat is paused for everyone or is down
    When the user is on the landing page
    Then the link beside the postcode box is shown as usual, because the landing never asks the chat for its state, and the postcode search works (WCHAT-56)

  # Added 11 Dec 2026 (batch 3, task B1; board in canvas version 462; the showcase board in 464, approved by the founder on 11 Dec 2026). WORDING STATUS: the alt text is PROPOSED (agent's draft), for the end-of-batch copy review; the rest of the landing's words are unchanged. This scenario is @ui and is NOT in the e2e list until F4 builds it. For F4: LAND-01 and LAND-02 stay, and LAND-07 (a static hero map) and LAND-11 (the hero's places as text on a phone) describe the old hero card, so F4 revisits them with LAND-06. LAND-09 (the sample Schools card in "How to read a result") stays until F4 replaces that card with a figure-free board (founder, 11 Dec 2026, "Replace it, figure-free (Recommended)", FE line in the register); F4 then withdraws LAND-09 and adds its replacement.
  # Applies at the live switch (decision 0070): when the live server reads real data, "Try a sample" is replaced by the figure-free illustration; until then the v2 hero keeps it (founder, 12 Dec 2026). Not built yet and not in frontend/e2e/in-scope.ts, like the other waiting scenarios.
  @ui
  Scenario: LAND-29 a figure-free illustration replaces "Try a sample" and the example result
    Given the user is not signed in
    When the user opens the landing page
    Then the search box is still the first control, there is no "Try a sample" link and no example result, and no sample postcode, place name, distance or figure is shown anywhere in the hero
    And the hero shows an illustration with no figures in it, whose alt text is the proposed "An illustration of a map with a pin and a few nearby places, drawn to show what a result looks like. It shows no real place."

  # Added 12 Dec 2026 (batch 4, #581; the approved v2 review, "Search and link states": "Show draft text 'Enter a postcode, town or city.' next to the field. Associate it with the input, return focus to the input, and allow the visitor to correct it."). The wording is the review's draft, for the founder's copy review.
  @ui
  Scenario: LAND-30 an empty search is explained next to the field
    Given the user is on the landing page
    When the user chooses "Search" with nothing typed
    Then "Enter a postcode, town or city." is shown next to the field, described to the field, and focus returns to the field
    And the page does not move to Check an area, and typing in the field clears the message

  # Added 12 Dec 2026 (batch 4, #581; the review: "Keep the text and explain that town and city search is still in development. An input such as `S1` follows the same path as other non-postcode text"). This describes the landing as built today (town search is not built yet, #86); LAND-14 to LAND-16 describe the behaviour once it is.
  # The line "Town and city search is in development." is the builder's proposed wording, not the review's: for the copy review.
  @ui
  Scenario: LAND-31 text that is not a complete postcode keeps what was typed and says town and city search is in development
    Given the user is on the landing page
    When the user types "S1" in the search box and chooses "Search"
    Then the box still holds "S1", and the page says "Town and city search is in development."
    And the page does not move to Check an area

  # Added 12 Dec 2026 (batch 4, #581; the review: "Mark the step 'Coming next' while the print feature is pending"). Founder, 30 Nov 2026, W4-2: the step's wording stays as launch wording; launch needs a check that printing exists.
  # Withdrawn 20 Dec 2026 (decision 0071, FE-99; founder, "Hide the step first", over "Leave it for now (Recommended)"): printing is not built, so How it works shows two steps and step 3 is hidden. This scenario returns, with its "Coming next" mark or without it, when printing is built (area-printout.feature). Kept unedited for its ID.
  @ui @withdrawn
  Scenario: LAND-32 the print step is marked as coming next
    Given the user is on the landing page
    When the user reads "How it works" (LAND-18)
    Then step 3, "Print or save it", carries the mark "Coming next" and reads "A tidy summary with a map and every source."
