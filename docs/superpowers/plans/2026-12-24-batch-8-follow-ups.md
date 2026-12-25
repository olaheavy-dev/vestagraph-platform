# Batch 8 follow-ups: green space out, "found", reflow

> **For agentic workers:** a small WW-38 batch after batch 8. Two pull requests in parallel worktrees, each reviewed, then Codex, then the agent merge.

**Decisions (founder, 24 Dec 2026, prompt windows; register lines FE-132 and DA-58):**
- #702: "\"found\" everywhere (Recommended)": "No stops found in this source", "No schools found in this source".
- #704: "Remove it everywhere now (Recommended)": green space leaves sample pages, specs, wording, the green-space bar and the boards, as air quality did in batch 7 (DA-52). 25 Dec 2026: removed entirely, not shown as "not yet covered", and the boards are updated by a scripted pass with checks (DA-58 note).

**Agent ruling:** #682 is a layout fix. The pages look the same at normal text sizes, so it needs no new board. At 320 px wide with the root text at 200%, nothing on a page may be wider than the screen (WCAG 2.2 1.4.10 and 1.4.4).

**Not in this batch:** #669, which waits for the first real load (R10).

## Pull requests

| PR | Contents | Merge |
|---|---|---|
| 9F-A | This plan, FE-132, DA-58; #704 green space removed; #702 "found" | Agent |
| 9F-B | #682 page-content reflow at 320 px with 200% text | Agent |

## Acceptance criteria

**9F-A**
- Green space appears nowhere on sample or real pages, in `area-result.json`, the wording files, the specs (scenarios withdrawn or edited the way DA-52 did for air quality) or the boards (canvas pass, read first, no force, dated notes). Real pages do not list it at all, never as zero or a clean result (rule 7; DA-58 note, 25 Dec 2026).
- The green-space bar (DA-48) is gone from the area package, the generated files and the page, along with its tests. The At a glance counts follow the generated files, with boards updated to match.
- Stops and schools read "No stops found in this source" and "No schools found in this source", with tests and boards to match.
- Pre-flight: every mention of green space, the green-space bar and "recorded in this source" is updated or given a dated note.

**9F-B**
- At 320 px with root text at 200%, `document.documentElement.scrollWidth` is at most the viewport width on `/`, `/how-it-works`, `/privacy`, `/about-the-data`, `/use-in-chatgpt-or-claude`, `/energy-certificate`, `/area` and `/chat`. A Playwright test checks each one.
- Nothing changes at 390 px and 1440 px with default text (before and after screenshots).

## End
Update `docs/planning/status.md` once when both have merged (WW-42).
