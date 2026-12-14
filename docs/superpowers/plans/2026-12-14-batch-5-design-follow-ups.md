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
| D2, area figures on the page | DA-48: Check an area draws the values from the answer | area components | after B and D1 | Agent |
| E, page loader | FE-121 (2): investigate a loader that never hides content without JavaScript (e.g. a slim top bar on navigation only); build it if clean, otherwise report back with evidence | site layout, loader | after C | Agent |
| F, process | WW-42: AGENTS.md "Keep the handover current" and the reviewers' handover check say the status file is updated per batch; a matching pull request in agent-workflows for the house rules | `AGENTS.md` | any time | **Founder** ("merge #N") |
| Wording review page | FE-126: every new line from batches 3 and 4 (including About the data's licence line, FE-124), where it appears, a screenshot; the founder approves, changes or rejects each | an Artifact page | any time | — |

Not in batch 5: the energy band ranges (FE-125, once a cited source is found) and batch 3's R10 (first load, needs the founder's Neon steps), which stays next after this batch.

## Per pull request

Before/after inventory → build (test-first for D1) → code review (opus) → visual review for A, B, C, D2, E → `make check-fast` → pull request → Codex → merge.
