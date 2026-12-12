# Batch 3: the area check reads real data

> **For agentic workers:** this batch plan records the founder's answers and the order. The tasks, acceptance criteria and tests are in the approved plan, [`2026-12-08-area-check-real-data.md`](2026-12-08-area-check-real-data.md) (tasks B1, R1 to R11, F1), and its design, [`../specs/2026-12-08-area-check-real-data-design.md`](../specs/2026-12-08-area-check-real-data-design.md). Work the WW-38 way (AGENTS.md "Planning"): build start to finish, each task reviewed, a final review per pull request, Codex, then merge. Run `make check-fast` before every push.

**Decisions (founder, 11 Dec 2026, one prompt window; WW-39, IN-10, DA-42):**
- Scope: "All 12, boards first (Recommended)": B1, R1 to R11 and F1 in this batch. The boards are drawn first and the read side (R1 to R9) is built while the founder reviews them; F1 follows the board review. Nothing visitors see changes until R11 merges and the founder switches the live server (`AREA_DATA_SOURCE=database`).
- Neon: "Launch (Recommended)" (0070's default), usage-only with no monthly minimum, London (`aws-eu-west-2`), PostGIS. Read on Neon's pages on 11 Dec 2026: storage $0.35 per GB-month, compute $0.106 per CU-hour, scale-to-zero after 5 minutes, 7-day restore; Free was ruled out because it caps storage at 1 GB per project and blocks writes above it. The agent's rough working, not a quote: about $3 to $9 a month at pilot traffic. Suggested: a spending alert when the project is created (IN-05).
- #552, crimes without a location: "Note, measured per force (Recommended)". Each edition, `vestagraph_area` works out each force's share of crimes with no location; when it is 1% or more (the agent's proposed threshold, chosen with the option), the crime topic shows the count with a plain note that this force publishes some crimes without a location, so the count may be lower than the real figure. Built in R6 (crime topic) with R3 (the calculation, test first); the note's words go to the copy review.
- Copy review: "One review at the end (Recommended)": R2's wording file and B1's card words are built with the specifications' and boards' wording, and the founder reviews every new word in one sitting at the end of the batch, before anything goes live (as WW-33).

**Founder steps inside the batch (planned stops):**
1. Review the six boards once B1 has drawn them (the read side keeps building meanwhile).
2. R10: create the Neon project (London, Launch, keep the 5-minute scale-to-zero), set the reader role's password in Neon and SOPS, and run the one-off first load from the PC; the agent then measures timing and memory.
3. R11: the "merge #N" for the privacy record and notice for Neon.
4. The end-of-batch copy review.

**Checks the batch makes before anything goes live:** Neon's DPA read directly (section 8, international transfers; the UK addendum) for R11; whether Neon keeps query parameter values, tested on the real project in R10 (the plan stops and asks the founder if it does).

- R11 / live-switch checklist (R8): before switching `AREA_DATA_SOURCE=database`, confirm the state file is mounted and readable by the API and `DATA_STATE_FILE` is set (until `/healthz/data` lands in R13). The API logs `area_state_file_unreadable` once at start-up when it is not.

**Order:** B1 first (boards), alongside R1, R2 and R3 (different files); then R4; R5; R6 and R8; R6b (the changelog adapter, DA-43) after R6; R7 and R9; F1 after B1's review and R1; R10a (Table Schemas, founder merge) before R10; R10 when the founder is ready; R11 before the live switch. Pull requests are grouped by the files they touch; founder merges: R10a (the licence register), R11, R6b if it adds a register record (and any workflow or `deploy/` change a task needs).

**Added 12 Dec 2026 (FE-109, founder: "API names the place (Recommended)"):** R5b, the answer names the Crown dependency (`place`: `channel-islands` or `isle-of-man`, from ONSPD's country code); the card quotes it and AREA-55 is switched on. Builds on R1, R5 and F1; agent merge.

**Added 12 Dec 2026 (DA-47, founder: "Command now, server timer next (Recommended)"):** R10b, a pipeline command (`python -m vestagraph_pipeline state-file <path>`) that writes the state file; it runs after R8 (it is read by R8's reader), agent merge, and the founder runs it after the first load. The server timer is R13b (batch 4).

**Added 11 Dec 2026 (R6 report and the founder's DA-43):** R6b, police.uk changelog adapter (DA-43: "Pipeline reads the changelog (Recommended)"); R10a, Table Schemas for the batch 2 sources, because R6 found that several register records have none, so the pipeline refuses to make them live.

**Added 12 Dec 2026 (R9's parity review, FE-110):** F1b (the page draws the crime note, shows connectivity's score and says "Not known" for a rent line with no figure) and R6c (the council tax year stored and shown). Founder: "Fix all four, in this batch (Recommended)"; connectivity "Show the score (Recommended)". The live switch waits for both.
