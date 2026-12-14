@screen @buying @renting
Feature: How it works and Privacy (the pilot's two public pages)
  Question it answers: "What is Vestagraph, and what does it do with my data?" (until 13 Dec 2026, #606, it also answered "how accessible is it?")
  Retired 13 Dec 2026 (#606): the separate Accessibility page (A11Y-01 to A11Y-09) left the pilot (founder, 13 Dec 2026, in the batch 4 design elevation: "Drop `/accessibility` later — skip Page 9 in this design elevation and open a small follow-up issue to retire `A11Y-01`–`A11Y-09` and remove the footer link."). Those nine scenarios stay below, tagged @withdrawn, unedited; the notes in this header that name Accessibility are the history of the 19 Nov 2026 design.
  Modes: both (and anyone, with no account; decisions 0014 and 0046)
  Added 19 Nov 2026 (pilot design batch, PR 2, plan Task 5; design `docs/superpowers/specs/2026-11-19-pilot-design-batch-design.md`, sections 5 to 7; decisions 0014, 0053, 0056, 0057, 0058; register lines DA-09, DA-35, FE-11, FE-74, SE-02, SE-07, SE-08, SE-09).
  Where: `/how-it-works` and `/privacy` (`/accessibility` until 13 Dec 2026), linked from the footer on every page and, for "How it works", from the landing's "How it works" section (LAND-25, LAND-26 in `screens/01-landing.feature`). The footer labels are "How it works", "About the data", "Privacy notice" and "Use in ChatGPT or Claude" (HOWTO-31; "Accessibility" left on 13 Dec 2026).
  Fixtures: none. The two pages are static text; they quote no figure (AGENTS.md rule 2).
  Boards: on the canvas page "Pilot · public area check", section "Pilot 9 · Public pages" (design canvas version 437, version id 1795257784-6087; the four Privacy boards redrawn on 21 Nov 2026 for the anonymous chat: the other boards were last drawn at version 425): HowItWorks (desktop, 1440 wide) and HowItWorksPhone (390), Privacy and PrivacyPhone, Accessibility and AccessibilityPhone, each with a Dark twin. Every string below that is not a quote from a record is the agent's proposed wording. The Landing boards (Landing, LandingDark, LandingPhone, LandingPhoneDark) draw LAND-25 and LAND-26: the footer reads "How it works", "About the data", "Privacy notice", "Accessibility" and "Use in ChatGPT or Claude" (HOWTO-31), and the How it works section ends with the link "More on how it works". Each placeholder is drawn in one style, a dashed, hatched slate box with its label inside it, above the exact text: 'Placeholder · <what it covers>' (a 'Draft' label for PRIV-11's draft line; founder W6-2 and W6-3, 30 Nov 2026); where a scenario lists several placeholders in one sentence, the board draws one box for the group, labelled with what it covers. No illustration is drawn (HOW-11 allows at most one).
  Launch blocker (design `docs/superpowers/specs/2026-11-21-anonymous-chat-design.md`, section 5; decisions 0063, 0064, 0065; register lines SE-10, SE-11): the chat does not go public until the Privacy notice states every fact in PRIV-04, PRIV-08 (the chat's part of it, which returns with the chat: PRIV-08 covers Report a problem only since 8 Dec 2026), PRIV-13, PRIV-14, PRIV-20 and PRIV-21 (the controller, the purposes and lawful basis, the transfer to the US and its safeguard, the keeping periods, withdrawing consent, the right to complain to the ICO). PRIV-04 is the one scenario that names the controller (0065). Check PRIV-14's complaint wording against current law before launch: legislation.gov.uk's Article 13(2)(d) now reads "the Commission under section 165 of the 2018 Act" (the Data (Use and Access) Act 2025 may rename the ICO); unverified.
  Wording status: the agent's proposed wording, for the founder's copy review before build. The facts on each page are quoted from their records (listed per scenario); the words around them are proposed. Two kinds of text are fixed by the founder's decision SE-07 and are never rewritten: the legal-part placeholder "To be written before launch (SE-02)" and the contact placeholder "Contact details to be added before launch". Accessibility's results placeholder "To be completed after testing, before launch" is from the design (section 7).
  Rule 1 and SE-07: no legal position is stated that no record decides. The controller, the lawful basis, the keeping periods, the rights, withdrawing consent and the right to complain are stated only where 0063, 0064, 0065 or 0069 decide them (PRIV-04, PRIV-13, PRIV-14, PRIV-19, PRIV-20, PRIV-21, PRIV-22 to PRIV-25); everything else stays a placeholder or is left out until its feature opens (SE-13; as of 5 Dec 2026 the one placeholder left is the mail service, PRIV-24). A placeholder is shown plainly as a placeholder, never styled as finished text. Rule 4 and 0054: no page calls an area, council or home "verified", "safe" or "approved", and none gives a score, rating or verdict.
  Facts decided on 5 Dec 2026 (SE-13, decision 0069): the Privacy notice covers only what is live after batch 1: Who we are, What we collect and what we never collect, Checking an area (PRIV-22), Remembering things on your device (PRIV-06, from 6 Dec 2026, when Recent postcodes merged), Report a problem counts (PRIV-07) and The bot check (PRIV-08) (from 8 Dec 2026, after Report a problem merged as #501, and before it is switched on), Rate limits, Hosting and security (PRIV-19), Your rights and Contact (PRIV-24). The legitimate-interest assessments are decision 0069; the purpose, lawful basis and keeping period of each live section are stated in the page (PRIV-23, PRIV-25). Report a problem's per-IP limit (BE-50) was decided differently on 6 Dec 2026 (#484, "Free: existing rule + bot check (Recommended)"): the existing Cloudflare rule is the only per-person limit, and Report a problem's bot check and overall cap are described in PRIV-07 and PRIV-08 (added 8 Dec 2026, after Report a problem merged as #501 and before REPORT_PROBLEM_OPEN is turned on). Each later feature's pull request adds its own section and brings its kept-for-later scenarios back into the run lists (SE-13). The mail service behind privacy@vestagraph.co.uk is not set up (SE-13), so one placeholder remains (PRIV-24).
  Facts decided on 21 Nov 2026 for the anonymous chat (0063, 0064, 0065), no longer placeholders: who the controller is and how to contact them (PRIV-04); the lawful basis and purposes for the chat (PRIV-20); the AI provider and the keeping periods (PRIV-13, PRIV-21); the bot check (ALTCHA, PRIV-08); the rights, withdrawing consent and the right to complain (PRIV-14). Sign-in, accounts, saved areas and chat history wait until later (0063 point 2), so no sign-in cookie is in the pilot. Facts still undecided, shown as placeholders and not invented: the lawful basis for the other kinds of processing (0057 only proposes legitimate interests for ChatGPT call fields); the legal retention wording around the periods that are decided elsewhere (FE-74's 90 days, 0057's totals with no end date, SE-08 and SE-09's 12 months); the accessibility test method, date and results.

  Board-to-scenario map (each board has a Dark twin showing the same wording; HOW-14, PRIV-17, A11Y-09):
    HowItWorks (desktop) and HowItWorksPhone: header and sections -> HOW-01 to HOW-11; links -> HOW-04, HOW-08, HOW-09, HOW-12; layout -> HOW-13
    Privacy and PrivacyPhone: header and the placeholder style -> PRIV-01, PRIV-02, PRIV-03; each section -> PRIV-04 to PRIV-14, PRIV-18, PRIV-19, PRIV-20, PRIV-21, PRIV-22 to PRIV-25; links -> PRIV-15; layout, keyboard -> PRIV-16. The boards still draw 14 sections; the page shows only the live ones (SE-13, design call 10), so the boards are not redrawn and the scenarios decide
    Accessibility and AccessibilityPhone: A11Y-01 to A11Y-08 (withdrawn 13 Dec 2026, #606)
    Landing footer and "How it works" link -> LAND-25, LAND-26

  Required states (doc 03 §5; AGENTS.md rules 1, 4 and 7):
    loading, empty, ambiguous match, not covered, not found, stale, source failed, offline: not applicable (two static pages that hold no search and no stored data; they are part of the site)
    placeholder sections (Privacy) -> PRIV-02, PRIV-03, PRIV-14
    untested (Accessibility) -> A11Y-02, A11Y-03, A11Y-04 (withdrawn 13 Dec 2026, #606)
    privacy: PRIV-04 to PRIV-13, PRIV-18, PRIV-20, PRIV-21, PRIV-22 to PRIV-25
    accessibility of the pages themselves: HOW-13, PRIV-16 (A11Y-08 and A11Y-09 withdrawn 13 Dec 2026, #606)

  # ---- How it works (design section 5) ----

  # 13 Dec 2026 (#593, founder decision FE-111, docs/reviews/2026-12-12-how-it-works-review.md): the page is the Editorial Field Guide. The title, the back link and the line under it sit in a dark forest header with the photo `06-home-viewing.jpg` beside them (below them on a phone), and the line is still the h1's next paragraph. Wording unchanged.
  @ui
  Scenario: HOW-01 the page opens with its title and what it is for
    Given the user is on the landing page
    When the user opens "How it works" from the footer
    Then the page "/how-it-works" opens with the heading "How it works"
    And a line under it says what the page is for, in plain words (proposed wording: "What Vestagraph is, where its facts come from and what it will never do.")

  # 13 Dec 2026 (#593): an "On this page" contents (a `nav`, its label a paragraph, not a heading) numbers the seven sections 01 to 07 and links to each; below 1024 px it is a box above the sections. The sections stay seven `region`s with seven level-2 headings. The numbers are CSS-generated, so they are not in a heading's text.
  @ui
  Scenario: HOW-02 the page has seven sections, in the design's order
    Given the user has opened "How it works"
    When the user reads the page from the top
    Then the section headings are, in this order: "What Vestagraph is", "Where the facts come from", "What it never does", "What “Not known” and the source stamp mean", "Explain this", "Use in ChatGPT or Claude" and "Report a problem"
    And there are no other sections (the headings are proposed wording; the order and the topics are the design's)

  # 13 Dec 2026 (#593): under the two sentences a decorative pair (aria-hidden) shows England ("Area facts with source and date, no account needed.") beside "Wales, Scotland & Northern Ireland" with a "Not yet covered" chip. Proposed wording from the approved review, for the copy review.
  @ui
  Scenario: HOW-03 "What Vestagraph is" says it shows facts about an area in England, each with its source and date
    Given the user has opened "How it works"
    When the user reads "What Vestagraph is"
    Then it says that Vestagraph shows facts about an area in England, each with where it came from and its date, and that it needs no account to check an area
    And it says other parts of the UK show "Not yet covered" (rule 6)

  @ui
  Scenario: HOW-04 "Where the facts come from" links About the data
    Given the user has opened "How it works"
    When the user reads "Where the facts come from"
    Then it says the facts come from named official and open sources, and links "About the data"
    And "About the data" opens the list of sources and their dates (AREA-44), and the page names no source or date of its own (rule 1)

  # 13 Dec 2026 (#593): both sentences sit, unchanged and still marked as never-statements, in an amber callout with two decorative pills ("No verdicts", "No guessed zeros"). The review's third pill, "No scores or rankings", is dropped (founder, 12 Dec 2026): the area check quotes published scores and ranks, so it would be untrue.
  @ui
  Scenario: HOW-05 "What it never does" says no verdicts, no scores, and missing data is never shown as zero
    Given the user has opened "How it works"
    When the user reads "What it never does"
    Then it says Vestagraph never says a place or a home is "safe", never scores or ranks places, and never gives a verdict, so the choice stays the visitor's (rules 4 and 7; 0054)
    And it says missing data is never shown as zero, a favourable value or a clean result

  # 13 Dec 2026 (#593; two sentences changed for accuracy, for the copy review: "Each fact shows its source and date." is now "Each fact names its source; dates are on About the data." (HOW-04), and "…shows where the fact came from, with a link to the source." is now "…shows where the fact came from." while no stamp has a link (FE-107)): after the four paragraphs a decorative key (aria-hidden) shows the "Not known right now" and "Not yet covered" chips and a generic "Named source" stamp, each with a short line ("No figure held for this fact; nothing guessed.", "Place or topic not covered yet.", "Links to the official source." (copy-review item: the review had "Links directly to the published record behind the fact." and a "↗"; founder, 12 Dec 2026. The line is accurate once the stamp links exist, FE-107)). It names no real source or date. The four paragraphs stay four `p` elements.
  # FE-33: the stamp is the source's icon, name and link only. "Not known right now" and "Not yet covered" are the records' own gap lines.
  @ui
  Scenario: HOW-06 "What “Not known” and the source stamp mean" explains the gap line and the stamp
    Given the user has opened "How it works"
    When the user reads "What “Not known” and the source stamp mean"
    Then it says "Not known right now" means we hold no figure for that fact and have not guessed one, and "Not yet covered" means we do not cover that place or that topic yet, so Wales, Scotland and Northern Ireland are not covered yet (rule 6; AREA-01, NEAR-04) and a topic can also be not covered for a place in England, as the Green space of "NB7 1RR" is (COMPARE-26, COMPARE-27, fixture record `NB7-1RR-AREA-GREEN-SPACE-1`)
    And it says the source stamp on a fact shows where the fact came from, with a link to the source

  # 13 Dec 2026 (#593): three decorative pills follow the two paragraphs ("Written in advance", "Reviewed by a person", "Not live AI").
  # AI-12: Explain this is pre-written, reviewed text; no live AI.
  @ui
  Scenario: HOW-07 "Explain this" is described as pre-written, reviewed text, not AI
    Given the user has opened "How it works"
    When the user reads "Explain this"
    Then it says each "Explain this" is a short text written in advance and reviewed by a person, and is not written by an AI at the time you read it
    And a topic with no reviewed text says it is not yet available (TOPIC-24)

  @ui
  Scenario: HOW-08 the "Use in ChatGPT or Claude" section links the how-to page
    Given the user has opened "How it works"
    When the user reads "Use in ChatGPT or Claude" and chooses its link
    Then it says, in one or two lines, that you can connect your own ChatGPT or Claude to Vestagraph's public area and council facts, and "Use in ChatGPT or Claude" opens (HOWTO-01)
    And the page names no host setting or plan (those are HOWTO-18 to HOWTO-28's, and are not known until tested)

  # 13 Dec 2026 (#593): between the two paragraphs a decorative specimen (aria-hidden) draws the three choices, "Wrong", "Out of date" and "Missing something", as unselected options. It is not a control.
  # The Report a problem control sits on a fact in a topic's detail (FE-74), so it has no page of its own to link to.
  @ui
  Scenario: HOW-09 the "Report a problem" section says what the control does and what is counted
    Given the user has opened "How it works"
    When the user reads "Report a problem"
    Then it says a fact's detail has a "Report a problem" link with three choices, "Wrong", "Out of date" and "Missing something", with no free text and no reply
    And it says we only count reports for each fact to see what needs checking, and links "Privacy notice" for what is kept (PRIV-07)

  @ui
  Scenario: HOW-10 the page uses no verdict words
    Given the user has opened "How it works"
    When the user reads the whole page
    Then it never calls an area, council or home "verified", "safe" or "approved" and shows no score, rating or ranking (rule 4), except where a sentence says Vestagraph never does (HOW-05)

  # 13 Dec 2026 (#593): the one picture is a photograph, not an isometric drawing: `06-home-viewing.jpg` (registered in docs/assets/README.md, web copies `06-home-viewing-480` and `-960`), alt text "Illustrative photo: a hand photographing an empty sunlit living room on a phone", no visible caption (FE-94). The scenario's "isometric style (FE-10)" does not apply to a photograph; the checks (at most one picture, an alternative text, recorded in the assets file) hold.
  # Optional: one illustration at most, in the isometric style (FE-10). If one is added it is recorded in docs/assets/README.md first (rule 5).
  @ui
  Scenario: HOW-11 the page has at most one illustration, with a text alternative
    Given the user has opened "How it works"
    When the user looks at the page
    Then there is at most one illustration, in the isometric style (FE-10), with an alternative text that says what it shows or marked as decoration
    And if there is one, it is recorded in `docs/assets/README.md`

  @ui
  Scenario: HOW-12 the page links back, and is linked from the footer and the landing
    Given the user has opened "How it works"
    When the user chooses "← Back to Vestagraph"
    Then the landing page opens
    And "How it works" is in the footer of every page (HOWTO-31) and is reached from the landing's "How it works" section (LAND-25)

  # 13 Dec 2026 (#593): the contents adds seven same-page links and, from 1024 px, a "Check an area" link to /area under it; each is at least 44 px tall and comes in reading order before the sections' own links. The "Check an area" link is hidden below 1024 px, so it is not a keyboard stop there; the check counts only the links that show.
  @ui
  Scenario: HOW-13 the page works by keyboard, with 44 px targets, on a phone and on desktop
    Given the user has opened "How it works" on a phone (390 px wide) and on desktop
    When the user works through the page by keyboard
    Then every link can be reached and used in reading order, each button and standalone link at least 44 px tall (a link inside a sentence is exempt, as WCAG 2.2 success criterion 2.5.8 allows for inline targets), with the focus visible, and nothing scrolls sideways at 390 px
    And the heading order is one level-1 heading and the seven sections as level-2 headings

  @ui
  Scenario: HOW-14 the dark twin shows the same wording
    Given the user has chosen the dark theme
    When the user opens "How it works"
    Then the same sections and wording show, with text and links in WCAG 2.2 AA contrast

  # ---- Privacy (design section 6; SE-07) ----

  # SE-07 (founder, 19 Nov 2026): every section the notice needs is drawn, filled with facts already decided; the legal parts are placeholders. The page is a draft until SE-02 is written; it never claims to be the final notice.
  # Changed 13 Dec 2026 (#605, the approved Layered Privacy Notice, docs/reviews/2026-12-13-privacy-review.md): layout only. "Who we are", "What we collect and what we never collect", "Your rights" and "Contact" are always-open cards; the seven processing sections ("Checking an area" to "Hosting and security") are closed <details> rows that the reader opens, so "the user reads" a row means opening it first. Every sentence and heading is unchanged. The review's header chips, band heading and keeping-period labels are proposed wording not yet approved and are not on the page; five rows carry a label quoting their section's "legitimate interests".
  @ui
  Scenario: PRIV-01 the page opens with its title and says it is not final
    Given the user is on the landing page
    When the user opens "Privacy notice" from the footer
    Then the page "/privacy" opens with the heading "Privacy notice"
    And a line under it says the notice is unfinished and that the parts marked "To be written before launch (SE-02)" are not yet written (proposed wording)

  # Changed 5 Dec 2026 (SE-13): only what is live. "Remembering things on your device" (PRIV-06) joined after "Checking an area" on 6 Dec 2026, when Recent postcodes (RECENT-01 to RECENT-14) merged (C1, #495); "Report a problem counts" (PRIV-07) and "The bot check" (PRIV-08) joined before "Rate limits" on 8 Dec 2026, when Report a problem (BE-50) merged (C2, #501), so the notice covers it before REPORT_PROBLEM_OPEN is turned on; "Links to other sites" (PRIV-10) joined after "Rate limits" on 6 Dec 2026, when the result's "Open in Google Maps" link (B2, #497) put the postcode in Google's address. Each of those pull requests changes this list.
  @ui
  Scenario: PRIV-02 the sections are those of what is live (SE-13), in this order, with "Hosting and security" (PRIV-19) after "Links to other sites"
    Given the user has opened "Privacy notice"
    When the user reads the page from the top
    Then the section headings are, in this order: "Who we are", "What we collect and what we never collect", "Checking an area", "Remembering things on your device", "Report a problem counts", "The bot check", "Rate limits", "Links to other sites", "Hosting and security", "Your rights" and "Contact"
    And the headings are proposed wording; the topics and their order are the design's

  # SE-07: "The page never shows a placeholder as finished text."
  @ui
  Scenario: PRIV-03 the one legal part not yet written reads exactly "To be written before launch (SE-02)", shown plainly as a placeholder
    Given the user has opened "Privacy notice"
    When the user looks for the controller details, the lawful basis, the retention wording and the rights wording
    Then each of them reads exactly "To be written before launch (SE-02)", except that every part written on 21 Nov 2026, 5 Dec 2026 and 8 Dec 2026 is not a placeholder: the controller (PRIV-04), what we collect (PRIV-05), the area check (PRIV-22), rate limits (PRIV-09), hosting and security (PRIV-19), the device storage (PRIV-06), Report a problem's counts and bot check (PRIV-07, PRIV-08), the rights and the right to complain (PRIV-14), and the lawful basis and keeping period of each live section (PRIV-23, PRIV-25, and for the two Report a problem sections PRIV-07 and PRIV-08); the one part still a placeholder is the mail service that receives privacy@ email, in "Contact" (PRIV-24), and every other section has none
    And each is shown in a visibly different style from finished text (a labelled box, not body text) and is never worded as if it were final, and no legal position is stated anywhere that no record decides (rule 1)

  # Design section 5 and decision 0065 (21 Nov 2026): UK GDPR Article 13(1)(a) requires "the identity and the contact details of the controller". The founder chose to write their name in the notice (an exception to rule 5, 0065). The name is written here and nowhere else in this file.
  @ui
  Scenario: PRIV-04 "Who we are" names Vestagraph, the controller by name, and privacy@vestagraph.co.uk
    Given the user has opened "Privacy notice"
    When the user reads "Who we are"
    Then it says what Vestagraph is in one line (the same facts as HOW-03)
    And it names the controller as Sunkanmi Olawuwo, a private individual (0063 point 6, 0065)
    And it gives privacy@vestagraph.co.uk as the contact (0063 point 6, 0065; Article 13(1)(a))
    And it names no company and no postal address (none is decided)

  # 0014 (starting position; keep nothing about anonymous visitors), 0053 (limits in the request body only, never logged, never stored), 0014's logs rule.
  # Changed 5 Dec 2026 (SE-13): the priorities and City Explorer sentences return with those features (SE-13); the anonymous-counts clause returns when a count is built (FE-05; none is built in batch 1).
  @ui
  Scenario: PRIV-05 "What we collect and what we never collect" quotes the decided facts
    Given the user has opened "Privacy notice"
    When the user reads "What we collect and what we never collect"
    Then it says that the postcode you type is only used to show your result, and that it travels in the part of the link after the "#" or in the body of a request, never in a query string or an address that reaches a log (0014 for the search; the pilot design 2026-11-13 and the pilot design batch, section 6, for the "#" and the body; place search is not built, so no place name is mentioned, SE-13)
    And it says searches are not kept against you (0014)
    And it says that when you visit, Cloudflare and our server receive your IP address and browser details, and points to "Hosting and security" (0069 assessment 1)
    And it says IP addresses are dropped or anonymised before our own logs are written (0014; 0046 note: our server, Caddy and application logs), so Cloudflare's own records are not claimed to be covered
    And it points to "Checking an area", "Report a problem counts", "The bot check", "Rate limits" and "Hosting and security" for why, on what basis and for how long (PRIV-22), with no placeholder

  # SE-08 (at most 12 months), 0014 and the landing-extras design (storing a list on the device needs consent under PECR; turning the setting on is the consent), RECENT-01 to RECENT-14, C1 (#495). Changed 6 Dec 2026 (SE-13): only the one live choice, "Remember postcodes on this device"; "Remember councils on this device" (CITY2-46, CITY2-54) and "Remember these on this device" (SE-09, PRIO-15, PRIO-19) return with their features. Theme and text size are stored nowhere (FE-23, DISP-05). No UK GDPR lawful basis is stated for the list: it stays in the browser and nothing reaches us, and no record decides one (rule 1).
  @ui
  Scenario: PRIV-06 "Remembering things on your device" names its one choice, "Remember postcodes on this device", kept only in your browser
    Given the user has opened "Privacy notice"
    When the user reads "Remembering things on your device"
    Then it names "Remember postcodes on this device", which is off until you press "Turn on", and says nothing is stored before then (RECENT-01, RECENT-02; 0014)
    And it says that when it is on your browser keeps the last 5 postcodes you check, each with the date you checked it, in this browser's storage, that they are never sent to us, and that anyone using this device can see them (RECENT-05, RECENT-11; the consent text of RECENT-02)
    And it says an entry is kept at most 12 months and older entries are dropped automatically, that "Clear" deletes the list and leaves the setting on, and that "Turn off" deletes the list and the setting (SE-08; RECENT-08, RECENT-09, RECENT-14)
    And it says why and on what basis: to let you open a postcode again without typing it, and that storing the list on your device needs your consent under the Privacy and Electronic Communications Regulations (PECR), which pressing "Turn on" gives and "Turn off" withdraws (0014; the landing-extras design)
    And it names no other thing stored on your device: no cookie, and no choice for councils or priorities (those return with their features, SE-13)

  # FE-74: the reasons and internal only; the never-stored list and the 90 days are the pilot design 2026-11-13 goal 7, the pilot design batch section 4 and REPORT-26, REPORT-28.
  # Changed 8 Dec 2026 (0069 assessment 3, "Keeping"; BE-50; the code of #501): the section is written now and the scenario is back in the run lists, before REPORT_PROBLEM_OPEN is turned on (SE-13). The report holds the source, the topic, the council where our data holds one and the reason; the record ID is left out of the notice because it is always empty today (no public record ID exists until #349, so no count carries one); the counts are in the API's memory, lost on a restart, until the database exists, then 90 days; a finished day's counts are also written to the API's log, and every request (a report makes two: the challenge and the report) writes an access-log line with the method, the route, the status, the time, the duration and a random request ID, never an IP address or the body; "never stored" is worded so that the no-row and no-finer-time promise covers the counts only, because the overall cap keeps each accepted attempt's time for an hour (8 Dec 2026, pre-push review); not personal data once counted, and receiving the report is on legitimate interests; no per-IP limit is described (#484).
  @ui
  Scenario: PRIV-07 "Report a problem counts" says what is counted, for how long, and that nothing identifies you
    Given the user has opened "Privacy notice"
    When the user reads "Report a problem counts"
    Then it says a chosen reason ("Wrong", "Out of date" or "Missing something") adds one to that day's count for the fact's source and topic, the council where our data holds one, and the reason, and there is no free text (FE-74; BE-50)
    And it says the postcode, any client key and your IP address are never stored, that the counts hold no row for each report and no time finer than the day, and that each of a report's two requests writes only the log line every request writes (the method, the route, the status, the time, how long it took and a random request number), with no IP address and none of the report (0069 assessment 3; BE-50; REPORT-26; vestagraph_api/log.py request_context)
    And it says the counts are kept in the server's memory and are lost when it restarts until our database exists, then kept 90 days, that a finished day's counts are also written to our app's log, which is kept by size, and that they are used only by us to see what needs checking and are never published (0069 assessment 3 "Keeping"; BE-50; REPORT-28, REPORT-29; FE-74)
    And it says the counts are not personal data once counted, and why and on what basis: to find facts that may be wrong, out of date or missing, with receiving the report on legitimate interests (0069 assessment 3), with no placeholder

  # 0063 point 4 and BE-42 (20 Nov 2026), BE-50 (5 Dec 2026): ALTCHA, self-hosted, checked on our own server, used proofs in memory until they expire.
  # Changed 8 Dec 2026 (SE-13; 0069 assessment 3; BE-42, BE-50): the section is about Report a problem only, and the scenario is back in the run lists, before REPORT_PROBLEM_OPEN is turned on. The chat's sentences (PRIV-08's earlier lines about "Agree and start chat", FE-86) are left out until the chat opens (SE-13). ALTCHA is now decided for Report a problem (BE-50), so the earlier placeholder for "its provider" and the placeholder for the retention wording are gone: nothing is kept beyond used proofs until they expire. "Sets no cookies and stores nothing on your device" is written because the builder confirmed it (0063): Report a problem uses the npm altcha 3.7.0 headless through altcha/lib, with no widget and no outside request, and the test in frontend/src/components/report/ReportProblem.test.tsx checks that a report leaves no cookie and nothing in local or session storage. The overall cap of 60 reports an hour for the whole site is from 0069 assessment 3 (REPORT_PROBLEM_LIMIT, BE-50). Changed 8 Dec 2026 (pre-push review): 0063 point 4's "no outside company sees visitors" was written against Cloudflare Turnstile and means no outside bot-check service; the notice says that, and that the report passes through Cloudflare like every request (0069 assessment 1), because Cloudflare proxies every request (PRIV-19).
  @ui
  Scenario: PRIV-08 "The bot check" says Report a problem's check is ALTCHA, run by your device and checked on our own server, and what is kept
    Given the user has opened "Privacy notice"
    When the user reads "The bot check"
    Then it says that when you report a problem your device works out an ALTCHA proof of work, a small calculation that makes it costly for a program to send many reports, that our own server sets and checks it so no outside bot-check service is used, and that like every request it passes through Cloudflare, described in "Hosting and security" (0063 point 4; BE-42; BE-50; REPORT-13; 0069 assessment 1)
    And it says the check sets no cookies and stores nothing on your device (0063; REPORT-16)
    And it says the site accepts at most 60 reports an hour in total, that this is a starting value and may change, that our server keeps the time of each report that passes the bot check for one hour in its memory only, and that Cloudflare's limit on requests from one IP address, in "Rate limits", applies as well (0069 assessment 3; BE-50; #484; report_store.py OverallCap)
    And it says our server keeps each proof it has accepted until the proof expires so the same proof is not accepted twice, and that this list is in memory and is lost when the server restarts (BE-42; 0069 assessment 3 "Keeping")
    And it says why and on what basis (to stop one actor flooding the counts, on legitimate interests) and how long (each used proof until it expires, and the time of each report for one hour), with no placeholder (0069 assessment 3)

  # Changed 5 Dec 2026 (SE-13, BE-50, #484): only Cloudflare's existing edge limit is live. Report a problem's own protections (the bot check and its cap) are not live yet (ticket C2; founder, 6 Dec 2026, #484: "Free: existing rule + bot check (Recommended)") and are described by C2's pull request, not here; since 8 Dec 2026 they are in "The bot check" (PRIV-08), so "Rate limits" still describes Cloudflare's rule only. The website's anonymised client key (0056), the energy lookup's limit (DA-35) and ChatGPT's caps (0057) return with those features.
  @ui
  Scenario: PRIV-09 "Rate limits" says Cloudflare limits requests to our API by IP address at its edge, and that we keep no count ourselves
    Given the user has opened "Privacy notice"
    When the user reads "Rate limits"
    Then it says Cloudflare limits how many requests one IP address can send to our API, 60 requests in 10 seconds, that these are starting values and may change (infrastructure repository wiki/vestagraph-deployment.md, cloudflare_ruleset.rate_limit, as the design cites it; 0069 assessment 1)
    And it says an IP address can be personal data (0014)
    And it says why and on what basis (to block abuse and keep the site available and secure; legitimate interests, 0069 assessment 1) and for how long (we keep no count ourselves; Cloudflare's own records are in "Hosting and security"), with no placeholder
    And it describes no limit for the chat, ChatGPT or Claude, the energy certificate lookup or Report a problem (SE-13)

  # FE-11, AREA-18, B2 (#497): written 6 Dec 2026 from the code: frontend/src/lib/area/fixed-links.ts (FIXED_LINKS.googleMaps puts the encoded postcode in Google's "search" address) and frontend/src/components/area/OutboundLink.tsx (target="_blank", rel="noopener noreferrer"), checked against every link on the result (OutboundLinks, TopicRow, NotYetCovered, HowWeGotThis, CheckThisRow): all other links are fixed addresses with no postcode (GOV.UK, Ofcom, UKradon, council planning). There is no satellite link (design, agent's call 9), so none is described. The plan's Task 2.1(a) is "yes": one link carries the postcode.
  @ui
  Scenario: PRIV-10 "Links to other sites" says which link carries the postcode, that nothing is sent until you choose it, and that no referrer goes
    Given the user has opened "Privacy notice"
    When the user reads "Links to other sites"
    Then it says one link on a result carries the postcode to another site, "Open in Google Maps", that Google will see this postcode, and that nothing is sent until you choose the link (FE-11, AREA-18; FIXED_LINKS.googleMaps)
    And it says the other links on a result, such as those to GOV.UK, Ofcom and UKradon, open another site and carry no postcode, and that site sees your visit once you follow the link
    And it says every link opens in a new tab with no referrer, that the other site's own privacy notice applies to what it receives, and that the links never pass through our logs (OutboundLink.tsx; 0014)
    And it links "About the data" (PRIV-15) and names no satellite link, because none is built

  # 0056 decision 2 and 0057: the host's own terms; what hosts send; anonymous totals; the record is Proposed.
  # Kept for when the ChatGPT and Claude connection (0056, 0057) opens (SE-13): not live in batch 1, so out of the e2e run lists; its wording is unchanged.
  @ui
  Scenario: PRIV-11 "Using Vestagraph in ChatGPT or Claude" says the host's terms apply and what we keep
    Given the user has opened "Privacy notice"
    When the user reads "Using Vestagraph in ChatGPT or Claude"
    Then it says your own ChatGPT or Claude does the AI work under its own terms, and Vestagraph's server only returns sourced facts (0056)
    And it says ChatGPT may send, with a tool call, an anonymised user ID and conversation ID, an anonymised organisation ID when there is one, a rough location, a device hint and your language, that we do not ask for these, and that Claude sends nothing documented beyond the question's details (0057)
    And it says we keep none of it, count calls per day by tool, host, outcome, city, region, country and language, and never keep what you asked (0057), with any daily total below 10 shown as "fewer than 10", and that the totals have no end date (0057)
    And the section carries a visible line that its wording is a draft to be confirmed before launch, because 0057 (SE-05) is still Proposed (proposed wording: "Draft wording, to be confirmed before launch (0057).")
    And the lawful basis and the retention wording around the totals read exactly "To be written before launch (SE-02)" (0057 only proposes legitimate interests and chooses none)

  # DA-09: never logged; open building fields only; the design says never stored. DA-35: the lookup limit is keyed by IP address, not by the certificate number.
  # Kept for when the energy certificate page (DA-09) opens (SE-13): not live in batch 1, so out of the e2e run lists; its wording is unchanged.
  @ui
  Scenario: PRIV-12 "Energy certificate numbers" says the number is never stored or logged
    Given the user has opened "Privacy notice"
    When the user reads "Energy certificate numbers"
    Then it says that when you enter a certificate number, we send the number to the government's energy certificate register to fetch that certificate, and the number is never logged and never stored (DA-09; 0014; the pilot design batch, section 6)
    And it says the lookup limit is counted in memory by IP address and never by the certificate number (DA-35)
    And it says only the certificate's open building fields are shown, never the address or postcode fields (DA-09)
    And the lawful basis reads exactly "To be written before launch (SE-02)"

  # 0063 (20 Nov 2026; sign-in waits until later, point 2), 0064 (20 Nov 2026: provider, 14 days, Neon, LangSmith EU) and the design's section 5. Replaces 0058's account, 12-month, 24-month and 30-day wording, which no longer applies in the pilot.
  # Kept for when the chat (0063, 0064) opens (SE-13): not live in batch 1, so out of the e2e run lists; its wording is unchanged.
  @ui
  Scenario: PRIV-13 "The chat" says there is no sign-in, who handles your messages, where and for how long
    Given the user has opened "Privacy notice"
    When the user reads "The chat"
    Then it says there is no sign-in in the pilot: no account, saved area or chat history is kept, and the chat works without one (0063 point 2)
    And it says your messages, including any health or similar details you type, go to Anthropic, which processes them in the US or "global", deletes them within 30 days, and keeps content its systems flag for up to 2 years (0064; the DPA's UK Addendum is the safeguard for the transfer, Article 13(1)(f))
    And it says the words of real chats are kept 14 days in our own Neon database (London), with the identifier filter and the consent receipt, then deleted, and gone from Neon's 7-day history a week later (0064, 0063 point 5)
    And it says traces without the words go to LangSmith (LangChain) in its EU region (the Netherlands), as a processor of trace data only (0064)
    And it says the IP address is used in memory for the day's count of 15 messages and is never stored (0063 point 3)
    And it says special category details, such as health details, are handled only on your explicit consent, given when you tap "Agree and start chat" (0063 point 5; UK GDPR Article 9(2)(a))
    And it says the chat sets no cookies and stores nothing on your device (0063)
    And it says the AI model that writes chat answers may not use your chats for training (0064 point 3, "No training on our content")

  # Design sections 5 and 7 (21 Nov 2026), changed 5 Dec 2026 (SE-13, 0069) and 6 Dec 2026 (review): the other rights are written; the kept-chat sentence returns with the chat (PRIV-13); withdrawing consent to Recent postcodes (turning the setting off) is written since 6 Dec 2026. Read on legislation.gov.uk on 6 Dec 2026: UK GDPR Article 13(2)(b), "the existence of the right to request from the controller access to and rectification or erasure of personal data or restriction of processing concerning the data subject or to object to processing as well as the right to data portability" (portability does not arise, 0063 design section 7); Article 21(4), "the right referred to in paragraphs 1 and 2 shall be explicitly brought to the attention of the data subject and shall be presented clearly and separately from any other information"; Article 12(3), information on action taken is given "without undue delay and in any event before the end of the applicable time period" (Article 12A, whose page could not be read on 6 Dec 2026, so the extension is worded only as "the law may let us take longer"; one month: 0063 design section 7, the ICO subject access guide). UK GDPR Article 11(2): https://www.legislation.gov.uk/eur/2016/679/article/11.
  @ui
  Scenario: PRIV-14 "Your rights" and "Contact" give privacy@vestagraph.co.uk, the rights, a month to answer, the right to object on its own and the ICO
    Given the user has opened "Privacy notice"
    When the user reads "Your rights" and "Contact"
    Then "Contact" gives privacy@vestagraph.co.uk, the same contact as "Who we are" (PRIV-04)
    And "Your rights" says you can ask for a copy of the data we hold about you, to have it corrected or erased, or to have its use restricted, and that we answer without undue delay and at the latest within one month, and that the law may let us take longer for a complex request, and we would tell you (Article 13(2)(b); Article 12(3); 0069, rights that follow; 0063 design section 7)
    And the right to object is in a paragraph of its own, led by "Your right to object.", apart from the other rights, saying you can object because we use your data on legitimate interests, and that we stop unless we can show compelling legitimate grounds that override your interests, rights and freedoms, or the use is for legal claims (Article 21(4); 0069, rights that follow, quoting the ICO's right to object guidance)
    And it says we hold almost nothing that identifies you, so we act on a request when you give enough to find your data (UK GDPR Article 11(2); 0063 point 5)
    And it says we do not use your data for profiling (0069 assessment 1: "Nothing is used for adverts, profiling or sale")
    And it says you have the right to complain to the ICO and links "the ICO's complaint page" to https://ico.org.uk/make-a-complaint/ (founder copy review, 30 Nov 2026: "\"the ICO's complaint page\" (Recommended)")
    And it says you can withdraw your consent to "Remember postcodes on this device" at any time by pressing "Turn off", which deletes the list (PECR, 0014; RECENT-09)
    And it has no placeholder for the other rights

  @ui
  Scenario: PRIV-15 the page links back and to the related pages
    Given the user has opened "Privacy notice"
    When the user chooses "← Back to Vestagraph"
    Then the landing page opens
    # Changed 5 Dec 2026 (SE-13): the link to "Use in ChatGPT or Claude" (HOWTO-16, HOWTO-17) returns with its section; "About the data" (built, D3) is linked from "Links to other sites" (PRIV-10) since 6 Dec 2026.
    And the section on links to other sites links "About the data", and "Privacy notice" is in the footer of every page (LAND-25)

  @ui
  Scenario: PRIV-16 the page works by keyboard, with 44 px targets, on a phone and on desktop
    Given the user has opened "Privacy notice" on a phone (390 px wide) and on desktop
    When the user works through the page by keyboard
    Then every link can be reached and used in reading order, each at least 44 px tall, with the focus visible, and nothing scrolls sideways at 390 px
    And a placeholder box is read by a screen reader as text, with its words "To be written before launch (SE-02)" and not hidden behind a style

  @ui
  Scenario: PRIV-17 the dark twin shows the same sections, with the placeholders still plain
    Given the user has chosen the dark theme
    When the user opens "Privacy notice"
    Then the same sections and wording show in WCAG 2.2 AA contrast, and each placeholder is still visibly different from finished text

  # Decision 0059 (DA-37): the basemap comes from OpenFreeMap's public servers. The section sits after "Links to other sites" (PRIV-02). Added after PRIV-17 so no ID moves.
  # Amended 29 Nov 2026 (FE-75 amended): the founder approved the new "larger screen … small screen" wording in a prompt window ("Approve the draft (Recommended)"); the rest is unchanged.
  # Kept for when the map (0059, FE-75) opens (SE-13): not live in batch 1, so out of the e2e run lists; its wording is unchanged.
  @ui
  Scenario: PRIV-18 "Maps" says each map view sends your IP address and the map area to OpenFreeMap
    Given the user has opened "Privacy notice"
    When the user reads "Maps"
    Then it says the map's background tiles come from OpenFreeMap, a map service run by a company other than us, and that on a larger screen, such as a laptop or desktop computer, the map loads with your result; on a phone or other small screen, it loads only when you choose "Show map" (FE-75 as amended). When the map loads, your browser asks OpenFreeMap for the tiles for the area on screen, which is the area around the postcode you checked, so OpenFreeMap receives your IP address and that area, under its own policy (0059)
    And it says OpenFreeMap says it uses no cookies, no keys and no accounts, and its privacy policy (read 19 Nov 2026) says it does not store IP addresses in its access logs, that an error log may include the IP address and the address requested, that if it detects abuse or a security threat it may switch IP logging on for up to 30 days to investigate, and that server logs are deleted after 7 days (after at most 30 days for a security incident) (0059)
    And it says OpenFreeMap's policy says it may use Cloudflare as a CDN, and that Cloudflare may collect certain information under its own privacy policy (0059)
    And our own lawful basis and retention wording read exactly "To be written before launch (SE-02)" (0059: the policy and terms are read again before launch)
    And it says that if the map cannot load, the facts still show (MAP-27)

  # Added after review (19 Nov 2026): 0014 says the notice covers what hosting and security services handle. Written 5 Dec 2026 (SE-13, 0069 assessment 1) from 0046's note, 0060, 0068 and the founder's infrastructure repository (wiki/vestagraph-deployment.md, decisions D4 and D9), as the design cites them. No Neon: it is not created yet (group B adds it). How long our logs are kept is stated by size, as the app's containers are set (deploy/compose.yml: json-file, 3 files of 10 MB); the Caddy container's own log has no size limit yet (infrastructure wiki, "Known drift"; fixed at the next planned Caddy recreate); the founder confirms both at the copy review and decides whether a period in days is set first. Added after PRIV-18 so no ID moves.
  @ui
  Scenario: PRIV-19 "Hosting and security" names the services that handle your IP address and browser details, what each keeps and where it sits
    Given the user has opened "Privacy notice"
    When the user reads "Hosting and security", which sits after "Links to other sites" (PRIV-02)
    Then it opens with a line that the services below take part when you visit, without saying each one handles your IP address, because the app never receives it, and it names Cloudflare as the proxy for every request: its own request analytics hold IP addresses and no postcodes for about 31 days and are never exported or copied by us; it is a US company, and its customer data processing agreement relies on the UK extension to the EU-US Data Privacy Framework and, for UK data otherwise, on the EU standard clauses with the ICO's UK Addendum (0046 note; 0060; 0069 assessment 1; Cloudflare customer DPA version 6.4)
    And it names DigitalOcean as the runner of our server in London, a US company whose data processing agreement relies on the Data Privacy Framework's UK Extension, then a UK addendum, and that does not promise to keep data in London (0068)
    And it names Caddy, the web server in front of the app, which keeps no access log for Vestagraph and removes the IP address, the requested address and the headers from its error entries (infrastructure decision D4)
    And it says the app never receives the IP address, because Caddy removes it first, and that its logs hold no postcode and no IP address (infrastructure decision D9; 0014)
    And it says why and on what basis (to deliver the pages and keep the site available and secure; legitimate interests, 0069 assessment 1) and for how long (Cloudflare about 31 days; our app containers' logs are overwritten by size, 3 files of 10 MB each; Caddy's own error log holds no address, web address or headers and has no size limit yet, infrastructure wiki "Known drift"), with no placeholder
    And it names no Neon, no chat service and no service that is not live (SE-13)

  # Added 21 Nov 2026 (anonymous chat design, section 7; decisions 0063, 0064): Article 13(1)(c) and 13(2)(a). Added after PRIV-19 so no ID moves.
  # Kept for when the chat (0063, 0064) opens (SE-13): not live in batch 1, so out of the e2e run lists; its wording is unchanged.
  @ui
  Scenario: PRIV-20 the chat's purposes and lawful basis are stated for each processing
    Given the user has opened "Privacy notice"
    When the user reads "The chat"
    Then for each processing it says its purpose and its lawful basis (Article 13(1)(c)): answering your questions and the day's limit and bot check are on legitimate interests (0063 point 9, with a written assessment for each); keeping chat words 14 days to fix problems is on legitimate interests; special category details such as health details are on your explicit consent (Article 9(2)(a)); answering privacy requests is on legal obligation (0063 point 9)
    And it says anonymous daily counts are not personal data (0063 point 9)
    And no lawful basis is stated for a processing that no record decides (rule 1)

  # Kept for when the chat (0063, 0064) opens (SE-13): not live in batch 1, so out of the e2e run lists; its wording is unchanged.
  @ui
  Scenario: PRIV-21 the chat's keeping periods are stated
    Given the user has opened "Privacy notice"
    When the user reads "The chat"
    Then it states each keeping period (Article 13(2)(a)): Anthropic deletes within 30 days and keeps flagged content up to 2 years; our Neon table keeps the words 14 days and Neon's history 7 days more; LangSmith keeps its traces, which have no words, 14 days (0064); the IP address is not kept (PRIV-13)
    And it names no period that no record decides (rule 1), and gives no keeping period for the chat's daily totals (none is decided); Report a problem's 90 days are PRIV-07's

  # ---- Added 5 Dec 2026 (SE-13, decision 0069): what is live. Added after PRIV-21 so no ID moves. ----

  # 0069 assessment 2; 0014; FE-105 (the sample postcodes send nothing); SHARE-04 and SHARE-05 (the shared link keeps the postcode after the "#").
  @ui
  Scenario: PRIV-22 "Checking an area" says where the postcode goes, that it is never stored or logged, and what a shared link carries
    Given the user has opened "Privacy notice"
    When the user reads "Checking an area"
    Then it says the postcode you type travels after the "#" of the link and in the body of the request our server answers, is used only to give you the result, and is never stored or logged (0014; 0069 assessment 2)
    And it says the sample postcodes (NB1 4XY, NB7 1RR and NB9 9ZZ) and "Try a sample" use data inside the page and send nothing (FE-105)
    And it says that when you open or copy the address of a result, the postcode is after the "#", which your browser does not send to a server (SHARE-06: opening a link with the postcode after the "#" runs the search as if it were typed)
    And it says you do not have to type a postcode, and can try the sample postcodes instead (Article 13(2)(e); FE-105); it states no statutory or contractual requirement, because no record decides one (listed for the founder)

  # 0069 (the lawful basis of each live processing); 0063 point 9 and its design section 5.
  @ui
  Scenario: PRIV-23 each live section says why, and on what basis
    Given the user has opened "Privacy notice"
    When the user reads "Checking an area", "Report a problem counts", "The bot check", "Rate limits", "Hosting and security" and "Contact"
    Then each has a "Why, and on what basis." line naming its purpose and its lawful basis (Article 13(1)(c)): the area result you asked for, finding facts that may be wrong, out of date or missing, stopping one actor flooding the counts, blocking abuse and keeping the site available and secure, and delivering the pages and keeping them secure are on legitimate interests (0069 assessments 2, 3 and 1); answering a privacy request is on legal obligation (0063 point 9)
    And no basis is stated that 0069 or 0063 does not decide (rule 1)

  # SE-13 (mailbox: "Not set up yet"): the Contact section names the address; the mail service that receives it, and how long request emails are kept, are written when the founder sets the mailbox up.
  @ui
  Scenario: PRIV-24 "Contact" names privacy@vestagraph.co.uk and the mail service is still to be named
    Given the user has opened "Privacy notice"
    When the user reads "Contact"
    Then it gives privacy@vestagraph.co.uk (PRIV-14)
    And the sentence on the mail service that receives it and how long request emails are kept reads exactly "To be written before launch (SE-02)" in a box labelled "Placeholder · the mail service that receives privacy@ email and how long request emails are kept" (SE-13, PRIV-25)
    And no other section of the notice has a placeholder (PRIV-03)

  # Article 13(2)(a): the period for which data is stored. As PRIV-21 does for the chat.
  @ui
  Scenario: PRIV-25 each live section states its keeping period
    Given the user has opened "Privacy notice"
    When the user reads "Checking an area", "Report a problem counts", "The bot check", "Rate limits" and "Hosting and security"
    Then "Checking an area" says nothing is kept, because the postcode is dropped when the answer is sent (0069 assessment 2)
    And "Rate limits" says we keep no count ourselves, and points to "Hosting and security" for Cloudflare's own records
    And "Hosting and security" gives Cloudflare's about 31 days and says our app containers' logs are overwritten by size, not by date, 3 files of 10 MB each, says Caddy's own error log holds no address, web address or headers and has no size limit yet, and names no period that no record decides (rule 1)
    And "Report a problem counts" and "The bot check" give their keeping periods (PRIV-07, PRIV-08): the counts in memory until the database exists and then 90 days (BE-50, 0069 assessment 3), and each used proof until it expires (BE-42)
    And the keeping period of request emails is in the placeholder in "Contact" until the mailbox is set up (PRIV-24)

  # ---- Accessibility (design section 7) ----

  # Withdrawn 13 Dec 2026 (#606; founder, 13 Dec 2026: "Drop `/accessibility` later — skip Page 9 in this design elevation and open a small follow-up issue to retire `A11Y-01`–`A11Y-09` and remove the footer link."): the separate Accessibility page is gone. Kept unedited for its ID.
  @ui @withdrawn
  Scenario: A11Y-01 the page states the target as WCAG 2.2 level AA
    Given the user is on the landing page
    When the user opens "Accessibility" from the footer
    Then the page "/accessibility" opens with the heading "Accessibility"
    And it says the aim is to meet WCAG 2.2 level AA and links the standard ([W3C: WCAG 2.2 (opens w3.org)](https://www.w3.org/TR/WCAG22/))
    And it says "aim" or "target", not that the aim is met

  # Withdrawn 13 Dec 2026 (#606; founder, 13 Dec 2026: "Drop `/accessibility` later — skip Page 9 in this design elevation and open a small follow-up issue to retire `A11Y-01`–`A11Y-09` and remove the footer link."): the separate Accessibility page is gone. Kept unedited for its ID.
  @ui @withdrawn
  Scenario: A11Y-02 the page says the site has not been tested yet
    Given the user has opened "Accessibility"
    When the user reads the status
    Then it says Vestagraph has not been tested yet, in the words "has not been tested yet"

  # Withdrawn 13 Dec 2026 (#606; founder, 13 Dec 2026: "Drop `/accessibility` later — skip Page 9 in this design elevation and open a small follow-up issue to retire `A11Y-01`–`A11Y-09` and remove the footer link."): the separate Accessibility page is gone. Kept unedited for its ID.
  @ui @withdrawn
  Scenario: A11Y-03 the test results and known issues are a placeholder
    Given the user has opened "Accessibility"
    When the user looks for the test results and known issues
    Then they read exactly "To be completed after testing, before launch"
    And the placeholder is shown plainly as a placeholder, not as finished text, and names no tool, date, score, result or issue (rule 1)

  # Rule 1: no conformance claim before a test.
  # Withdrawn 13 Dec 2026 (#606; founder, 13 Dec 2026: "Drop `/accessibility` later — skip Page 9 in this design elevation and open a small follow-up issue to retire `A11Y-01`–`A11Y-09` and remove the footer link."): the separate Accessibility page is gone. Kept unedited for its ID.
  @ui @withdrawn
  Scenario: A11Y-04 the page never claims conformance
    Given the user has opened "Accessibility"
    When the user reads the whole page
    Then it never says the site "conforms", "complies", "is compliant", "is accessible to everyone" or "meets" WCAG, and states no conformance level as achieved

  # Withdrawn 13 Dec 2026 (#606; founder, 13 Dec 2026: "Drop `/accessibility` later — skip Page 9 in this design elevation and open a small follow-up issue to retire `A11Y-01`–`A11Y-09` and remove the footer link."): the separate Accessibility page is gone. Kept unedited for its ID.
  @ui @withdrawn
  Scenario: A11Y-05 the contact route stays a placeholder (the Privacy notice's contact is a privacy route only)
    Given the user has opened "Accessibility"
    When the user looks for how to report an accessibility problem
    Then it reads exactly "Contact details to be added before launch", with no email address, form or phone number (the Privacy notice's contact, PRIV-14, is a privacy route only, so this stays a placeholder until an accessibility contact is decided)

  # Withdrawn 13 Dec 2026 (#606; founder, 13 Dec 2026: "Drop `/accessibility` later — skip Page 9 in this design elevation and open a small follow-up issue to retire `A11Y-01`–`A11Y-09` and remove the footer link."): the separate Accessibility page is gone. Kept unedited for its ID.
  @ui @withdrawn
  Scenario: A11Y-06 the page names no enforcement or complaints route, because none is decided
    Given the user has opened "Accessibility"
    When the user reads the page
    Then it names no regulator, no complaints procedure and no legal duty (no record decides one; rule 1)

  # Withdrawn 13 Dec 2026 (#606; founder, 13 Dec 2026: "Drop `/accessibility` later — skip Page 9 in this design elevation and open a small follow-up issue to retire `A11Y-01`–`A11Y-09` and remove the footer link."): the separate Accessibility page is gone. Kept unedited for its ID.
  @ui @withdrawn
  Scenario: A11Y-07 the page links back and is linked from the footer
    Given the user has opened "Accessibility"
    When the user chooses "← Back to Vestagraph"
    Then the landing page opens
    And "Accessibility" is in the footer of every page (HOWTO-31)

  # Withdrawn 13 Dec 2026 (#606; founder, 13 Dec 2026: "Drop `/accessibility` later — skip Page 9 in this design elevation and open a small follow-up issue to retire `A11Y-01`–`A11Y-09` and remove the footer link."): the separate Accessibility page is gone. Kept unedited for its ID.
  @ui @withdrawn
  Scenario: A11Y-08 the page works by keyboard, with 44 px targets, on a phone and on desktop
    Given the user has opened "Accessibility" on a phone (390 px wide) and on desktop
    When the user works through the page by keyboard
    Then every link can be reached and used in reading order, each at least 44 px tall, with the focus visible, and nothing scrolls sideways at 390 px

  # Withdrawn 13 Dec 2026 (#606; founder, 13 Dec 2026: "Drop `/accessibility` later — skip Page 9 in this design elevation and open a small follow-up issue to retire `A11Y-01`–`A11Y-09` and remove the footer link."): the separate Accessibility page is gone. Kept unedited for its ID.
  @ui @withdrawn
  Scenario: A11Y-09 the dark twin shows the same wording, with the placeholder still plain
    Given the user has chosen the dark theme
    When the user opens "Accessibility"
    Then the same wording shows in WCAG 2.2 AA contrast, and the placeholder is still visibly different from finished text
