# The area check reads real data: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task, with test-driven-development, and the `test-first` skill for every numeric task (R3). Steps use checkbox (`- [ ]`) syntax for tracking. Do not start until the founder has approved the design (question 1); where the founder chose a different option in questions 2 to 5, change the tasks that question names first.

**Goal:** `POST /api/area-check` answers any English postcode from the pipeline's live editions in Neon, in today's response shape plus the additions #490 and #349 ask for, with every figure worked out by `vestagraph_area`, honest gaps, and the typed postcode reaching only Neon, never a log.

**Architecture:** a new read package, `packages/vestagraph-area-read`, holds the postcode lookup (moved from the pipeline), one query module per record topic over the `area.<source>_current` views, a record builder that writes records in today's `postcodeAreaItem` shape, and two stores behind one `AreaStore` interface (`SampleAreaStore` from the fixtures, `DatabaseAreaStore` from Neon). The API picks the store with `AREA_DATA_SOURCE`. About the data and `/healthz/data` read the licence register and the pipeline's state file, never Neon.

**Tech stack:** Python 3.14, psycopg 3 with `pool`, SQLAlchemy 2 Core (0062), PostGIS in tests (B2-1's fixture), FastAPI (the API), Next.js (the web app). No new package.

**Spec:** [`docs/superpowers/specs/2026-12-08-area-check-real-data-design.md`](../specs/2026-12-08-area-check-real-data-design.md). **Batches:** [0070](../../decisions/0070-mvp-scope-and-first-source-licences.md), [`2026-12-08-batch-2-pipeline.md`](2026-12-08-batch-2-pipeline.md) ("After batch 2").

## Rules that apply to every task
- Every shown figure comes from `vestagraph_area` (rule 2); SQL only selects inputs. Test expectations are worked by hand, with their working shown.
- No gap reads as zero, empty or clean (rule 7): the status table in the design is the rule.
- The postcode is a bound parameter only; it never appears in a log, an exception, `__cause__`, `__context__` or SQL text (0046, 0014). Every engine uses `hide_parameters=True`.
- No live service in the merge gate (0029). Database tests use the PostGIS fixture.
- Test names follow `test_<method>_<condition>_<result>`. Run `make check` before every push.
- Each pull request updates `docs/planning/status.md` when it changes what is done, open or next.

## Acceptance criteria to tests (the whole plan)
| Criterion | Task |
|---|---|
| The response keeps today's shape; additions as the design lists | R1, R7 |
| One answer per lookup outcome, including `retired` and `crown-dependency` | R5 |
| Distances, crime counts, search distances and the council rent caption come from `vestagraph_area` | R3, R6, R11 |
| Missing, late and failed sources follow the status table | R8 |
| The database path equals the sample path for the sample postcodes (parity) | R9 |
| The postcode is absent from logs, SQL text and exceptions | R5, R10 |
| About the data and `/healthz/data` never query Neon | R13 |
| Sample answers can never reach the public | R4, F4 |

## Backend tasks

### R1: The contract additions (batch 3; agent merge)
**Files:** Modify `packages/fixtures/schema/postcode-area.schema.json` (record `sourceId`, `sourceRecordId`), `generated-area-result.schema.json` (`searchDistances`, `councilRent`), `packages/vestagraph-area/src/vestagraph_area/area_check.py` (`postcode_result` fills the two new result fields from the sample data), `packages/vestagraph-api/src/vestagraph_api/area.py` (`Retired`, `NotCovered.nation` with `crown-dependency`, `Found.place`, `Found.sources`; 422 "not a postcode"); regenerate `packages/fixtures/generated/area-result.json`, `openapi.json`, `contract_schemas.json` and `frontend/src/lib/api/schema.d.ts` with `make generate`. Test `packages/vestagraph-api/tests/test_area_contract.py`, `packages/vestagraph-area/tests/test_area_check.py`.

**Interfaces:**
```python
class Retired(BaseModel):
    state: Literal["retired"]
    retiredOn: str          # "YYYY-MM"
class Place(BaseModel):
    name: str | None
    council: Council | None  # {code: "E0…", name}
class SourceUse(BaseModel):
    sourceId: str
    provenance: Literal["cached", "unavailable"]
    editionDate: str | None
    confirmedOn: str | None
    freshness: Literal["fresh", "late"] | None
```
New `Found` fields are optional in this task; R7 makes them required.

**Acceptance:** the sample path's answers for `NB1 4XY` and `NB7 1RR` carry `searchDistances` for each `no-record-in-source` place record and a `councilRent` caption equal to `council-result.json`'s for council `E06999001`; `openapi.json` lists the `retired` state; a text that is not a postcode returns 422 with no value echoed.

- [ ] **Step 1:** Write `test_postcode_result_no_record_gap_has_search_distance`, `test_postcode_result_council_rent_matches_council_result`, `test_area_check_not_a_postcode_422_value_absent`, `test_openapi_area_check_lists_retired_state`.
- [ ] **Step 2:** fail. **Step 3:** implement; `make generate`. **Step 4:** pass. **Step 5:** Commit `feat: area check contract additions (#490, #349)`.

### R2: The record wording file (batch 3; agent merge; founder copy review)
**Files:** Create `packages/fixtures/schema/area-record-wording.schema.json`, `packages/fixtures/reference/area-record-wording.json`; Modify the validator's file list and `packages/fixtures/reference/README.md`. Test `packages/vestagraph-fixture-validator/tests/test_fixtures_area_record_wording.py`.

**Interfaces:** one entry per record topic in `postcode-area.schema.json`'s enum: `coverage`, `doesNotEstablish`, `gapLabels` (keyed by status), `distanceMethod`, `walkingMethod` (where the topic has them), `level`.

**Acceptance:** every record topic has an entry; no entry contains "synthetic"; the wording equals today's sample wording without "(synthetic)" until the founder's copy review changes it.

- [ ] **Step 1:** Write `test_area_record_wording_every_topic_has_entry`, `test_area_record_wording_no_synthetic_text`, `test_area_record_wording_unknown_topic_rejected`.
- [ ] **Step 2–4:** fail, implement, pass. **Step 5:** Commit `feat: wording for real area records`. Add the file to the end-of-batch copy review list.

### R3: New calculations in `vestagraph_area` (batch 3; agent merge; test first)
**Files:** Create `packages/vestagraph-area/src/vestagraph_area/grid.py` (`GridPoint`, `straight_line_metres`), `crime.py` (`crime_counts`); Modify `area_check.py` (`search_distances`). Test `tests/test_grid.py`, `tests/test_crime.py`, `tests/test_search_distances.py`.

**Interfaces:** `straight_line_metres(a: GridPoint, b: GridPoint) -> int` (nearest metre, halves away from zero, whole-number arithmetic, no `float`); `crime_counts(crimes: Sequence[CrimePoint]) -> list[CategoryCount]` (published categories, fixed order, no zero entries); `search_distances(records, limits: Mapping[str, Fraction]) -> list[SearchDistance]`.

**Acceptance and tests (worked examples, working shown in each test's docstring):**
- `test_straight_line_metres_along_easting_exact` (0,0)→(120,0) = 120;
- `test_straight_line_metres_three_four_five` (0,0)→(3,4) = 5;
- `test_straight_line_metres_root_two_rounds_down` (0,0)→(1,1) = 1 (√2 = 1.414…);
- `test_straight_line_metres_root_five_rounds_down` (0,0)→(1,2) = 2 (√5 = 2.236…);
- `test_straight_line_metres_irrational_nearest_metre` (0,0)→(2,2): √8 = 2.828… → 3, and (0,0)→(1,3): √10 = 3.162… → 3 (with whole-metre points the square root is either whole or irrational, so it is never exactly n + 0.5; the rounding check compares the squared distance with (n + 0.5)² = n² + n + 0.25 in whole numbers, which the docstring shows);
- `test_crime_counts_category_with_none_left_out`, `test_crime_counts_order_fixed`, `test_crime_counts_empty_input_empty_list` (the caller then writes `no-record-in-source`, never a zero count);
- `test_within_rounds_to_limit_but_outside_false` ((0,0)→(1138,1138): 1138² × 2 = 2,590,088 > 1,609.344² = 2,589,988.110336, so outside 1 mile although it rounds to 1,609 m) and `test_within_just_inside_true` ((0,0)→(1137,1138): 2,587,813 < 2,589,988.110336); R6's crime test uses `within`, never the rounded metres (added by the design review);
- `test_search_distances_gap_uses_topic_limit_display_miles` (5,000 m → "3.1 miles" by `display_distance`: 5000 / 1609.344 = 3.106… → 3.1).
- [ ] Commit `feat: grid distance, crime counts, search distances (rule 2)`.

### R4: The read package and the sample store (batch 3; agent merge)
**Files:** Create `packages/vestagraph-area-read/` (`pyproject.toml`, `src/vestagraph_area_read/store.py`, `sample_store.py`); Modify `packages/vestagraph-api/src/vestagraph_api/area.py` (uses `AreaStore`), `main.py`, `settings.py` (`area_data_source: Literal["sample", "database"] = "sample"`, a validator), root `pyproject.toml` (workspace member; import-linter contracts: the read package never imports `vestagraph_api`, `vestagraph_generator` or `vestagraph_pipeline`), `uv.lock`. Test `packages/vestagraph-area-read/tests/test_sample_store.py`, `packages/vestagraph-api/tests/test_settings_area_source.py`.

**Interfaces:** `class AreaStore(Protocol): def check(self, typed: str) -> AreaAnswer`; `SampleAreaStore(fixtures_dir: Path)`.

**Acceptance:** every existing area-check test passes unchanged through `SampleAreaStore`; the API refuses to start with `APP_ENV=production`, `AREA_CHECK_OPEN=true` and `AREA_DATA_SOURCE=sample`.

- [ ] **Step 1:** Write `test_sample_store_matches_previous_answers` (the three sample postcodes and the Welsh test postcode), `test_settings_production_open_with_sample_refused`, `test_settings_production_closed_with_sample_allowed`.
- [ ] **Step 2–4.** **Step 5:** Commit `refactor: area answers behind an AreaStore`.

### R5: The postcode lookup in the read package (batch 3; agent merge)
**Files:** Move `packages/vestagraph-pipeline/src/vestagraph_pipeline/postcodes.py` (B2-6) to `packages/vestagraph-area-read/src/vestagraph_area_read/postcodes.py`; the pipeline imports it from there. Create `database_store.py` (lookup only; topics come in R6). Test `tests/test_postcodes.py` (moved) and `tests/test_database_store_lookup.py`.

**Acceptance:** one API-level answer per outcome; a database error gives 503 (the web app's "Couldn't load", AREA-19); the postcode appears in no log line, no SQL text and no exception.

- [ ] **Step 1:** Write `test_database_store_found_point_and_codes`, `test_database_store_wales_not_covered`, `test_database_store_scotland_not_covered`, `test_database_store_bt_northern_ireland_not_covered`, `test_database_store_jersey_crown_dependency_not_covered`, `test_database_store_retired_has_month`, `test_database_store_unknown_not_found`, `test_area_check_database_error_503_postcode_absent`, `test_database_store_sql_text_never_holds_postcode` (a connection wrapper records every statement's text).
- [ ] **Step 2–4.** **Step 5:** Commit `feat: postcode lookup for the area check (DA-06)`.

### R6: The record builder and the batch 2 topics (batch 3; agent merge)
**Files:** Create `src/vestagraph_area_read/builder.py`, `topics/flood_risk_postcode.py`, `topics/crime.py`, `topics/deprivation_rank.py`, `topics/transport_connectivity.py`, `topics/council_tax.py`, `topics/affordability.py`, `topics/council_rent.py`; tests under `tests/topics/`.

**Interfaces:** each topic module: `RECORD_TOPIC: str`, `SOURCE_ID: str`, `fetch(conn, place: PostcodePlace) -> list[Row]`; `build_records(place, topic_rows, register, editions, wording) -> list[dict]` (records in the `postcodeAreaItem` shape, ids `POSTCODE-AREA-TOPIC-N` in a fixed order); every count or distance through R3's functions.

**Acceptance:** each topic: rows found → `recorded` with the edition's publisher date; none → `no-record-in-source`; each record validates against `RECORD_SCHEMA`.

- [ ] **Step 1:** Per topic: `test_<topic>_rows_found_recorded`, `test_<topic>_no_rows_no_record_in_source`, `test_<topic>_record_validates_against_schema`; crime also `test_crime_points_outside_mile_not_counted` (a point at 1,609 m and one at 1,610 m from the postcode's point, worked by hand) and `test_crime_month_is_publisher_month`; plus `test_build_records_ids_stable_across_runs`.
- [ ] **Step 2–4.** **Step 5:** Commit `feat: real records for the batch 2 topics`.

### R7: Found answers from the database (batch 3; agent merge)
**Files:** Modify `database_store.py` (one read-only `REPEATABLE READ` transaction; every registry topic; topics without a module yet are `source-failed`), `area.py` (new `Found` fields required); `packages/vestagraph-api/src/vestagraph_api/main.py` (pool: `min_size=0`, `max_size=3`; statement timeout 2 s; request budget 5 s; wait up to 1 s for a connection, then 503). Test `tests/test_database_store_found.py`, `packages/vestagraph-api/tests/test_area_database.py`.

**Acceptance:** the answer validates against `openapi.json`; `found.place.council` comes from the postcode's council code; `found.sources` lists every source used with its provenance; a fourth check at once waits, then gets 503.

- [ ] **Step 1:** Write `test_found_answer_validates_against_openapi`, `test_found_place_council_from_postcode_code`, `test_found_sources_list_provenance`, `test_area_check_pool_exhausted_503`, `test_found_switch_mid_request_one_edition_only` (a switch committed during the request does not mix editions).
- [ ] **Step 2–4.** **Step 5:** Commit `feat: the area check reads the live editions`.

### R8: Missing, late and failed sources (batch 3; agent merge)
**Files:** Create `src/vestagraph_area_read/state.py` (reads the state file named by `DATA_STATE_FILE`); Modify `database_store.py`, `builder.py`; the pipeline's `write_state_file` gains edition number, publisher date and last confirmed (a small pipeline change, same pull request). Test `tests/test_source_states.py`.

**Acceptance:** the design's status table, one test per row.

- [ ] **Step 1:** Write `test_late_source_records_stale_value_kept`, `test_failing_source_within_age_recorded`, `test_missing_view_source_failed_no_value`, `test_not_cleared_source_source_failed`, `test_topic_timeout_source_failed_others_shown`, `test_outside_source_coverage_not_covered`, `test_keyed_source_missing_row_counted_anonymously` (the counter holds no postcode or area code), `test_source_failed_never_zero_or_none` (the record carries no value).
- [ ] **Step 2–4.** **Step 5:** Commit `feat: late, failed and missing sources in the area check (rule 7)`.

### R9: Parity with the sample path (batch 3; agent merge)
**Files:** Create `packages/vestagraph-area-read/tests/test_parity.py` and `tests/seed_from_sample.py` (writes synthetic editions through the pipeline's own load and switch functions, with grid points placed so each sample distance is exact).

**Acceptance:** for `NB1 4XY`, `NB7 1RR` and `NB9 9ZZ`, the database path's answer equals the sample path's, field by field, apart from `source` and the new fields.

- [ ] Write `test_parity_sample_postcodes_same_answer`; make it pass; commit `test: database and sample paths give the same answer`.

### R10: Neon, first load and timing (batch 3; founder tasks, then agent)
- [ ] **Founder:** create the Neon project (London, Launch plan, 0070); set the scale-to-zero choice from question 2.
- [ ] **Founder:** the one-off first load from the PC (0070) for ONSPD and the batch 2 sources; remove the connection string afterwards.
- [ ] **Agent:** confirm on Neon's pages whether an idle open connection stops scale-to-zero, and whether "Monitor query performance" keeps parameter values; record both with the date read in the design; stop and ask if parameter values are kept.
- [ ] **Agent:** `tools/area_check_timing.py` (run by hand, never in CI): 200 checks warm and after a sleep through the read package; write medians and the 95th percentile to `docs/reviews/<date>-area-check-timing.md`. If a warm check's 95th percentile is over 1 second, stop and bring options to the founder.

### R11: Privacy record and notice for Neon (batch 3, before the live server uses the database; **founder merge**)
**Files:** Create `docs/decisions/00NN-neon-receives-the-typed-postcode.md` (amends 0069's Assessment 2: what Neon receives, logs and keeps, its location, its transfer basis quoted from Neon's agreement with the date read; question 4's answer); Modify the Privacy notice's area check section and its Gherkin scenarios (PRIV), the register, the status file.

**Acceptance:** the notice names Neon for the area check; every statement is quoted from the record; the launch guard passes; merged before `AREA_DATA_SOURCE=database` is set on the live server (the founder's "merge #N" line, WW-34).

### R12: The place topics (batch 4; agent merge; one pull request per two or three topics)
**Files:** `topics/transport_stop.py`, `school.py`, `school_inspection.py`, `school_demand.py`, `amenity.py`, `planning.py`, `sold_price.py`, `broadband_coverage.py`, `air_quality.py`, `radon.py`, `green_space.py`, each with tests as in R6; place topics select within their search limit by a box on easting and northing, then `straight_line_metres`, nearest 10 per category (FE-19). Sold prices show street and property type only (DA-13). Each source's `sourceRecordId` filled (#349).

**Acceptance:** as R6 per topic, plus `test_<topic>_distance_from_vestagraph_area` (the SQL returns no distance column used for display) and, for sold prices, `test_sold_price_no_house_number`.

### R13: About the data and `/healthz/data` from the register (batch 4; agent merge)
**Files:** Create `packages/vestagraph-api/src/vestagraph_api/about_data.py` (`GET /api/about-the-data`), Modify `health.py` (`GET /healthz/data`), `settings.py` (`DATA_STATE_FILE`), `openapi.json`. Test `tests/test_about_data.py`, `tests/test_healthz_data.py`.

**Acceptance:** About the data lists only `cleared` sources, each with link, licence, attribution and dates; `/healthz/data` lists only ids and states; neither opens a database connection (a test with no database configured); a missing state file gives 503 on `/healthz/data`.

- [ ] Write `test_about_data_only_cleared_sources`, `test_about_data_no_database_connection`, `test_healthz_data_ids_and_states_only`, `test_healthz_data_missing_file_503`; commit `feat: About the data and /healthz/data from the register (DA-05)`.

### R14: Report a problem with real data (batch 4; agent merge)
**Files:** Modify `packages/vestagraph-api/src/vestagraph_api/report_store.py` (`build_index` from the register, counted topics and the live ONSPD council list in the state file), `report_problem.py` (`recordId` is a `sourceRecordId`); REPORT-21's fixture points at a real-shaped identifier. Tests in `tests/test_report_store.py`.

**Acceptance:** a report for a `cleared` source, a topic it serves and a council in the live list is accepted; any other is refused with the existing single answer; no postcode is ever part of a key.

### R15: Walking times and bus departures in the records (batch 5; agent merge; test first)
**Files:** `vestagraph_area`: `walking_minutes(seconds) -> int` (rounding rule decided and worked by hand then); `topics/bus_departures.py`; the place topics add `walkingMinutes` and `walkingMethod`. `no_route` and `not_computed` never become minutes (0061).

### R16: Samples off the public path (last batch; agent merge)
**Files:** `settings.py` (the production guard also refuses `AREA_DATA_SOURCE=sample` when closed, once the founder sets the live server to `database`); the status file.

**Acceptance:** the live server cannot start with the sample store; the launch-blocker review records it.

## Frontend tasks

### F1: Read the new answer states and fields (batch 3; agent merge)
**Files:** `frontend/src/lib/area/check.ts` (`retired`; `notCovered` with `crown-dependency`), `types.ts`, the result header (place and council, question 3), the gap rows (search distance from `result.searchDistances`, TOPIC-09), the housing affordability rent line (`result.councilRent`, TOPIC-33, TOPIC-34); Gherkin: new AREA scenarios for retired and crown dependency, TOPIC-09/33/34 switched on. Tests: Vitest for each state; Playwright through API mocks.

**Acceptance:** a retired postcode shows that it was retired and when (wording in the copy review), never "We couldn't find that postcode"; a crown dependency postcode shows the "Not yet covered" card; the search distance and rent line are quoted from the answer, never computed in the page.

### F2: About the data and source stamps from the register (batch 4; agent merge)
**Files:** `frontend/src/lib/about-data.ts` (reads `GET /api/about-the-data` on the server, revalidates hourly; `SourceRegister` filled), the page, `frontend/src/lib/area/sources.ts` (stamps use `found.sources` and the register name and link, FE-33; FE-107's sample rule ends for real records). ABOUT scenarios updated.

**Acceptance:** every row's link, licence and attribution come from the register; a source whose API row is missing says "Not recorded" rather than inventing one; the page builds when the API is down (shows a plain "Couldn't load the source list", never an empty list).

### F3: Late and unavailable sources on the page (batch 4; agent merge)
**Acceptance:** a `stale` record shows its fact exactly as a `recorded` one does, with no status word or date on the result (FE-33; the "Stale source (FE-33)" board), and About the data shows the date of the data we hold; a `source-failed` record shows "Not known right now" with "We don't hold a current copy of this source" (AREA-07). Tests: Vitest and one Playwright scenario each.

### F4: Sample data off the public pages (last batch; agent merge; founder copy review)
**Files:** `frontend/src/lib/area/check.ts` (sample answers removed), `samples.ts`, `sample-answers.ts`, the landing's "Try a sample" and example (question 5), Playwright tests moved to API mocks; a test that the client bundle contains no sample postcode.

**Acceptance:** no public page shows synthetic data (0070); the end-to-end tests still pass using mocks.

## Order and parallel work
Batch 3: R1 and R2 and R3 in parallel (different files); then R4; then R5; then R6 and R8; then R7, R9; R10 (founder) can start any time; R11 before the live server switches; F1 after R1. Batch 4: R12 (several pull requests), R13, R14, F2, F3 in parallel where files do not overlap. Batch 5: R15. Last batch: R16, F4, then go-live (SE-12).

## Merges
Agent merges, by AGENTS.md "When merging", for every task except **R11** (privacy rule text and the Privacy notice: founder merge) and the founder's own steps in **R10**. Any change to `.github/workflows/` or `deploy/` that a task needs (for example `DATA_STATE_FILE`'s mount on the server) is a founder merge, or an infrastructure service request.
