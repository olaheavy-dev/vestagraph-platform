@screen @buying @renting
Feature: About the data (batch 1: the sample data's sources)
  Question it answers: "Where does each fact come from, how old is the data, and what can't it tell me?"
  Modes: both (and anyone, with no account; decision 0046)
  Added 6 Dec 2026 (batch 1, ticket D, D3; design `docs/superpowers/specs/2026-12-05-privacy-notice-and-about-data-design.md`, section "What About the data shows (D3)"; plan `docs/superpowers/plans/2026-12-05-privacy-notice-and-about-data.md`, Task 3.1; register lines FE-106, FE-33, FE-34, FE-105, DA-05, PD-22, OP-06; issue #352 for the desktop board). `screens/14-check-an-area.feature` keeps the general page's long description (AREA-25, AREA-44 to AREA-50); this file is what the page does now, from the sample data.
  Fixtures: `packages/fixtures/data/postcode-area.json` (each record's `source`, `coverage`, `doesNotEstablish`, `value` methods and `link`) and `packages/fixtures/data/pilot-topics.json` (the topics, their names and order). The page reads their bundled copies; no date, label or sentence below is typed in the page. Every source in the sample is synthetic, so no link, licence or attribution is recorded for it (rule 1).
  Board: `AboutData` (and its dark twin). Where a scenario says the board differs, the scenario wins (design, agent's calls 8 and 9): the page shows each fixture's own source label, not the board's short real name, and lists only the topics that have sample records.
  Wording status: "Sample data" and its sentence, "Link not recorded yet", "Licence not recorded yet", "Attribution not recorded yet" and the way dates are joined are proposed wording, for the founder's copy review (register line WW-33). The intro line is the board's.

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
    And a row whose record carries a link shows that link, "Radon" showing the record's own link

  @ui
  Scenario: ABOUT-06 the page uses no status word and no verdict word
    Given the user has opened "About the data"
    Then the page shows none of "Cached", "Fallback", "Old", "Unavailable" or "Live"
    And it shows none of "verified", "safe" or "approved", except inside a record's own "What it can't tell you" sentence that denies the word (the green space record says it does not establish that a space is "open, safe, clean or pleasant")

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
    And the page is one column at 390 px and the same column widened at 1440 px, with no sideways scroll
    And the dark theme keeps WCAG 2.2 AA contrast

  @ui
  Scenario: ABOUT-09 the page carries no launch placeholder
    Given the user has opened "About the data"
    Then the page shows no placeholder box and no draft marker (OP-06)
