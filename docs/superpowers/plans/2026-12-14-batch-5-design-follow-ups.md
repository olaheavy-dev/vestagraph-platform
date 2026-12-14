# Batch 5: batch 4's follow-ups

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** build the follow-up work the founder's 14 Dec 2026 answers set (FE-121 to FE-126, DA-48, WW-42).

**Founder approval:** 14 Dec 2026, prompt window: "Go, as laid out (Recommended)" (WW-43).

**Spec:** the register lines above and each page's approved review (`docs/reviews/2026-12-1*-*`); FE-111 still applies (approved renders win where a register line is silent).

## Global constraints

- Batch 4's rules carry over: no feature dropped without a register line; every removal or keep is in the pull request's inventory; rule 1 (no invented facts), rule 2 (the page never calculates figures), rule 7 (missing never zero), FE-94 alt text, rule 5 (assets registered).
- Sandbox: at most two agents; one Playwright run at a time on the machine (wait with a pattern that cannot match itself, `grep -c '[p]laywright test'`); `--workers=1`; one `make check-fast` at a time.
- Each pull request updates `docs/planning/status.md` until F (WW-42) merges; after that, the status file is updated once per batch.

## Pull requests

| PR | Tickets | Files (main) | Order | Who merges |
|---|---|---|---|---|
| A, icons | FE-121 (1): draw about 12 icons (landing sources: shield, house, folded map, panel, sprout; About the data: archive, shield, eye; Use in ChatGPT or Claude: plug, lock; recovery cards: bolt, speech square) in the set's style, register them, swap them in | the icon set, landing, about, assistant, recovery components | parallel | Agent |
| B, Check an area | FE-122: groups of two or more source stamps and "How we got this" behind "Show sources" folds (nothing removed; FE-122 note, 14 Dec), per-topic jump links removed (AREA-41 updated with a dated note), the form view on the 1200 px rail | `frontend/src/components/area/`, area specs | parallel | Agent |
| C, header | FE-123: "Check an area" in the Main nav, the current page bold with `aria-current="page"`, the phone Menu on every page beside Display | `frontend/src/components/shell/`, shell specs | parallel | Agent |
| D1, area figures | DA-48: `vestagraph_area` computes the nearby places' bar values, the green-space bar and the places-held count, with independent worked test cases (test-first skill); schema and generated files updated | `packages/vestagraph-area`, schemas, `packages/fixtures/generated/` | parallel | Agent |
| D2, area figures on the page | DA-48: Check an area draws the values from the answer; hides the places-held count when the place data is missing or failed (a real 0 shows); a 0% bar for a real place gets a small visible mark; `check.ts` checks the new fields | area components | after B and D1 | Agent |
| E, page loader | FE-121 (2): investigate a loader that never hides content without JavaScript (e.g. a slim top bar on navigation only); build it if clean, otherwise report back with evidence | site layout, loader | after C | Agent |
| F, process | WW-42: AGENTS.md "Keep the handover current" and the reviewers' handover check say the status file is updated per batch; a matching pull request in agent-workflows for the house rules | `AGENTS.md` | any time | **Founder** ("merge #N") |
| Wording review page | FE-126: every new line from batches 3 and 4 (including About the data's licence line, FE-124), where it appears, a screenshot; the founder approves, changes or rejects each | an Artifact page | any time | — |

Not in batch 5: the chat's place bars (DA-48, #638, with the chat server), the energy band ranges (FE-125, once a cited source is found) and batch 3's R10 (first load, needs the founder's Neon steps), which stays next after this batch.

## D1 definitions (DA-48)

Read from the approved Check an area render (`docs/assets/reviews/2026-12-12-area/after-desktop.webp`, [area review](../../reviews/2026-12-12-area-page-review.md)): the Places ledger says "bar shows relative distance", the 120 m bar is about 9% of the track and the 1,300 m place (the farthest) fills it; the plaque says "14 nearby places held", which is NB1 4XY's 14 recorded place records; Green space shows "94%" over a bar about 94% full.

- **Places held** (`heldPlaces.count`): the recorded or stale records of topic `transport-stop`, `amenity` or `school` (the records the Places ledger lists), with or without a distance. A gap record is not held. No search radius applies: the ledger lists every held place.
- **Distance bar** (`heldPlaces.bars`): for each held place with a distance, that distance x 100 / the farthest held distance (`heldPlaces.farthestMetres`), a whole percent, halves away from zero (decision 0034). Boundary cases: 0 m gives 0 (a real distance); the farthest gives 100; nothing can lie beyond the farthest (refused as a programming error); a place with no distance has no bar, never 0 (rule 7); with no held distance, `farthestMetres` is null and there are no bars; when every held distance is 0 m, every bar is 0. Not a share of the search radius (FE-12's 5 km would draw 120 m as 2%, not the render's 9%).
- **Green-space bar** (`greenSpaceBar`): the green-space record's published share of homes, recorded once as the new input `homesWithinPercent` (the figure its `publishedFigure` quotes; a test keeps the two the same), a whole percent, halves away from zero. Null when no share is held. 0% is a real figure and gives 0.
- Worked cases: `packages/fixtures/test-cases/area-held-places.json` and `area-green-space-bar.json`. The chat server's values (DA-48's second answer) are not in D1.

## Per pull request

Before/after inventory → build (test-first for D1) → code review (opus) → visual review for A, B, C, D2, E → `make check-fast` → pull request → Codex → merge.
