# Build Tasks: sources inline on each fact line (Check an area)

Generated from: `.design/area-sources-inline/brief.md` and the boards `AreaSourcesInline*.dc.html` on the design canvas.
Date: 16 Dec 2026. Issue #636, batch 7, step 7S part 2. **Start only after the founder has approved the boards and answered the brief's "Decisions needed"; record the answers as one register line (FE-1xx) first.** The tasks below assume the recommended answers; where an answer differs, change the task before building.

*Dated note, 17 Dec 2026: approved (founder, 16 Dec 2026, FE-127) and built in PR 7S. Air quality was removed before the build (DA-52, #678), so the built counts are 62 stamps, 16 topic rows and 22 topic-row stamps; the 64 and 23 below are kept as the design-time record.*

**Done for the whole ticket:** for NB1 4XY every source stamp is still in the page (count before equals count after), every topic row shows its stamps on its level line with no fold, the page height at 1440 px is recorded against the render's 4,088 px, and keyboard, screen reader, 390 px, Larger text, dark mode and print still work.

## 0. Record before changing anything
- [x] On `main`, with the sample NB1 4XY at 1440 px, record in the pull request description: the page height, the height of each section (header, At a glance, Jump row, each chapter, Not yet covered, links, How we got this, Coming next), and the count of `[data-stamp]` elements (expected 64: brief's inventory). Use a short throwaway Playwright script or the browser tool; do not commit it. *(Done 17 Dec 2026: 62 stamps after DA-52; heights in FE-127 and #679.)*

## 1. The stamp is text, not a target (`SourceStampLink.tsx`)
- [x] Remove `min-h-11` from `SourceStampLink`; keep 12 px at weight 500, the icon at 14 px (the board), `text-secondary`. Keep `data-stamp`.
- [x] Keep the icon and the label's first word together (a `whitespace-nowrap` span round the icon and the first word), and let the rest of the label wrap; add `overflow-wrap: anywhere` for one long word.
- [x] Add an inline variant of `StampList` (`inline` prop or a new `InlineStampList`): a `<ul role="list">` with an `aria-label` ("Sources for <topic>"), shown inline so the stamps flow after the level words, 12 px between stamps, 16 px line height.
- **Tests:** Vitest for the stamp (no minimum height class; icon hidden from screen readers; the label text verbatim) and for the list's name. Update the Playwright checks "a source stamp: 12 px at 500, a target at least 44 px tall" (`e2e/parity/area-result.spec.ts`) and "a source stamp is 12 px at 500 with a target at least 44 px tall" (`e2e/parity/area-topics.spec.ts`): keep 12 px at 500; replace the 44 px check with "is not focusable and is not a link".

## 2. The topic row (`TopicRow.tsx`)
- [x] Split the row into the head (tile, name, summary lines, headline figure, chevron, as today) and a full-width body indented to the text (48 px: tile plus gap) that holds, in this order: the level line with its stamps, gap pills, the note, links, Check this rows.
- [x] The level line stays a `<p class="text-xs …">` holding the level words; the stamp list follows it inside one wrapper, inline. A row with no level (crime) shows the list alone in the same place.
- [x] Remove `StampGroup` from the topic row: no "Show sources" fold on any topic row. Keep `relative z-10` on the body so text in it can be selected without opening the topic. *(Built: only the level line's text is raised, `relative z-10`, so its blank space still opens the topic; 7S pre-push review P3-1.)*
- [x] Check the reading order (name, summary, level and sources, gaps, note, links, Check this) and that the headline figure stays `aria-hidden`.
- **Tests:** Vitest: a row with three stamps renders three stamps after the level words and no `<details>`; a row with no level renders its stamps; the list is named "Sources for Schools". Playwright: the existing row checks (16 px padding, 16 px name, 14 px summary, 12 px `p.text-xs`, headline right-aligned) still pass; at 320 and 390 px with Larger text, nothing scrolls sideways and the summary keeps 120 px or more.

## 3. At a glance and Places (`AtAGlance.tsx`, `RightColumn.tsx`)
- [x] At a glance: the stamp joins the "From the postcode centre" line as in the topic rows (inline list, one stamp). *(Built: the single stamp is text after the level words, not a list of one; agent's ruling in FE-127, for the founder to confirm.)*
- [x] Places: the stamp stays on its own line under the kind and walking time, now 16 px tall (task 1 does this).
- **Tests:** the existing At a glance and Places Playwright checks pass; each card and each place still has exactly one `[data-stamp]`.

## 4. The fold code that is left
- [x] `StampGroup` is then used only by the topic details panel (`TopicDetail.tsx`), which keeps its fold (out of scope). Keep `ShowSources` for the panel and How we got this. Update the FE-122 comments in `TopicRow.tsx` and `ShowSources.tsx` to point at the new register line.
- [x] Update the FE-122 Playwright block in `e2e/parity/area-result.spec.ts` ("A row with two or more stamps, found from the page…"): topic rows have no fold; How we got this still folds; the panel test stays.

## 5. Proof (Playwright, NB1 4XY)
- [x] **Count:** `[data-stamp]` count on the page equals the count recorded in task 0 (expected 64), and the 23 topic-row stamps are all visible without pressing anything.
- [x] **Every label:** each topic row's stamp texts equal the row's `stamps` from the view (the brief's list), in order.
- [x] **Height:** record the page height at 1440 px for NB1 4XY in the test output and the pull request (expected about 5,700 to 5,800 px against 4,088 px); assert only that it is lower than the task 0 figure, so the test does not pin a number.
- [x] **Keyboard:** Tab from the first topic's name reaches the next control with no fold summary between; no stamp takes focus.
- [x] **390 px, light and dark:** the level line runs the full row width; no sideways scroll at 320 px; dark-mode stamp colour is `--color-text-secondary`.
- [x] **Print:** emulate print media; every topic-row stamp is visible.
- [x] axe passes on the result page in both themes.

## 6. Docs and specs (pre-flight)
- [x] Register: the new FE line with the founder's answers; mark FE-122's topic-row fold as amended (italic dated note, as the register does).
- [x] Specs: update TOPIC-27 and TOPIC-33's stamp wording to FE-107 if the founder agrees (brief, "Wording that differs"), and any scenario that says a topic row's stamps fold (`grep -rn "Show sources" docs/specs`).
- [x] `grep -rn "44 px\|min-h-11\|Show sources\|FE-122" frontend/src/components/area docs/specs docs/product` and fix anything stale.
- [x] Update `docs/planning/status.md` only at batch end (WW-42). *(Done in PR 7S: the pre-push review asked for the FE-127 note, P2-1.)*

## 7. Reviews and commit
- [ ] `make check-fast`; map each "Done" line above to its test; pre-push review with `visual-reviewer` against the boards at 390 and 1440 px, light and dark.
- [x] Commit `feat: sources inline on each fact line (#636)`.
