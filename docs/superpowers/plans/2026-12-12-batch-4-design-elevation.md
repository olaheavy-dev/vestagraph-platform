# Batch 4: the pilot pages' design elevation

> **For agentic workers:** this batch plan records the founder's answers and the order. Each page's requirements, acceptance criteria and target renders are in its build issue and its approved review in `docs/reviews/`. The tracker is #580. Work the WW-38 way (AGENTS.md "Planning"): build each page, review it (code and visual, against its approved renders), Codex, then merge. Run `make check-fast` before every push.

**Decisions (founder, 12 Dec 2026, one prompt window; FE-111, WW-41):**
- When: "Batch 4, start now (Recommended)": built while the founder does batch 3's remaining steps (R10 Neon and the first load, R11 the privacy record, the copy review). It touches only the web pages; the live switch still waits for R10 and R11.
- Design source: "Approved review renders win (Recommended)": for each page in #580, its approved review (`docs/reviews/…`) and its renders replace the canvas board as the floor; the boards stay the floor for every other page (FE-111).
- Pace: "One PR per page, no stops (Recommended)": each page is its own pull request (reviewed, visually checked against its approved renders, Codex, merged by the agent), built back to back; the founder looks at each page after it merges and can ask for changes (WW-41). This replaces #580's "founder acceptance before the next page" for batch 4.
- `/area` states the v3 review does not cover (retired, no location, Crown Dependency, too new; F1b's crime note and connectivity score): "Restyle them in v3, then you check (Recommended)": #585 applies v3's look to them and includes before and after captures of each state in its pull request for the founder to check; their wording stays as specified until batch 3's copy review.

**Pages and order (#580's approved order):**

| # | Page | Build issue | Approved review |
|---|---|---|---|
| 1 | Landing `/` | #581 | `docs/reviews/2026-12-11-landing-page-review.md` |
| 2 | Check an area `/area` | #585 | `docs/reviews/2026-12-12-area-page-review.md` |
| 3 | About the data | #590 | `docs/reviews/2026-12-12-about-the-data-review.md` |
| 4 | How it works | #593 | `docs/reviews/2026-12-12-how-it-works-review.md` |
| 5 | Energy certificate | #595 | `docs/reviews/2026-12-12-energy-certificate-review.md` |
| 6 | Chat | #600 | #599 (merged 12 Dec 2026) |
| 7 | Use in ChatGPT or Claude | #603 | its merged review |
| 8 | Privacy | #605 | its merged review (#604) |
| 9 | Retire the separate /accessibility page | #606 | its merged review |
| 10 | Recovery and Loading states | #608 | its merged review |
| 11 | Shared site shell (header and footer) | #609 | the landing v2 renders |

**Scope while the founder is away (13 Dec 2026, one prompt window):** "All of them, shell last (Recommended)": rows 1 to 11, the shared shell last so every page changes together. #606: "Build it as reviewed" (the inventory shows where every accessibility statement moves). Shell design: "The landing v2 renders (Recommended)". Removals the approved review does not explicitly make: "Keep it, ask you later (Recommended)": the element stays (restyled), the pull request still merges, and each one is listed for the founder. The landing keeps its entrance animation (FE-113).

**Nothing significant dropped (founder, 12 Dec 2026):** before changing a page, the builder takes an inventory of the current page at 390 and 1440 px, light and dark: every section and heading, link and button (with its target), image, factual text (sample facts, source credits, limits), form state, footer link and passing scenario. After building, each row is marked kept, changed or removed. "Removed" is settled only where the page's approved review explicitly removes or replaces it, quoted; any other removal is marked "removed – needs founder" and brought to the founder to discuss (founder: "Don't count as a bug just discuss with me"), with the agent's view on keeping or dropping it; while the founder is away the element is kept and the question waits (13 Dec 2026). The inventory table goes into the pull request description, with before and after screenshots, and the visual review checks it.

**Parallel work:** pages whose files do not overlap may build in parallel worktrees, at most two at a time, and at most two browser test jobs at once (the sandbox has 2 GB and ran out of threads with three); each worktree runs its browser tests on its own `E2E_PORT` (#575). Image copies (`make resize-images`) and `docs/assets/README.md` are shared, so merges resolve them in order.

**Who does what (founder, 12 Dec 2026, prompt window: "Other session reviews, I build (Recommended)"):** another session produces #580's design reviews (pages 7 to 10 next); this batch builds each page once its review has merged. The building session comments on a build issue when it starts, so the page is never built twice.

**Founder steps in this batch:** look at each merged page and say if anything should change; check #585's restyled `/area` states.
