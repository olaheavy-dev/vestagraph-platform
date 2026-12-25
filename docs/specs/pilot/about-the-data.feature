@screen @buying @renting
Feature: About the data (batch 1: the sample data's sources)
  Question it answers: "Where does each fact come from, how old is the data, and what can't it tell me?"
  Modes: both (and anyone, with no account; decision 0046)
  Added 6 Dec 2026 (batch 1, ticket D, D3; design `docs/superpowers/specs/2026-12-05-privacy-notice-and-about-data-design.md`, section "What About the data shows (D3)"; plan `docs/superpowers/plans/2026-12-05-privacy-notice-and-about-data.md`, Task 3.1; register lines FE-106, FE-33, FE-34, FE-105, DA-05, PD-22, OP-06; issue #352 for the desktop board). `screens/14-check-an-area.feature` keeps the general page's long description (AREA-25, AREA-44 to AREA-50); this file is what the page does now, from the sample data.
  Fixtures: `packages/fixtures/data/postcode-area.json` (each record's `source`, `coverage`, `doesNotEstablish`, `value` methods and `link`) and `packages/fixtures/data/pilot-topics.json` (the topics, their names and order). The page reads their bundled copies; no date, label or sentence below is typed in the page. Every source in the sample is synthetic, so no link, licence or attribution is recorded for it (rule 1).
  Board: `AboutData` (and its dark twin). Where a scenario says the board differs, the scenario wins (design, agent's calls 8 and 9): the page shows each fixture's own source label, not the board's short real name, and lists only the topics that have sample records.
  Wording status: "Sample data" and its sentence, "Link not recorded yet", "Licence not recorded yet", "Attribution not recorded yet" and the way dates are joined are proposed wording, for the founder's copy review (register line WW-33). The intro line is the board's.

  Design update, 13 Dec 2026 (batch 4, #590; founder-approved Option 1, the Data Transparency Hub, `docs/reviews/2026-12-12-about-the-data-review.md`): the page now has a forest atlas header with the banner photo, a "How a fact reaches your screen" flow (ABOUT-11) and a filterable two-column Source register (ABOUT-10). A topic's row is now a card in that grid; its name is an h3 under the page's two h2 sections. ABOUT-01 to ABOUT-07 and ABOUT-09 are unchanged; ABOUT-08's layout line changed (dated note there). Wording for the copy review: the three stage texts, "Select any stage to inspect what we check. No AI guessing, no hidden scores.", the header strip ("<N> topics documented", "England-first public & open sources", "Sample data: a made-up town"), the chapter names and the hand-off card.

  Required states (design "What About the data shows"; AGENTS.md rules 1, 4 and 7):
    the page says it shows sample data -> ABOUT-01
    one row per topic that has sample records, with its dates -> ABOUT-02
    each source shows its recorded label, so a synthetic source never reads as the real dataset -> ABOUT-03
    a link, licence or attribution that is not recorded says so -> ABOUT-04
    a row opens by keyboard to what it can't tell you, its coverage and its method -> ABOUT-05
    no status word and no verdict word -> ABOUT-06
    only sources a live feature uses -> ABOUT-07
    keyboard, target size, the phone layout widened, the dark twin -> ABOUT-08
    no launch placeholder -> ABOUT-09
    chapter filter tabs by keyboard -> ABOUT-10
    the three-stage flow by keyboard -> ABOUT-11

  @ui
  Scenario: ABOUT-01 the page says it shows sample data
    Given the user has opened "About the data"
    Then the page shows the label "Sample data" under its heading
    And the label says the sources and dates are those of the made-up sample town (proposed wording: "The sources and dates below are those of the sample data, a made-up town. They are not a record of the real datasets.")

  @ui
  Scenario: ABOUT-02 there is one row for each topic that has sample records, in the area check's order
    Given the user has opened "About the data"
    Then there is one row for each topic in "pilot-topics.json" that has a record in "postcode-area.json", in the file's order
    And each row shows the topic's name and "Data from" with its dates, quoted from the records

  @ui
  Scenario: ABOUT-03 each source shows the label its record carries
    Given the user has opened "About the data"
    When the user opens the "Getting around" row
    Then it lists each source as "Synthetic sample, shaped like …", quoted from the records
    And no source is named only by the real dataset's short name

  @ui
  Scenario: ABOUT-04 a source with no recorded link, licence or attribution says so
    Given the user has opened "About the data"
    When the user opens the "Getting around" row
    Then each source says "Link not recorded yet", "Licence not recorded yet" and "Attribution not recorded yet"
    And no licence name and no link to an official dataset page is shown for a source

  @ui
  Scenario: ABOUT-05 a row opens by keyboard to what it can't tell you, its coverage and its method
    Given the user has opened "About the data"
    When the user opens the "Getting around" row with the keyboard
    Then it shows "What it can't tell you" and "Coverage", quoted from the records
    And it shows "Method" with the distance and walking methods quoted from the records
    And each topic that lists parks, "Everyday places" and "Family view", adds "Some distances are measured to the nearest edge of the park, straight-line from the postcode centre.", the method taken from the wording data (`edgeDistanceMethod`, B7-12), not typed in the page
    And a row whose record carries a link shows that link, "Radon" showing the record's own link

  @ui
  Scenario: ABOUT-06 the page uses no status word and no verdict word
    Given the user has opened "About the data"
    Then the page shows none of "Cached", "Fallback", "Old", "Unavailable" or "Live"
    And it shows none of "verified", "safe" or "approved", except inside a record's own "What it can't tell you" sentence that denies the word
    # 24 Dec 2026 (DA-58, #704): green space was removed from the product everywhere (PD-24): its record, which said a space is not established as "open, safe, clean or pleasant", was this scenario's example of a denying sentence.

  @ui
  Scenario: ABOUT-07 sources that no live feature uses are not listed
    Given the user has opened "About the data"
    Then the page lists no map layer, no energy certificate register entry, no City Explorer source, no "How priorities are checked" row and no "How At a glance is counted" row until At a glance ships
    And no row says "We don't hold this yet"

  @ui
  Scenario: ABOUT-08 the page works by keyboard, at phone and desktop widths, in light and dark
    Given the user has opened "About the data"
    When the user works through About the data by keyboard
    Then every row can be reached and opened, and each target is at least 44 px high
    # Changed 13 Dec 2026 (#590): the next line used to read "the page is one column at 390 px and the same column widened at 1440 px" (the 720 px inner column); the approved design uses the 1200 px rail and a two-column register.
    And the page content sits in the 1200 px rail and the register is one column at 390 px and two columns at 1440 px, with no sideways scroll
    And the dark theme keeps WCAG 2.2 AA contrast

  @ui
  Scenario: ABOUT-09 the page carries no launch placeholder
    Given the user has opened "About the data"
    Then the page shows no placeholder box and no draft marker (OP-06)

  @ui
  Scenario: ABOUT-10 the chapter tabs filter the register by keyboard
    # Added 13 Dec 2026 (#590). Chapters as the approved design groups them: Daily life 7, Safety & flood 5, Homes & costs 4, Wider context 1.
    # 17 Dec 2026 (DA-52, #648): air quality left the product, so Safety & flood holds 4.
    # 24 Dec 2026 (DA-58, #704): green space was removed from the product everywhere (PD-24), so Daily life holds 6.
    Given the user has opened "About the data"
    When the user chooses the "Safety & flood" tab with the keyboard
    Then the tab says it is selected and the register lists only the topics of that chapter, in the data's order
    And each chapter tab shows how many topics it holds, and "All" shows every topic

  @ui
  Scenario: ABOUT-11 the three stages of "How a fact reaches your screen" are chosen by keyboard
    # Added 13 Dec 2026 (#590).
    Given the user has opened "About the data"
    When the user chooses the stage "3. Shown with limits" with the keyboard
    Then that stage says it is chosen and the other two do not
    And the page still shows none of "verified", "safe" or "approved" outside a record's own denying sentence
