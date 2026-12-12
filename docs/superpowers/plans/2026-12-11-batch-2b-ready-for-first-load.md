# Batch 2b: ready for the first real load

> **For agentic workers:** this batch plan orders the tickets and records the founder's answers. Build each pull request with superpowers:subagent-driven-development and test-driven-development; the acceptance criteria come from each issue plus the decisions below. Run `make check-fast` before every push.

**Why:** batch 2 is merged (B2-1 to B2-8, B2-7c). These are the open tickets between the merged pipeline and batch 3's first real load (0070): each one either makes a load wrong, slow or unsafe if left, or is a fact batch 3 relies on.

**Decisions (founder, 11 Dec 2026, prompt windows; WW-37, BE-54, DA-41):**
- Scope: "All six, A→B→C (Recommended)", built start to finish, three pull requests, questions asked up front (WW-33's way of working).
- #536, column types: "Adapters declare them (Recommended)", over types from the register's Table Schema. Each adapter's `tidy` returns its columns' database types; a value that does not fit fails the load (inside `load_candidate`'s transaction), not a later lookup.
- #539, crime and partial months: "Research + safe rule (Recommended)": search police.uk's changelog history for any partial-month case and record what is found; the rule for the read path is that when the changelog names a force for the latest month (late, partial or refreshed data), the crime topic for postcodes in that force reads "Not known right now" for that month; draft a short question to police.uk for the founder to send if they choose (the agent sends nothing).

**Merges:** A and C are agent merges (AGENTS.md "When merging"). B changes the licence register and a workflow, so it is a founder merge: the sandbox rules need the founder's message to name the pull request by number, so B ends with one "merge #N" ask.

## Pull request A: pipeline core (`feat/batch-2b-pipeline-core`), agent merge

| Ticket | Delivers | Acceptance (tests named in the build) |
|---|---|---|
| #549 | `spreadsheet.sheet_rows(path, sheet) -> list[list[Any]]` (raises `TidyError` like `read_sheet`) used by council tax's and private rents' cover readers and affordability's year columns; one fixed English month table (not `calendar.month_name`, which follows the locale) | No behaviour change: every existing adapter test passes unchanged; one test per new function |
| #536 | `TidyResult.column_types: Mapping[str, str]` (default empty: text), passed by `run_source` to `load_candidate`; each of the eight adapters declares its numeric and date columns; the postcode lookup reads typed values instead of calling `int()` | A non-numeric value in a typed column fails the load with `load-error:22P02` and leaves no edition (test with the test database); each adapter's good sample still loads; the postcode lookup's typed path is tested |
| #535 | `TidyResult.unique_columns: Sequence[str]` and `index_columns: Sequence[str]` (default empty); `load_candidate` creates the unique index and the indexes inside the same transaction, before the edition becomes a candidate; the postcode directory declares `pcds` unique | A repeated `pcds` fails the load (`load-error:23505`) with nothing left behind; the index exists on a loaded edition (checked in `pg_indexes`); the real-data design's "so the primary-key index is used" becomes true |

## Pull request B: the postcode directory confirmed (`feat/onspd-confirmed`), founder merge

| Ticket | Delivers | Acceptance |
|---|---|---|
| #537 | Each point in #537 checked against the current ONSPD edition's own User Guide and download (field names, `DOINTR`/`DOTERM` format, zip layout, country codes), with the date read; the register record's `sourceUrl` set to the publisher's page and its licence evidence read from the download; a way for `fetch` to find the current edition's download (the publisher's own listing, as for GOV.UK and ONS), so it needs no address from the caller; the postcode directory added to the weekly contract test | A test per changed behaviour; the contract test's big set includes `ons-postcode-directory`; one real fetch and tidy in the sandbox (memory measured, one at a time); the validator passes |

## Pull request C: research (`docs/batch-2b-research`), agent merge

| Ticket | Delivers | Acceptance |
|---|---|---|
| #531 | Cloudflare R2's free tier and EU-located buckets read from Cloudflare's own pricing and data-location pages, with the date read; the group B design and `docs/references/third-party.md` corrected where they differ | Every figure quoted with its page and date; nothing from memory |
| #539 | police.uk's changelog history searched for partial-month cases (each quoted with its date); the safe rule above written into the real-data design's "Crime: forces missing a month" section and the B2-9 plan's crime task; a short draft question to police.uk in the pull request for the founder | Quotes only from police.uk's own pages; the rule is testable by batch 3's crime task |

## Order and parallel work

A's three tickets change the same files (`run.py`, `editions.py`, the adapters), so they run one after another. C touches documents only and runs alongside A. B starts after A merges (it changes the postcode directory adapter, which A also changes).
