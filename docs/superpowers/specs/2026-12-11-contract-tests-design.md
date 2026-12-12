# Nightly contract tests for the source adapters (B2-7c, #525)

Short design (a small change). Plan context: group B Task 6 ("the nightly contract test fetches each live source"); batch 2 plan, ticket B2-7c; decision 0029 (live-service tests stay out of the merge gate).

## Why

Each adapter checks a publisher's file format with tests built on synthetic samples. Those tests cannot notice when a publisher renames a column, moves a sheet or changes a marker. A contract test downloads the real file and runs the adapter's own `tidy` over every row, so a format change shows up within a day or a week, before a scheduled load meets it.

## Goals

- A workflow, `.github/workflows/contract-tests.yml`, that runs the contract tests nightly for the small sources and weekly for the big ones, and on demand (`workflow_dispatch`).
- A failed run opens an issue titled "Contract tests failing", or comments on it while it is open, as decision 0029 says ("a failure opens an issue"). GitHub also emails the founder, as for the uptime check (the account that last changed the `cron` line). Founder, 11 Dec 2026, prompt window, after the pre-flight found the approved design had left 0029's issue out: "Open an issue, as 0029 says (Recommended)".
- Permissions: `permissions: {}` at the top; `contents: read` for the two test jobs; `issues: write` only for the `report` job, which runs only when a test job fails and checks out no code. No secrets; not a required check and not part of `make check`.

## Non-goals

- The R2 raw-store contract test (it needs a key; it stays a by-hand run).
- The postcode directory: its adapter takes the edition's download address from the caller, and #537 is open to confirm the download layout and `sourceUrl`. It joins the weekly set once #537 settles a stable address (named in #537). *Note, 11 Dec 2026 (#537, pull request B): it has joined the big set. The adapter now finds the newest edition itself from the ONS Open Geography Portal's listing, so the weekly test also notices a change to that listing.*
- Loading anything into a database.

## Approaches

1. **Small nightly, big weekly** (chosen). Six small sources (flood risk by postcode, IoD 2025, council tax, affordability, private rents, DfT connectivity; each under 70 MB) every night; the big set weekly (the crime archive, several GB, and from #537 the ONS Postcode Directory, a 254 MB zip holding a 1.5 GB CSV).
2. Everything nightly: simplest, but pulls several GB a night from police.uk for a monthly publication.
3. Everything weekly: lightest, but a change could go unseen for a week.

Founder, 11 Dec 2026, prompt window: "Small nightly, big weekly (Recommended)".

## Design

- **Tests:** `packages/vestagraph-pipeline/tests/test_sources_contract.py`, every test marked `live` (so `make test` and CI never run them). No new marker: `pyproject.toml` keeps `live` as the one marker for ordinary Python tests, so the two sets are two test functions, `test_contract_small_source_tidies` and `test_contract_big_source_tidies`, selected by name (`-k contract_small` or `-k contract_big`; agent's call, 11 Dec 2026). One parametrised test per set: for each adapter, `fetch` into `tmp_path`, `tidy`, consume every row, and assert at least one row and no `TidyError`. Each source is its own parameter, so one failure names its source and the others still run.
- **Workflow:** two jobs on `ubuntu-latest`, each selecting its test by name: `small` (cron nightly, off the hour) and `big` (cron weekly, Sunday night, off the hour). `workflow_dispatch` takes a choice of `small`, `big` or `both`. Each job: checkout (pinned by commit), set up uv (pinned), `uv sync --locked --all-packages`, run `pytest -m live -k contract_small` (or `contract_big`), with a job timeout. Actions pinned by commit SHA, `persist-credentials: false`, as the other workflows do (zizmor and actionlint check it).
- **Comment block** at the top, in the uptime check's style: why it runs, who gets the email, the 60-day inactivity rule.

## Merge

Founder merge (a new workflow; WW-34's one-line "merge #N").
