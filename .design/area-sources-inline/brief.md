# Design Brief: sources inline on each fact line (Check an area)

**Issue #636, batch 7, step 7S part 1 (decision 0031). Written 16 Dec 2026. Status: approved (founder, 16 Dec 2026, FE-127), built in PR 7S.**

*Dated note, 17 Dec 2026: Air quality was removed before the build (DA-52, #678), so the built page has 62 stamps, 16 topic rows and 22 topic-row stamps (How we got this 22). The numbers below (64, 17, 23) are kept as the design-time record. Measured heights are in FE-127 and #679.* Nothing is built until the founder approves the boards on the design canvas (page "Pilot · public area check", title "Pilot 12 · Sources inline on each fact line"):

- `AreaSourcesInline.dc.html` and `AreaSourcesInlineDark.dc.html` (1440 px);
- `AreaSourcesInlinePhone.dc.html` and `AreaSourcesInlinePhoneDark.dc.html` (390 px).

It builds on FE-33 (the source stamp is the source's icon and name), FE-107 (the stamp shows the sample record's own source label, with no link), FE-122 (nothing removed; only groups of two or more stamps fold behind "Show sources") and the approved render `AreaResultDesktop.dc.html` / `AreaResult.dc.html`.

## Problem

After FE-122's folds, Check an area at 1440 px is about **6,356 px** tall for NB1 4XY. The approved render is **4,088 px** (1.55 times shorter). The founder asked for a follow-up (14 Dec 2026, prompt window: "Yes, a follow-up ticket").

The cause in the topic rows is the source stamp, not the number of stamps:

- Each stamp (`SourceStampLink`) is a 44 px tall box on its own line, because it was a link when FE-33 made it one. Since FE-107 (6 Dec 2026) a stamp is **not a link and not a control**: nothing to press, so it needs no 44 px target.
- A closed "Show sources" fold is also 44 px, so folding two or three stamps saves almost nothing (the issue's own finding).
- Every topic row therefore spends about 48 px (44 px plus a 4 px gap) on its sources, under everything else. 17 rows × 48 px is about 816 px of the page.

## The rule: sources sit on the level line

Each fact line already ends with a **level line**: the 12 px grey line that says which area the fact covers ("From the postcode centre", "Council area: Northbridge"). The render draws the sources straight after it. The rule:

1. **The level line carries the row's source stamps inline**, after the level words, in the same 12 px grey text. Each stamp is its source icon (14 px, decorative) and the record's own source label, verbatim (FE-107). There is no middot: the icon starts each stamp, and 12 px of space separates them.
2. **The line wraps like a sentence.** A long label breaks between words onto the next 16 px line, with no 44 px box. The icon and the first word of each label stay together, so an icon never ends a line alone.
3. **The level line runs the full width of the row** (from the text's left edge, past the headline figure, to the row's right edge), as the render's stamp row does. The name and summary keep their column beside the headline figure. What follows the level line in the row (gap pills, the note, links, Check this rows) runs full width too, in the same order as today.
4. **A row with no level line** (Recorded crime: its summary already says "Counts within 1 mile …") shows its stamps as a line of their own in the same place and style.
5. **Nothing is dropped and nothing folds on a topic row.** Every stamp a row has today is on its level line, always visible. With no 44 px boxes, a fold would save nothing, so the topic rows' "Show sources" folds go (see "Decisions needed": this amends FE-122's "All stamps" reading for topic rows).

### Several sources on one line

A row shows every source of its records once each, in the topic's record order (`stampsOf`, unchanged). With two or three long sample labels the line simply wraps: for NB1 4XY, Schools and Family view run to three lines at 1440 px and Getting around and Housing affordability to two. No source is shortened, merged or dropped. If the real source names (after the licence register, DA-05) are shorter, the same rule gives one line.

### The other places that show a stamp

The same stamp component is used in At a glance, Places near NB1 4XY and the topic details panel. The 44 px minimum goes there too (one component), so:

- **At a glance:** each card's stamp joins its "From the postcode centre" line, as on the topic rows.
- **Places near NB1 4XY:** each place's stamp stays on its own short line under the kind and walking time, 16 px tall instead of 44 px (the column is narrow, and the render's right-aligned stamp would wrap a long sample label into four lines).
- **Topic details panel:** no layout change; each stamp is 16 px tall. The panel's own "Show sources" fold (several stamps at its end) is out of scope and stays.
- **How we got this:** no change; its list stays folded behind "Show sources and limits for each topic" (FE-122).

## Keyboard and screen readers

- A stamp is plain text, so it is **not** a Tab stop (as today). Removing the four topic-row folds removes four Tab stops (their summaries) from the page; Tab goes from one topic's name to the next topic's links or name.
- The level line is one block: the level words, then a list. Screen readers hear, for example: "From the postcode centre. Sources for Getting around, list, 2 items: Synthetic sample, shaped like the NaPTAN stop data. Synthetic sample, shaped like the Bus Open Data Service timetable data." The list's name is "Sources for <topic>", so no two lists share a name. The icons stay hidden from screen readers.
- The row's open-the-topic hit area (the name button's area covers the whole row) is unchanged. The level line sits above it (`relative z-10`, as the stamps do today), so selecting a source label to copy it does not open the topic.
- Find in page now finds every source label without opening a fold.

## 390 px

- The same rule applies at every width; there is no phone-only fold.
- Because the level line runs the full row width (334 px of text at 390 px, not the 148 px column beside the headline figure), the long labels wrap into fewer lines. Estimated topic rows' source lines at 390 px: about 640 px against about 816 px today, so the phone page gets shorter too, not longer.
- Nothing scrolls sideways at 320 px or at the Larger text size: a label breaks between words, and a single long word (such as "postcodes-in-areas-at-risk") may break inside it (`overflow-wrap: anywhere`).

## Dark mode

Same rule; only tokens change. The level line and the stamps use `--color-text-secondary` (dark: about #9AA1A8 on the card #161B22, about 6.9:1; light: #56655E on white, about 6.2:1). The icons use the same colour. No new colour.

*Correction, 17 Dec 2026 (7S visual review P3-2): the figures above were estimates and do not match the tokens. The page draws `--color-text-secondary` as #4A5A53 (light) and #B1B7BD (dark). Measured contrast (WCAG relative luminance): light 6.87:1 on the paper #FAF8F2 and 6.24:1 on the linen #F1EDE3 (the Places panel, the lowest); dark 9.35:1 on #0D1117 and 8.74:1 on the linen #121922 (the lowest). Every pairing is above 4.5:1.*

## Print

With no fold on the topic rows, every stamp prints in place with no help from `beforeprint`. Printed stamps keep PRINT-18 (no arrow, not styled as a button) and PRINT-17's 12 pt minimum. The How we got this fold keeps its print rule.

## Inventory: every source stamp, before and after (NB1 4XY, 1440 px, no panel open)

Counted from the sample data (`postcode-area.json`, `pilot-topics.json`) and the view code (`stampsOf`, `placesFor`). Part 2's Playwright test confirms the count on the built page: the number of `[data-stamp]` elements before equals the number after.

| Where | Before: stamps | Before: how shown | After: stamps | After: how shown |
|---|---|---|---|---|
| At a glance (4 cards) | 4 | each on its own 44 px line | 4 | on each card's "From the postcode centre" line |
| Places near NB1 4XY (14 places) | 14 | each on its own 44 px line | 14 | each on its own 16 px line |
| Topic rows: Getting around | 2 | folded | 2 | level line |
| Everyday places | 1 | 44 px line | 1 | level line |
| Schools | 3 | folded | 3 | level line |
| Family view | 3 | folded | 3 | level line |
| Places of worship | 1 | 44 px line | 1 | level line |
| Green space | 1 | 44 px line | 1 | level line |
| Transport connectivity | 1 | 44 px line | 1 | level line |
| Flood | 1 | 44 px line | 1 | level line |
| Recorded crime | 1 | 44 px line | 1 | own 16 px line (no level line) |
| Planning nearby | 1 | 44 px line | 1 | level line |
| Air quality | 1 | 44 px line | 1 | level line |
| Radon | 1 | 44 px line | 1 | level line |
| Sold nearby | 1 | 44 px line | 1 | level line |
| Council tax by band | 1 | 44 px line | 1 | level line |
| Housing affordability | 2 | folded | 2 | level line |
| Broadband | 1 | 44 px line | 1 | level line |
| Deprivation | 1 | 44 px line | 1 | level line |
| **Topic rows, total** | **23** (13 shown, 10 in 4 folds) | | **23** (all shown) | |
| How we got this (one line per topic) | 23 | in one fold | 23 | in one fold (unchanged) |
| **Page total** | **64** | | **64** | |

The labels, each verbatim from the records (FE-107): Synthetic sample, shaped like … the NaPTAN stop data; the Bus Open Data Service timetable data; an OpenStreetMap extract; the Get Information about Schools register; the Ofsted inspection outcomes data; the council school admissions statistics; the Natural England Accessible Greenspace Standard data; a published transport connectivity measure; the Environment Agency postcodes-in-areas-at-risk download; the police.uk crime data; the Planning Data Platform; the Defra modelled background air pollution maps; the BGS and UKHSA Indicative Atlas of Radon; the HM Land Registry Price Paid Data; the council tax levels set by local authorities; the ONS house price to workplace-based earnings ratio; the ONS Price Index of Private Rents; the Ofcom Connected Nations postcode data; the English Indices of Deprivation 2025.

## Expected height at 1440 px (estimate)

About **5,700 to 5,800 px**, down from about 6,356 px (about 1.4 times the render's 4,088 px). How it was estimated (reading only, no browser):

- Text width of a full-width level line at 1440 px: 1,120 px rail, minus the 352 px Places column and 40 px gap, minus the row's padding and the 48 px tile indent: about 656 px. Geist at 12 px averages about 6.4 px a character, so about 100 characters a line.
- Each row's level words plus its stamps (label length plus about 6 characters for the icon and spacing) give its line count. Today each row spends 48 px on sources; inline, the extra lines total about 270 px for all 17 rows. Saving: about **545 px**.
- Notes, links and Check this rows at the full row width wrap into fewer lines: about **60 px**. The At a glance cards: about **16 px**.
- Total: about 620 px saved. The Places column also loses about 390 px, but it is shorter than the topics column, so the page height does not change from it.

**This ticket alone will not reach the render's length.** About 1,650 px of the gap is elsewhere on the page. Part 2 records the measured height and the height of each section, so the rest can be planned from measurements (see "Decisions needed").

## Wording that differs from the specs (for the founder)

- **TOPIC-27** says the Radon stamp is "BGS and UKHSA" (FE-69) and **TOPIC-33** says the Housing affordability stamp is "Office for National Statistics". Since FE-107 the page shows the sample records' own labels ("Synthetic sample, shaped like the BGS and UKHSA Indicative Atlas of Radon"; and two labels for Housing affordability, the ratio's and the rents'). This design keeps FE-107. The two spec lines are stale against FE-107 already (not caused by this change); part 2 updates them, or they wait for the licence register.
- **New words:** none visible. The screen-reader name of each list, "Sources for <topic>", is new (the folds used "Show sources for <topic>"), for the founder's copy review.

## Decisions needed (asked in the prompt window, then recorded as a register line)

1. Approve the boards: inline at every width, and no "Show sources" fold on topic rows (amends FE-122's "All stamps" for topic rows only).
2. Remove the 44 px minimum height from the stamp everywhere it appears (it is not a control since FE-107), and change the two Playwright checks that ask for it.
3. Accept that this ticket brings the page to about 5,750 px, with a measured follow-up for the rest; or also shrink each topic name's own box from 44 px to its text (its hit area stays the whole row), about 340 px more.
4. Keep the stamp labels verbatim (FE-107), or shorten the repeated "Synthetic sample, shaped like" with one sample line per section.

## Out of scope

- The topic details panel's layout and its own fold; How we got this; the printout (H8).
- Real source names and links (licence register, DA-05).
- Any other cause of the page's length (part 2 measures it).
