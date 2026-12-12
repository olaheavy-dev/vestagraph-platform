# B2-8: small cleared sources, implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** five source adapters in the pattern of group B Task 6 (DfT connectivity, IoD 2025, MHCLG council tax, ONS affordability, ONS private rents), the shared HTTPS download helper (#540), `python-calamine` (BE-51), and IoD 2025's register record moved to `cleared` with its licence evidence (0070's condition).

**Architecture:** each adapter is a module in `packages/vestagraph-pipeline/src/vestagraph_pipeline/sources/` exporting `SOURCE_ID` and `ADAPTER` (`fetch(dest)`, `tidy(raw) -> TidyResult`), like `ea_flood_risk_postcode.py`. Shared code goes in three small modules: `download.py` (one HTTPS download with caps, #540), `govuk.py` (find the current attachment through the GOV.UK Content API) and `spreadsheet.py` (read one named sheet with `python-calamine`, find its header row, map named columns). Tidy keeps each fact as published (rule 2), keeps a missing or suppressed value as `None` (rule 7), and never adds, rounds or reshapes figures beyond turning a wide year table into one row per year.

**Tech stack:** Python 3.14, `python-calamine` 0.10.x (BE-51, MIT), standard library `urllib`, `zipfile`, `xml.etree.ElementTree.iterparse` (only if Task 3's measurement needs it), pytest.

**Spec:** issue #526; batch plan [`2026-12-08-batch-2-pipeline.md`](2026-12-08-batch-2-pipeline.md); group B Task 6 in [`2026-11-20-stage-5b-group-b-data.md`](2026-11-20-stage-5b-group-b-data.md); the join table in [`../specs/2026-12-08-area-check-real-data-design.md`](../specs/2026-12-08-area-check-real-data-design.md) ("Each topic's query"). Publisher formats were read on 11 Dec 2026 from each publisher's own page and file (research notes in the pull request).

## Global constraints

- Test names `test_<method>_<condition>_<result>`. Every sample is synthetic, made by a test helper (no committed binary copied from a publisher), and listed in `tests/samples/README.md`.
- Each adapter has Task 6's three tests: `test_tidy_good_sample_expected_rows` (rows worked by hand in the test), `test_tidy_renamed_column_fails_naming_it`, `test_tidy_missing_value_stays_none`. Plus the ones named per task.
- A value is kept as the publisher's text (the loader stores text, #536); a missing or suppressed marker (`[x]`, `[z]`, blank) becomes `None`, never zero. Footnote markers such as `[note ad]` are never part of a value.
- *Note (11 Dec 2026): columns now load with the adapters' types (#536, BE-54). Tidy still returns text; the loader stores the declared types.*
- No address, postcode or cell value in an exception message; place only (`sheet Table_9, row 7, column band_d`).
- Fetch: HTTPS only, redirects must stay HTTPS, a size cap per source, `FetchError` on any failure. The Content API and the ONS page are read with the same helper and their own small caps.
- Sheets are chosen by exact name, never by position (council tax's Table 10 file has stale sheets).
- England first (rule 6): keep every row the publisher gives, with its code; the read path filters by code. Wales, Scotland and Northern Ireland rows are kept as published.
- No new package except `python-calamine` (approved, BE-51). `uv add` it in Task 2 and commit `uv.lock`; add its row to `docs/references/third-party.md`.

## Review focus

1. A footnote marker inside a value cell (`1,471.70[note x]`) must fail tidy for that cell, not be stored. Test in Task 5: `test_tidy_footnote_in_value_fails`.
2. A sheet whose header is not on the expected row (a notes row added above) must still be found by header text, or fail naming the missing column. Test in Task 2: `test_read_sheet_header_moved_down_is_found`.
3. The Content API returning two attachments that match, or none, must fail fetch, not pick one. Test in Task 2: `test_current_attachment_two_matches_fails`.
4. Private rents' page listing editions in an unexpected order must not fetch an older edition. Test in Task 7: `test_newest_edition_link_picks_latest_date`.
5. Memory: the connectivity file unpacks to about 1 GB of XML. Tidy must not hold the whole sheet set in memory. Task 3 measures and records peak memory.

---

### Task 1: The shared HTTPS download helper (#540)

**Files:** Create `src/vestagraph_pipeline/download.py`; Test `tests/test_pipeline_download.py`; Modify `sources/ea_flood_risk_postcode.py`, `sources/police_uk_crime.py` (call the helper; delete their own copies) and move their download tests to the new file.

**Interfaces:** Produces `download_https(url: str, dest: Path, *, max_bytes: int, timeout: float) -> None` (raises `FetchError` from `vestagraph_pipeline.run`), and `fetch_text(url: str, *, max_bytes: int, timeout: float) -> str` (UTF-8, for the Content API and the ONS page).

- [ ] Step 1: Move the existing download tests (non-https refused, redirect off https refused, over the cap refused, short body against Content-Length refused, each urllib error becomes `FetchError` with no address) to `test_pipeline_download.py` against `download_https`; add `test_fetch_text_over_cap_fails`. Run: fail (module missing).
- [ ] Step 2: Implement by moving the flood adapter's code. Behaviour unchanged.
- [ ] Step 3: Flood and crime call `download_https`. Run `uv run --locked pytest packages/vestagraph-pipeline -q`: all pass. Commit `refactor: one HTTPS download helper for source adapters (#540)`.

### Task 2: Spreadsheets and GOV.UK attachments

**Files:** Create `src/vestagraph_pipeline/spreadsheet.py`, `src/vestagraph_pipeline/govuk.py`, `tests/sheet_support.py` (writes a minimal xlsx and ods from rows with the standard library, for the tests only), `tests/test_pipeline_spreadsheet.py`, `tests/test_pipeline_govuk.py`; Modify `packages/vestagraph-pipeline/pyproject.toml` (`python-calamine>=0.10,<0.11`), `uv.lock`, `docs/references/third-party.md`.

**Interfaces:**
- `read_sheet(path: Path, sheet: str, columns: Sequence[str], *, header_search_rows: int = 10) -> SheetRows`: finds the first row within `header_search_rows` whose stripped cells contain every name in `columns`, and returns `SheetRows(header_row: int, rows: Iterator[tuple[str | None, ...]])` with cells in `columns` order. Cells come back as text exactly as calamine gives them (numbers as the shortest `repr` of the float, integers without `.0`); empty cells as `None`. Raises `TidyError` naming the sheet and the missing columns.
- `current_attachment(page_path: str, *, title_pattern: re.Pattern[str]) -> Attachment` with `Attachment(url: str, title: str, public_updated_at: str)`: reads `https://www.gov.uk/api/content/<page_path>` with `fetch_text`, picks the one attachment whose title matches; zero or several fail with `FetchError`. The URL must be on `assets.publishing.service.gov.uk` over HTTPS.

- [ ] Step 1: Tests: `test_read_sheet_xlsx_returns_named_columns`, `test_read_sheet_ods_returns_named_columns`, `test_read_sheet_header_moved_down_is_found`, `test_read_sheet_missing_column_fails_naming_it`, `test_read_sheet_missing_sheet_fails`, `test_read_sheet_empty_cell_is_none`; `test_current_attachment_one_match_returns_it`, `test_current_attachment_two_matches_fails`, `test_current_attachment_no_match_fails`, `test_current_attachment_other_host_fails` (the Content API answer is faked by patching `fetch_text`). Fail.
- [ ] Step 2: `uv add --package vestagraph-pipeline 'python-calamine>=0.10,<0.11'` (approved BE-51); implement. Check calamine's API in its official documentation for 0.10 first.
- [ ] Step 3: Pass; commit `feat: spreadsheet reader and GOV.UK attachment lookup for source adapters`.

### Task 3: DfT connectivity (`dft-connectivity`)

**Files:** `sources/dft_connectivity.py`, `tests/test_sources_dft_connectivity.py`.

**Facts (read 11 Dec 2026):** GOV.UK page `government/publications/transport-connectivity-metric`, one ODS attachment (`connectivity_metrics_2025.ods`, 68 MB; about 1 GB of XML unpacked). Sheet `LSOA`: title row, source row, header on row 3; key `LSOA21CD`; 36 score columns (0 to 100), no missing values seen. Header spellings differ between modes (public transport says "Business" where the others say "Employment"; the last column is just "Overall"). Metadata sheet: `version_date` 21/08/2025, `time period` "Q4 (October to December 2024)", `statistical designation` "Experimental Statistics", `license` "TBA" (the founder's working licence is OGL v3, 0061). The `LAD` sheet is keyed by 2022 council names, not codes, so it is not used.

**Interfaces:** columns `lsoa21_code` plus the 36 scores under snake-case names of the publisher's headers (for example `employment_walking`, `business_public_transport`, `overall`), and `time_period` and `version_date` from the Metadata sheet on every row. `publisher_date` = the Metadata `version_date` as an ISO date.

- [ ] Step 1: Measure: on the real file in the scratch folder (not committed), peak memory of `read_sheet(path, "LSOA", ...)` with calamine (`/usr/bin/time -v`). Record the figure in the module docstring. If peak memory is above 600 MB, tidy reads the `LSOA` sheet with a streaming `iterparse` of `content.xml` instead (standard library; clear each row after use), and the measurement is repeated. Record the ruling.
- [ ] Step 2: Tests (Task 6's three, plus `test_tidy_publisher_date_from_metadata`, `test_tidy_non_numeric_score_fails`). Fail. Step 3: implement (`current_attachment` with a title pattern for the ODS; cap 200 MB). Step 4: pass; commit.

### Task 4: IoD 2025 (`indices-of-deprivation-2025`)

**Files:** `sources/iod_2025.py`, `tests/test_sources_iod_2025.py`; Modify `packages/fixtures/reference/source-register.json` (this record only).

**Facts:** GOV.UK page `government/statistics/english-indices-of-deprivation-2025`, attachment "File 7" (CSV, 9.9 MB: every domain's score, rank and decile per LSOA, LSOA 2021 and council 2024 codes, 33,755 rows, England only). Reissued as v2 on 13 and 17 Nov 2025. No missing values seen.

**Licence evidence (0070's condition):** the statistical release page, https://www.gov.uk/government/statistics/english-indices-of-deprivation-2025/english-indices-of-deprivation-2025-statistical-release, read 11 Dec 2026: "© Crown copyright 2025 This publication is licensed under the terms of the Open Government Licence v3.0 except where otherwise stated." Record it in `licenceEvidence` (address, date, quote); set `status` to `cleared` with a `statusDecision` citing 0070 and this evidence; the founder is told in the batch summary. The validator must pass.

**Interfaces:** columns: LSOA code, LSOA name, council code (2024), council name, then each published score, rank and decile under snake-case names (`imd_score`, `imd_rank`, `imd_decile`, `income_score`, ...), and the population denominators. `publisher_date` = the attachment's `public_updated_at` date.

- [ ] Steps: tests (three, plus `test_tidy_rank_not_whole_number_fails`); fail; implement (CSV with `csv`, like flood); register edit; `make validate`; pass; commit.

### Task 5: MHCLG council tax (`mhclg-council-tax`)

**Files:** `sources/mhclg_council_tax.py`, tests.

**Facts:** GOV.UK page `government/statistics/council-tax-levels-set-by-local-authorities-in-england-2026-to-2027` (the year is in the path, so each year's release is a new page. Agent's call, since the founder asked for the pipeline to be "the more automated the better" (0061): fetch builds the path for the tax year that starts on the next 1 April and for the current one, asks the Content API for the newer first, and uses the first that exists; a 404 is not a failure for the newer path only. Test `test_fetch_newer_tax_year_page_preferred`.). Attachment "Tables 1-9" (ODS). Sheet `Table_9`: header row 3 `E Code, ONS Code, Authority, Region, Class, Area, Band A` to `Band H`, `Notes`; 296 councils; money shown as `1,471.70`; `[x]` and `[z]` markers defined in the Notes sheet.

**Interfaces:** columns `ecode`, `ons_code`, `authority`, `band_a` … `band_h`, `notes`. Each band value is kept as the publisher's number as text (`1471.7` or `1471.70`: whichever calamine returns, no rounding) and `[x]`/`[z]` become `None`. `publisher_date` = `public_updated_at`.

- [ ] Steps: tests (three, plus `test_tidy_footnote_in_value_fails`, `test_tidy_suppressed_marker_is_none`); fail; implement; pass; commit.

### Task 6: ONS affordability (`ons-affordability`)

**Files:** `sources/ons_affordability.py`, tests.

**Facts:** stable URL `https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/housing/datasets/ratioofhousepricetoworkplacebasedearningslowerquartileandmedian/current/aff1ratioofhousepricetoworkplacebasedearnings.xlsx` (514 KB). Sheet `5c`: header row 2 `Country/Region code`, `Country/Region name`, `Local authority code`, `Local authority name`, years `1997` to the latest, `5-Year Average`. `[x]` = no data. England and Wales councils. The bold grey "annualised weekly earnings" flag is formatting only and is lost (noted in the docstring and the pull request).

**Interfaces:** one row per council and year: `local_authority_code`, `local_authority_name`, `year`, `ratio` (the year columns found from the header, every four-digit header kept; the `5-Year Average` column is not kept: it is a calculated figure the read path does not show). `publisher_date` = `None` (the release date is on the page only; the file's internal modified date is not a publisher's date); freshness counts from the fetch.

- [ ] Steps: tests (three, plus `test_tidy_every_year_column_becomes_a_row`); fail; implement; pass; commit.

### Task 7: ONS private rents (`ons-private-rents`)

**Files:** `sources/ons_private_rents.py`, tests.

**Facts:** the dataset page `https://www.ons.gov.uk/economy/inflationandpriceindices/datasets/priceindexofprivaterentsukmonthlypricestatistics` lists every edition; each link has the release date in its path (`/18november2026/...xlsx`) and an irregular file name. Sheet `Table 1`: header row 3, 40 columns (`Time period`, `Area code`, `Area name`, `Region or country name`, then `Index`, `Monthly change`, `Annual change`, `Rental price` for all and eight breakdowns). `Time period` is an Excel date serial. `[x]` and `[z]` markers. Still "official statistics in development" on its cover (18 Nov 2026). 18.9 MB.

**Interfaces:** fetch reads the page with `fetch_text` (cap 2 MB), takes the `.xlsx` link with the latest date in its path (`newest_edition_link(html: str) -> str`), checks it is on `www.ons.gov.uk` over HTTPS, and downloads it (cap 100 MB). Tidy keeps every row; `time_period` becomes an ISO month (`2026-10`) from the serial (a calendar conversion, not a figure); `publisher_date` = the release date from the link's path, as an ISO date (the newest month in the data is about two months earlier; freshness counts from the fetch).

- [ ] Steps: tests (three, plus `test_newest_edition_link_picks_latest_date`, `test_tidy_excel_serial_becomes_month`, `test_tidy_z_area_code_is_none`); fail; implement; pass; commit.

### Task 8: Docs and status

- `tests/samples/README.md` (each synthetic workbook), `docs/references/third-party.md` (`python-calamine`), the register notes for connectivity (Metadata's "Annual (tentative)", next update "TBD") and private rents (still "in development" on 18 Nov 2026), `docs/planning/status.md`. Commit `docs: B2-8 sources in the register notes and status`.

## Merge

The pull request changes the licence register (IoD's status and evidence), so it is a founder merge (WW-34: the founder's one-line "merge #N" after Codex is clean and CI green). Run `make check-fast` before the push.

## As built (11 Dec 2026)

The tasks above are kept as planned. Where the build differs:

- **Publisher date (Tasks 3 to 7).** `publisher_date` comes only from the raw file, never from `public_updated_at` or the link path, because `tidy` also runs on stored raw files with no fetch. DfT: the `Metadata` `version_date`. IoD: `None`. Council tax: the `Cover` sheet's "Published by ... on <date>" line (`None` if missing). Affordability: `None`. Private rents: the `Cover sheet`'s "published at ... on <date>" line. Freshness counts from the fetch when it is `None`.
- **DfT columns (Task 3).** 35 score columns, not 36 (38 columns in all with the code and the two `Metadata` labels, `time_period` and `version_date`). Fetch takes the attachment with the highest year in its title when several "Connectivity metrics <year>" files are listed, and fails on none, a tie or a title without exactly one year (`govuk.attachments` returns every match; `current_attachment` still wants exactly one).
- **Council tax (Task 5).** A thousands comma is accepted only between groups of three digits; the tax-year page choice and its 404 rule are as planned.
- **Affordability (Task 6).** Two extra columns, `country_region_code` and `country_region_name`, are kept beside the council code and name.
- **Private rents (Task 7).** Only links under this dataset's own path are considered. `publisher_date` is from the cover sheet, not the link path.
- **Reader.** `read_sheet` fails, naming the sheet, if a wanted header appears twice in the header row. `FetchNotFound` (HTTP 404) and the public `cell_text` were added as the ledger records.
- **Deferred.** Three adapters still open calamine directly for their cover or code reads and keep their own month tables: a noticed issue.
