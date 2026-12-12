# Batch 2: the data pipeline core, the postcode lookup and the first sources

> **For agentic workers:** this batch plan orders the tickets. B2-1 to B2-7c follow the group B plan, [`2026-11-20-stage-5b-group-b-data.md`](2026-11-20-stage-5b-group-b-data.md), Tasks 1 to 7 (test first; acceptance criteria as written there). B2-8 and B2-9 are new: their acceptance criteria come from their issues (B2-0). Use superpowers:subagent-driven-development with test-driven-development, and the `test-first` skill for anything numeric or legal.

**Decisions:** [0070](../../decisions/0070-mvp-scope-and-first-source-licences.md) (PD-23, DA-39, BE-51, WW-34; founder, 8 Dec 2026), [0061](../../decisions/0061-pilot-data-pipeline-postcodes-and-walking-times.md), [0062](../../decisions/0062-database-packages-and-test-database.md). **Design:** [`2026-11-20-stage-5b-data-design.md`](../specs/2026-11-20-stage-5b-data-design.md).

**Goal:** the pipeline core, with editions, checks, switching live, rollback, raw files, runs and freshness, plus the licence register, the postcode lookup and the first source adapters, all tested against a throwaway PostGIS database. Batch 2 also writes the design for the area check to read real data. Nothing goes live in batch 2: Neon is created in batch 3 (0070).

**Where it runs:** this cloud sandbox (2 cores, 4 GB until infrastructure #200): one `make check` at a time, and run the pipeline's pytest alone before the full check. The founder's PC works on the launch blockers #512 to #515 at the same time (WW-34).

**Merges:** founder-only pull requests (B2-1, B2-2, B2-7c) are merged by the agent once Codex is clean and every check is green, after the founder's one-line "merge #N" for each (WW-34). Other tickets follow AGENTS.md "When merging".

## Tickets, in order

| # | Ticket | Delivers | Depends on | Merge | Parallel with |
|---|---|---|---|---|---|
| B2-0 | Issues | One issue per ticket below, with its acceptance criteria and named tests | — | — | everything |
| B2-1 | Pipeline package, migrations, test database (group B Task 1) | `packages/vestagraph-pipeline` (database, identifiers, Alembic, first migration); a PostGIS fixture in `make check`; a PostGIS service in CI; psycopg's named LGPL exception in the dependency review; AGENTS.md (Docker needed; data-build workflows on the founder-merge list); `docs/references/third-party.md` | — | Founder (CI, licence exception, AGENTS.md) | B2-2, B2-9 |
| B2-2 | Licence register (Task 2) | `source-register.schema.json` and `source-register.json`, with a record for every MVP source and its status from 0070 (DA-39) as `statusDecision`; validator tests | — | Founder (licence terms) | B2-1, B2-9 |
| B2-3 | Editions, checks, switching live, rollback (Task 3) | `editions.py`, `checks.py`, the source lock, `load_register`, `require_cleared` | B2-1, B2-2 | Agent | B2-4 |
| B2-4 | Raw files (Task 4) | The local raw store; R2 only in a contract test outside the merge gate; `boto3` (BE-41) | B2-1 | Agent | B2-3 (merge one first: both change `uv.lock`) |
| B2-5 | Running a source, and freshness (Task 5) | `run.py`, `freshness.py`, the state file | B2-3, B2-4 | Agent | B2-9 |
| B2-6 | Postcode lookup (Task 7) | The ONSPD adapter, `normalise_postcode`, `lookup_postcode`, one test per outcome; the postcode never in a log or an exception | B2-5 | Agent | B2-7a, B2-7b |
| B2-7a | Flood risk by postcode (Task 6) | Adapter, synthetic sample, tidy tests | B2-5 | Agent | B2-6, B2-7b |
| B2-7b | Police crime (Task 6) | Adapter, sample; the publisher's month becomes the edition date | B2-5 | Agent | B2-6, B2-7a |
| B2-7c | Nightly contract tests | `.github/workflows/contract-tests.yml` (contents: read for the tests; issues: write for the failure report only, decision 0029, founder 11 Dec 2026; outside the merge gate) | B2-7a or B2-7b | Founder (workflow) | B2-8 |
| B2-8 | Small cleared sources | Adapters for the DfT connectivity metric, IoD 2025 (once its licence is found stated, 0070), MHCLG council tax, ONS affordability and ONS private rents; `python-calamine` (BE-51) | B2-5 | Agent | B2-6, B2-7 |
| B2-9 | Design: the area check reads real data | Spec and plan: the record shape from the `_current` views (data contract first); postcode to ONSPD to each topic's query; `vestagraph_area` doing every calculation; About the data and `/healthz/data` from the register; Neon as a new recipient (0069 and the Privacy notice); the gaps in #490 | — | Agent (documentation; the founder approves the design in a prompt window) | everything |

## After batch 2 (batch 3 onwards, in outline)
- **Batch 3:**
  - create Neon (founder), then a one-off first load from the founder's PC (0070);
  - measure the server's memory, then the scheduler (Dagster or timers, 0061) and its infrastructure;
  - the API read path, part 1.
- **Batch 4:** the place sources (NaPTAN, GIAS, Ofsted, the Ofsted childcare register once its licence is decided, school demand, Price Paid, planning, broadband, air quality, radon, green space) and the OpenStreetMap places extract; the read path, part 2; About the data from the register.
- **Batch 5:** walking times (the Sheffield trial, a stop for the founder's go-ahead on cost, then England and ODbL publishing), and the bus timetable build.
- **Batches 6 to 7:** the map layers, City Explorer and the energy certificate lookup (0070).
- **Last batch:**
  - the launch blockers of 0061, plus whatever is left of #512 to #515;
  - the Privacy notice and 0069 update for Neon;
  - the samples removed, then `AREA_CHECK_OPEN`.
