# Batch 8: noticed-issue tidy-up

> **For agentic workers:** this batch plan records the founder's answers, the order and each pull request's acceptance criteria. Work the WW-38 way: build the batch start to finish, one review per pull request, Codex, then the merge where the rules allow it.

**Goal:** close the small, low-risk `noticed` issues left by batch 7, so places on real data behave the same for every source and the page passes its focus and reflow checks.

**Decisions (founder, 23 Dec 2026, prompt windows; register lines DA-54, FE-129 and FE-130):**
- Batch: "Noticed-issue tidy-up (Recommended)", while R10 (infra#218) waits on the founder's Neon steps.
- #668, a late place source: "Show with a stale label (Recommended)". Stops, schools and OpenStreetMap places from a source past its allowed age still show with status `stale`, and count as held; as FE-33 sets, a stale row looks the same as a recorded one and its source stamp gives the data date (DA-48's definition: "the recorded or stale" records). This replaces batch 6's ruling (6C: "a source that is not loaded, not live or stale leaves its category out") for stale only; a source that is not loaded or not live still hides its category and the count (rule 7).
- #677, the credit in topic panels: "No, keep one credit". The single credit line stays under the main Places list; each row's source stamp still names the source. No board or page change; #677 closes.
- #661, script-focused text: "No halo on non-controls (Recommended)". Every element that receives focus only by script (`tabIndex={-1}`: headings, status lines) shows no focus box in either theme, as the "Checking <postcode>…" line does since #653; real controls keep their visible focus ring.

**Agent rulings (no founder question needed):**
- #670: allow `distanceMetres` 0 for every place topic (the schema already allows it for amenity places); the page already shows 0 m as "under 10 m". Cost if wrong: none for users; the contract only stops refusing a real answer.
- #682: the header wraps at large text sizes (WCAG 2.2 1.4.10 Reflow, https://www.w3.org/WAI/WCAG22/Understanding/reflow.html).
- #675: the board counts follow `packages/fixtures/generated/area-result.json` (rule 2: figures come from the generated files).

**Not in batch 8:** #669 (park query speed) needs the first real England load to measure with `EXPLAIN ANALYZE`; it waits for R10 and stays open.

## Pull requests and order

| PR | Contents | Files (main) | Merge |
|---|---|---|---|
| 8A | This plan and register lines; #668 stale places show; #670 distance 0 allowed | `docs/`, `packages/vestagraph-area-read/`, the area record schema and contract, `frontend/src/components/area/` only if the stale label needs it | Agent |
| 8B | #661 no halo on script-focused text; #682 header reflow at 320 px and 200% text | `frontend/src/` styles and components, `frontend/e2e/` | Agent |
| 8C | #675 board counts (canvas pass, read first, no force, dated note) | the design canvas | Agent (no repository change, or a one-line docs note in 8A) |

**Order:** 8A and 8B in parallel worktrees (different files). 8C alongside, on the canvas. At most two builders at once (sandbox memory).

## Acceptance criteria

**8A**
- A place source past its allowed age: its places keep their rows with status `stale`, their distances and bars, and count towards places held, for stops, schools and amenity places alike. The page treats them as facts, as it does every stale fact (FE-33); no new wording without the wording review page (FE-126).
- A source not loaded or not live: unchanged (category `source-failed`, count hidden, never "0 places").
- Tests: `test_found_places_late_source_left_out` and its amenity twin are replaced by tests that a late source's places show as `stale` and are counted; a test that a missing source still hides them; worked examples for the count with one late source and one live source.
- `distanceMetres` 0 is valid for stops and schools in the schema and the API contract; a worked test for a stop exactly at the postcode point (0 m) passes the contract check.
- Pre-flight: the batch 6 plan's 6C line, DA-48's note, the batch 7 plan's rule 7 line and the builder docstrings say the same as the new rule.

**8B**
- Every `tabIndex={-1}` focus target in `frontend/src` shows no focus box when focused by script, in light and dark themes; buttons, links and inputs keep their focus ring. A Playwright test checks a script-focused heading in both themes and a control's ring.
- At 320 px wide with the root text at 200%, the site header is no wider than the screen. A Playwright test checks it.

**8C**
- The At a glance counts for NB1 4XY on CompareStates, Priorities, PrioritiesDesktop and ShareStates (and their Dark copies) match `area-result.json`, with a dated note on the canvas.

## End of the batch
Update `docs/planning/status.md` once (WW-42): what merged, next steps, and the founder's to-dos.
