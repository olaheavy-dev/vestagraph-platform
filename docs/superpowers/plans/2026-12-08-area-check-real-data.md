# The area check reads real data: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task, with test-driven-development, and the `test-first` skill for every numeric task (R3, R15). Steps use checkbox (`- [ ]`) syntax for tracking. Do not start until the founder has approved the design (question 1). Questions 2 to 5 and the "too new" wording are answered (design, "Founder answers"); the tasks follow those answers.

**Goal:** `POST /api/area-check` answers any English postcode from the pipeline's live editions in Neon, in today's response shape plus the additions #490, #349 and the design review ask for, with every figure worked out by `vestagraph_area`, honest gaps, and the typed postcode reaching only Neon, never a log.

**Architecture:** a new read package, `packages/vestagraph-area-read`, holds the postcode lookup (moved from the pipeline), one query module per record topic over the `area.<source>_current` views (each in its own savepoint, each checking the live edition), a record builder that writes records in today's `postcodeAreaItem` shape, and two stores behind one `AreaStore` interface (`SampleAreaStore` from the fixtures, `DatabaseAreaStore` from Neon). The API picks the store with `AREA_DATA_SOURCE`, reads Neon through one SQLAlchemy engine with a read-only role, and serves the area check from a plain `def` route. About the data and `/healthz/data` read the licence register and the pipeline's state file, never Neon.

**Tech stack:** Python 3.14, psycopg 3, SQLAlchemy 2 Core and its queue pool (0062), PostGIS in tests (B2-1's fixture), FastAPI (the API), Next.js (the web app), the design canvas (boards first, FE-92). No new package.

**Spec:** [`docs/superpowers/specs/2026-12-08-area-check-real-data-design.md`](../specs/2026-12-08-area-check-real-data-design.md). **Batches:** [0070](../../decisions/0070-mvp-scope-and-first-source-licences.md), [`2026-12-08-batch-2-pipeline.md`](2026-12-08-batch-2-pipeline.md) ("After batch 2").

## Rules that apply to every task
- Every shown figure comes from `vestagraph_area` (rule 2); SQL only selects inputs. Every search limit is decided with `within()`. Test expectations are worked by hand, with their working shown.
- No gap reads as zero, empty or clean (rule 7): the status table and the join and coverage rule in the design are the rules. Only covered, known-code, nothing-found is `no-record-in-source`.
- The postcode is a bound text parameter only; it never appears in a log, an exception, `__cause__`, `__context__` or SQL text (0046, 0014). The engine uses `hide_parameters=True`.
- No live service in the merge gate (0029). Database tests use the PostGIS fixture.
- UI follows the boards (FE-92): no UI task starts before its board is drawn and the founder has reviewed it (B1).
- Every new UI state: focus moves to its heading when it appears; axe passes at 390 and 1440 px.
- Test names follow `test_<method>_<condition>_<result>`. Run `make check` before every push.
- Each pull request updates `docs/planning/status.md` when it changes what is done, open or next.

## Acceptance criteria to tests (the whole plan)
| Criterion | Task |
|---|---|
| The response keeps today's shape; additions as the design lists | R1, R7 |
| One answer per lookup outcome, including `retired`, `noLocation`, `crown-dependency` and the lookup 503 | R5 |
| Distances, crime counts, search distances, the border check and the council rent caption come from `vestagraph_area` | R3, R6 |
| A topic says "no record" only when covered, code known and nothing found | R6, R12 |
| One failed topic or an edition switch never breaks the others or reads as a gap | R7 |
| Missing, late and failed sources follow the status table | R8 |
| The database path equals the sample path for the sample postcodes (parity) | R9 |
| The postcode is absent from logs, SQL text and exceptions | R5, R7 |
| About the data and `/healthz/data` never query Neon | R13 |
| A reported record id exists in the source's live edition | R14 |
| Sample answers can never reach the public | R4, R16, F4 |
| New cards and the landing illustration follow founder-reviewed boards | B1, F1, F4 |

## Board tasks (first; founder-reviewed)

### B1: Boards for the new cards, the header and the landing (batch 3, before F1; founder reviews the boards)
**Where:** the design canvas (FE-92: "the canvas is the blueprint"); the boards' words follow the specifications, and any difference goes to the founder. If the canvas cannot be reached, stop and say so.

**Boards:**
1. **Retired postcode card:** says the postcode was retired and when; one action (check another postcode).
2. **Crown dependency card:** the "Not yet covered" card for the Channel Islands and Isle of Man (AREA-08's pattern).
3. **No-location card** (`noLocation`): we know this postcode but the list we use gives it no location (mainly PO Boxes); one action.
4. **"Too new" postcode card:** AREA-05's card changed to the founder's answer ("We don't know this postcode yet. New postcodes can take a few months to reach the list we use"; exact words in the copy review).
5. **The real place header:** the postcode, the council's name and "About <council>" (AREA-48), replacing the sample's town name.
6. **The landing's figure-free illustration**, replacing "Try a sample" and the example result (founder, question 5).

**Specifications in the same pull request:** AREA-05 rewritten to the new wording (a changed meaning gets a new scenario id and the old one `@withdrawn`, `docs/specs/README.md` rule 2); new scenarios for the retired, crown dependency and no-location cards and the place header; the landing scenarios that name "Try a sample" withdrawn or replaced.

**As drawn (11 Dec 2026):** the boards are canvas version 462 (version id 1797019275-d428; the showcase board LandingShowcase and its dark twin followed as version 464, version id 1797022601-e4ed, 11 Dec 2026), section "Pilot 11 · Batch 3: real data states" on page `pilot`, approved by the founder ("Approve the boards (Recommended)"). Scenarios: retired AREA-54, Crown dependency AREA-55, no location AREA-56, too new AREA-57 (AREA-05 replaced; F1 withdraws it), place header AREA-58 (AREA-48 kept for the sample's desktop link; the fixture's council name is "Northbridge (synthetic)", so the link reads that, not AREA-48's "(sample)"), landing LAND-29 (LAND-04 and LAND-06 replaced; F4 withdraws them). The words are proposed for the copy review ("in" or "on" the Isle of Man is a point for it). The sample Schools card (LAND-09) is replaced figure-free with F4 (FE-108); LAND-07 and LAND-11 describe the old hero card and F4 revisits them. The old scenarios stay active and in `frontend/e2e/in-scope.ts` until F1 (AREA-05) and F4 (LAND-04, LAND-06) change the screens; F1 adds AREA-54 to AREA-58, F4 adds LAND-29.

**Acceptance:** the founder has reviewed all six boards and the scenario wording; the canvas version is recorded in the status file. **Merge:** agent (documentation), after the founder's review; the words go to the copy review.

## Backend tasks

### R1: The contract additions (batch 3; agent merge)
**Files:** Modify `packages/fixtures/schema/postcode-area.schema.json` (record `sourceId`, `sourceRecordId`), `generated-area-result.schema.json` (`searchDistances`, `councilRent`, `crossesBorder`), `packages/vestagraph-area/src/vestagraph_area/area_check.py` (`postcode_result` fills the new result fields from the sample data; `crossesBorder` false), `packages/vestagraph-api/src/vestagraph_api/area.py` (`Retired`, `NoLocation`, `NotCovered.nation` with `crown-dependency`, `Found.place`, `Found.sources`; 422 "not a postcode" by FE-90's rule), `problems.py` (the `postcode-lookup-unavailable` type); regenerate `area-result.json`, `openapi.json`, `contract_schemas.json` and `frontend/src/lib/api/schema.d.ts` with `make generate`. Test `packages/vestagraph-api/tests/test_area_contract.py`, `packages/vestagraph-area/tests/test_area_check.py`.

**Interfaces:**
```python
class Retired(BaseModel):
    state: Literal["retired"]
    retiredOn: str          # "YYYY-MM", from DOTERM
class NoLocation(BaseModel):
    state: Literal["noLocation"]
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
New `Found` fields are optional in this task and filled on the sample path as the design says (`place` from `placeName` and the council-rent record; `sources` with `confirmedOn` and `freshness` null); R7 makes them required.

**Acceptance:** the sample answers for `NB1 4XY` and `NB7 1RR` carry `searchDistances` for each `no-record-in-source` place record, a `councilRent` caption equal to `council-result.json`'s for council `E06999001`, `crossesBorder: false`, and `place` and `sources` as the design defines; `openapi.json` lists `retired` and `noLocation`; a text FE-90 rejects returns 422 with no value echoed, and a text FE-90 accepts is never 422.

- [ ] **Step 1:** Write `test_postcode_result_no_record_gap_has_search_distance`, `test_postcode_result_council_rent_matches_council_result`, `test_postcode_result_sample_crosses_border_false`, `test_sample_found_place_from_place_name_and_council`, `test_sample_found_sources_confirmed_and_freshness_null`, `test_area_check_not_a_postcode_422_value_absent`, `test_area_check_fe90_valid_never_422` (GIR 0AA and the sample postcodes' forms), `test_openapi_area_check_lists_retired_and_no_location`.
- [ ] **Step 2:** fail. **Step 3:** implement; `make generate`. **Step 4:** pass. **Step 5:** Commit `feat: area check contract additions (#490, #349)`.

### R2: The record wording file (batch 3; agent merge; founder copy review)
**Files:** Create `packages/fixtures/schema/area-record-wording.schema.json`, `packages/fixtures/reference/area-record-wording.json`; Modify the validator's file list and `packages/fixtures/reference/README.md`. Test `packages/vestagraph-fixture-validator/tests/test_fixtures_area_record_wording.py`.

**Interfaces:** one entry per record topic in `postcode-area.schema.json`'s enum: `coverage`, `doesNotEstablish`, `gapLabels` (keyed by status), `distanceMethod`, `walkingMethod` (where the topic has them), `level`. Crime's `doesNotEstablish` also says locations are approximate (police.uk About; copy review).

**Acceptance:** every record topic has an entry; no entry contains "synthetic"; the wording equals today's sample wording without "(synthetic)" until the founder's copy review changes it.

- [ ] **Step 1:** Write `test_area_record_wording_every_topic_has_entry`, `test_area_record_wording_no_synthetic_text`, `test_area_record_wording_unknown_topic_rejected`.
- [ ] **Step 2–4:** fail, implement, pass. **Step 5:** Commit `feat: wording for real area records`. Add the file to the end-of-batch copy review list.

### R3: New calculations in `vestagraph_area` (batch 3; agent merge; test first)
**Files:** Create `packages/vestagraph-area/src/vestagraph_area/grid.py` (`GridPoint`, `straight_line_metres`, `within`), `crime.py` (`crime_counts`), `border.py` (`crosses_border`); Modify `area_check.py` (`search_distances`). Test `tests/test_grid.py`, `tests/test_crime.py`, `tests/test_border.py`, `tests/test_search_distances.py`.

**Interfaces:** `straight_line_metres(a, b) -> int` (nearest metre, halves away from zero, whole-number arithmetic, no `float`); `within(a, b, limit_metres: Fraction) -> bool` (squared distance against the squared limit, exactly); `crime_counts(crimes: Sequence[CrimePoint]) -> list[CategoryCount]` (published categories, fixed order, no zero entries; a crime with zeroed co-ordinates is refused by the caller, never counted); `crosses_border(point, other_nation_points, limit) -> bool`; `search_distances(records, limits: Mapping[str, Fraction]) -> list[SearchDistance]`.

**Acceptance and tests (worked examples, working shown in each test's docstring):**
- `test_straight_line_metres_along_easting_exact` (0,0)→(120,0) = 120;
- `test_straight_line_metres_three_four_five` (0,0)→(3,4) = 5;
- `test_straight_line_metres_root_two_rounds_down` (0,0)→(1,1) = 1 (√2 = 1.414…);
- `test_straight_line_metres_root_five_rounds_down` (0,0)→(1,2) = 2 (√5 = 2.236…);
- `test_straight_line_metres_irrational_nearest_metre` (0,0)→(2,2): √8 = 2.828… → 3, and (0,0)→(1,3): √10 = 3.162… → 3 (with whole-metre points the square root is either whole or irrational, so it is never exactly n + 0.5; the rounding check compares the squared distance with (n + 0.5)² = n² + n + 0.25 in whole numbers, which the docstring shows);
- `test_within_rounds_to_limit_but_outside_false` ((0,0)→(1138,1138): 1138² × 2 = 2,590,088 > 1,609.344² = 2,589,988.110336, so outside 1 mile although it rounds to 1,609 m) and `test_within_just_inside_true` ((0,0)→(1137,1138): 2,587,813 < 2,589,988.110336);
- `test_within_exactly_on_limit_true` ((0,0)→(300,400) with limit 500: 250,000 = 250,000, inside);
- `test_crime_counts_category_with_none_left_out`, `test_crime_counts_order_fixed`, `test_crime_counts_empty_input_empty_list` (the caller then writes `no-record-in-source`, never a zero count);
- `test_crosses_border_welsh_point_inside_limit_true` ((0,0)→(3000,4000) with limit 5000: 25,000,000 = 25,000,000, inside), `test_crosses_border_welsh_point_just_outside_false` ((0,0)→(3000,4001): 25,008,001 > 25,000,000), `test_crosses_border_no_points_false`;
- `test_search_distances_gap_uses_topic_limit_display_miles` (5,000 m → "3.1 miles" by `display_distance`: 5000 / 1609.344 = 3.106… → 3.1).
- *Added 11 Dec 2026 (DA-42, #552):* `unlocated_share(located: int, unlocated: int) -> Fraction | None` in `crime.py` (None when the force supplied no crimes, never zero) and `shows_unlocated_note(share: Fraction | None) -> bool` (true at 1% or more, compared exactly as a `Fraction`, no `float`); tests worked by hand: `test_unlocated_share_none_supplied_is_none` (0, 0), `test_shows_unlocated_note_exactly_one_percent_true` (99 located, 1 unlocated: 1/100), `test_shows_unlocated_note_just_under_false` (100 located, 1 unlocated: 1/101 < 1/100), `test_shows_unlocated_note_avon_scale_true` (for example 8,000 located, 2,000 unlocated: 2,000/10,000 = 1/5).
- [ ] Commit `feat: grid distance, limits, crime counts, border check, search distances (rule 2)`.

### R4: The read package, the sample store and the fail-closed guard (batch 3; agent merge)
**Files:** Create `packages/vestagraph-area-read/` (`pyproject.toml`, `src/vestagraph_area_read/store.py`, `sample_store.py`); Modify `packages/vestagraph-api/src/vestagraph_api/area.py` (uses `AreaStore`), `main.py`, `settings.py` (`area_data_source: Literal["sample", "database"] = "sample"`, a validator), root `pyproject.toml` (workspace member; import-linter contracts: the read package never imports `vestagraph_api`, `vestagraph_generator` or `vestagraph_pipeline`), `uv.lock`. Test `packages/vestagraph-area-read/tests/test_sample_store.py`, `packages/vestagraph-api/tests/test_settings_area_source.py`.

**Interfaces:** `class AreaStore(Protocol): def check(self, typed: str) -> AreaAnswer`; `SampleAreaStore(fixtures_dir: Path)`.

**Acceptance:** every existing area-check test passes unchanged through `SampleAreaStore`; the API refuses to start with `AREA_CHECK_OPEN=true` and `AREA_DATA_SOURCE=sample` unless `APP_ENV` is explicitly `local` or `test`.

- [ ] **Step 1:** Write `test_sample_store_matches_previous_answers` (the three sample postcodes and the Welsh test postcode), `test_settings_production_open_with_sample_refused`, `test_settings_app_env_unset_open_with_sample_refused`, `test_settings_local_open_with_sample_allowed`, `test_settings_production_closed_with_sample_allowed`.
- [ ] **Step 2–4.** **Step 5:** Commit `refactor: area answers behind an AreaStore`.

### R5: The postcode lookup in the read package (batch 3; agent merge)
**Files:** Move `packages/vestagraph-pipeline/src/vestagraph_pipeline/postcodes.py` (B2-6) to `packages/vestagraph-area-read/src/vestagraph_area_read/postcodes.py`; the pipeline imports it from there. Create `database_store.py` (lookup and border inputs; topics come in R6). Test `tests/test_postcodes.py` (moved) and `tests/test_database_store_lookup.py`.

**Rules (design, "Postcode lookup"):** retired only when `DOTERM` is set and not older than `DOINTR`; crown dependencies by `CTRY` `L93000001` and `M83000003`; `OSGRDIND` 6 or 9 → `noLocation`; the postcode bound as text against `PCDS` with no cast; a database error → 503 `postcode-lookup-unavailable`.

**Acceptance:** one API-level answer per outcome; the postcode appears in no log line, no SQL text and no exception.

- [ ] **Step 1:** Write `test_database_store_found_point_and_codes`, `test_database_store_wales_not_covered`, `test_database_store_scotland_not_covered`, `test_database_store_bt_northern_ireland_not_covered`, `test_database_store_jersey_crown_dependency_not_covered`, `test_database_store_isle_of_man_crown_dependency_not_covered`, `test_database_store_retired_has_month`, `test_database_store_reintroduced_after_termination_found`, `test_database_store_no_grid_reference_no_location`, `test_database_store_sector_mean_no_location`, `test_database_store_unknown_not_found`, `test_area_check_database_error_503_lookup_unavailable_postcode_absent`, `test_database_store_sql_text_never_holds_postcode` (a connection wrapper records every statement's text), `test_database_store_postcode_bound_as_text_no_cast` (the recorded SQL compares the column with the parameter directly).
- [ ] **Step 2–4.** **Step 5:** Commit `feat: postcode lookup for the area check (DA-06)`.

### R6: The record builder and the batch 2 topics (batch 3; agent merge)
**Files:** Create `src/vestagraph_area_read/builder.py`, `topics/flood_risk_postcode.py`, `topics/crime.py`, `topics/deprivation_rank.py`, `topics/transport_connectivity.py`, `topics/council_tax.py`, `topics/affordability.py`, `topics/council_rent.py`; `packages/fixtures/reference/police-force-areas.json` with its schema; tests under `tests/topics/`.

**Interfaces:** each topic module declares `RECORD_TOPIC`, `SOURCE_ID`, `JOIN` (the ONSPD field), `coverage(conn, place) -> Literal["covered", "not-covered", "unknown-code"]`, and `fetch(conn, place) -> list[Row]`; `build_records(place, topic_rows, register, editions, wording) -> list[dict]` (records in the `postcodeAreaItem` shape, ids `POSTCODE-AREA-TOPIC-N` in a fixed order); every count, distance and limit through R3's functions.

**Each topic's join and coverage (the design's table; the ticket confirms each from the publisher's file and records the date read):**
- flood risk by postcode: `PCDS`; England; whether the file lists postcodes with none at risk;
- deprivation, connectivity: `LSOA21`, `LSOA11` or `LSOA01`, whichever census year the publisher's file uses;
- council tax, affordability, council rent: `OSLAUA` (as at the preceding May); a code the edition does not hold is `unknown-code`;
- crime: the postcode's point; the forces the search touches (distinct `PFA` of live ONSPD postcodes `within()` 1 mile), mapped by `police-force-areas.json`; any touched force missing from the month → `source-failed`. **Open check, stop and ask if unresolved:** how the monthly archive shows which forces supplied crime data (police.uk About and changelog, read 8 Dec 2026, describe missing forces in prose only), and the ONS PFA code to police.uk force id mapping, each row sourced. **Also (decided 11 Dec 2026, DA-41, [design](../specs/2026-12-08-area-check-real-data-design.md) "Crime: forces missing a month"):** a force that police.uk's changelog names for the latest month (late, partial or refreshed data) also makes the topic `source-failed` ("Not known right now") for postcodes in that force for that month.

**Acceptance:** per topic, the design's rule: covered, code known, rows → `recorded` with the edition's publisher date; covered, code known, none → `no-record-in-source`; unknown code → `source-failed` plus one count on the anonymous counter; outside coverage → `not-covered`; each record validates against `RECORD_SCHEMA`. Crime also: a force named in police.uk's changelog for the latest month reads "Not known right now" (DA-41), proved by `test_crime_force_named_in_changelog_reads_not_known`.

- [ ] **Step 1:** Per topic: `test_<topic>_rows_found_recorded`, `test_<topic>_covered_no_rows_no_record_in_source`, `test_<topic>_unknown_code_source_failed_counted`, `test_<topic>_outside_coverage_not_covered`, `test_<topic>_record_validates_against_schema`; crime also `test_crime_points_outside_mile_not_counted` (uses `within`: a crime at (1138, 1138) from the point is outside, one at (1137, 1138) inside, worked in R3), `test_crime_touched_force_missing_month_source_failed`, `test_crime_force_named_in_changelog_reads_not_known` (a force present in the archive but named in the changelog for the latest month gives `source-failed`; a force not named gives `recorded`; an unread changelog list gives `source-failed`), `test_crime_zeroed_coordinates_not_counted`, `test_crime_month_is_publisher_month`; council topics `test_council_tax_code_from_other_year_source_failed`; plus `test_build_records_ids_stable_across_runs`.
- *Added 11 Dec 2026 (DA-42, #552):* for each force the crime search touches, the record carries that force's unlocated share for the month (counted from the live edition's rows with no location) and, when `shows_unlocated_note` is true, a note that this force publishes some crimes without a location, so the count may be lower than the real figure (words from R2's wording file, copy review). Tests: `test_crime_force_with_unlocated_share_at_threshold_shows_note`, `test_crime_force_without_unlocated_crimes_no_note`, `test_crime_note_never_changes_the_count`.
- [ ] **Step 2–4.** **Step 5:** Commit `feat: real records for the batch 2 topics`.

### R6b: police.uk changelog adapter (DA-43; batch 3, after R6; agent merge unless it adds a register record, then founder)
**Why:** DA-41 makes crime "Not known right now" for a force police.uk's changelog names for the latest month; R6 built the rule against an input, `ChangelogForces(month, forces)`, which nothing feeds yet, so crime reads "Not known right now" everywhere. DA-43 (founder, 11 Dec 2026, "Pipeline reads the changelog (Recommended)"): a small pipeline adapter reads police.uk's changelog page each month alongside the crime archive and records the forces it names for the latest month.

**Files:** Create `packages/vestagraph-pipeline/src/vestagraph_pipeline/sources/police_uk_changelog.py` (fetch `https://data.police.uk/changelog/` over HTTPS with the same size and time limits as the other adapters; tidy into rows `(month, force)`: one row per force named under the newest month heading, `force` the police.uk id from `/api/forces`, matched by the force's published name); a store for the list with the crime edition (either a column on the crime edition or its own small edition, chosen in the ticket); `vestagraph_area_read` reads it into `ChangelogForces` for the request (R7). Test `packages/vestagraph-pipeline/tests/test_sources_police_uk_changelog.py` with saved synthetic pages (no live fetch in the merge gate, 0029) and a contract test against the live page outside the gate.

**Interface:** the tidied list gives `ChangelogForces(month="YYYY-MM", forces=frozenset[str])` for the crime edition's month. A month with no entry gives an empty set for that month (read, and none named). Any failure (fetch, a heading or entry the parser does not recognise, a force name that is not in police.uk's forces list) gives no list at all, so R6 reads crime as "Not known right now" (fail closed, rule 7); the changelog's prose is never guessed at.

**Acceptance:** the forces named for the latest month make crime "Not known right now" for searches touching them; a month with no entry leaves crime recorded; a layout change or a failed fetch fails closed and the contract test flags it; the page's text is treated as data, never instructions.

**Register record question (answer in the ticket):** the changelog is police.uk's own page about the police.uk crime data, under the same publisher and licence, so it may sit under the `police-uk-crime` record (a second URL and a note) rather than need its own record. If the ticket finds it needs its own record (for example a different licence line on the page, or its own freshness), it adds one and the pull request is a founder merge (the licence register).

- [ ] **Step 1:** Write `test_changelog_good_page_forces_for_latest_month`, `test_changelog_force_named_for_latest_month_crime_not_known` (through R6's crime topic), `test_changelog_no_entry_for_month_empty_set_recorded`, `test_changelog_layout_change_fails_closed`, `test_changelog_fetch_failure_fails_closed`, `test_changelog_unknown_force_name_fails_closed`.
- [ ] **Step 2–4.** **Step 5:** Commit `feat: police.uk changelog adapter (DA-43)`.

### R7: Found answers from the database (batch 3; agent merge)

> *Note (B2-3 review, 9 Dec 2026):* the pipeline's switch drops and creates each `_current` view (`editions._make_live`, needed when columns change), and a dropped view loses its grants, so a `SELECT` granted once by a migration is gone after the first switch. The grant to `vestagraph_area_reader` is therefore given again inside `_make_live`'s transaction (or another way that keeps the edition tables themselves unreadable to the role), with a test that the role can still read a view after a switch.

**Files (R7 must pass the changelog's state through to `read_changelog_forces`; until R8 it passes `None`, so crime reads "Not known right now" on the database path):** Modify `database_store.py` (one read-only `REPEATABLE READ` transaction; the live edition numbers read from `area.editions` first; each topic in its own `SAVEPOINT` with `SET LOCAL statement_timeout` = min(2 s, time left of 5 s); each topic checks its view's `edition` column against the number read; topics without a module yet are `source-failed`; the border inputs and `crosses_border`), `area.py` (new `Found` fields required; the route becomes a plain `def`), `packages/vestagraph-api/src/vestagraph_api/main.py` and `settings.py` (one SQLAlchemy engine: `hide_parameters=True`, `pool_size=3`, `max_overflow=0`, `pool_timeout=1`, `pool_pre_ping=True`, `connect_args={"connect_timeout": 5}`; the read-only role's connection string from the secret file `/run/secrets/area_reader_database_url`); `packages/vestagraph-pipeline` migrations (the role `vestagraph_area_reader`: `USAGE` on `area`, `SELECT` on the `_current` views and `area.editions`, `default_transaction_read_only = on`; no password; the view definition includes its edition number). Test `tests/test_database_store_found.py`, `packages/vestagraph-api/tests/test_area_database.py`, the pipeline's migration test.

**Acceptance:** the answer validates against `openapi.json`; `found.place` has the council's name from the names list; one failing or slow topic never stops the others; an edition switched during a check gives that topic `source-failed`, never a gap; `/healthz` answers at once while a check is slow; the role cannot read `personal` or write.

- [ ] **Step 1:** Write `test_found_answer_validates_against_openapi`, `test_found_place_council_name_from_names_list`, `test_found_sources_list_provenance`, `test_topic_timeout_source_failed_others_shown` (**the failing topic runs first**; every later topic still answers), `test_missing_view_first_topic_others_shown`, `test_budget_used_up_remaining_topics_source_failed`, `test_found_switch_mid_request_one_edition_only` (covers a switch whose new table looks empty: `source-failed`, never `no-record-in-source`), `test_found_near_welsh_border_crosses_border_true`, `test_area_check_pool_busy_503_lookup_unavailable`, `test_area_check_connect_timeout_503_lookup_unavailable`, `test_area_check_dead_pooled_connection_replaced` (pre-ping), `test_healthz_answers_while_area_check_slow`, `test_reader_role_cannot_write`, `test_reader_role_cannot_read_personal_schema`.
- [ ] **Step 2–4.** **Step 5:** Commit `feat: the area check reads the live editions`. The secret file's mount on the server is an infrastructure service request (founder).

### R8: Missing, late and failed sources (batch 3; agent merge)
**Files:** Create `src/vestagraph_area_read/state.py` (reads the state file named by `DATA_STATE_FILE`); `src/vestagraph_area_read/counter.py` (the anonymous daily counter in the API's memory, written to the API's log for a finished day, as Report a problem's counts are); Modify `database_store.py`, `builder.py`; the pipeline's `write_state_file` gains edition number, publisher date and last confirmed (same pull request). Test `tests/test_source_states.py`, `tests/test_counter.py`.

**Acceptance:** the design's status table, one test per row; lateness worked out per request from last confirmed and the register's `allowedAge`. The state reader also supplies the `police-uk-changelog` source's state ("fresh", "late", "failing", or none) to the crime topic: `read_changelog_forces(conn, editions, state)` gives a list only for "fresh" (Codex P1 on #574), with a test that a failing changelog makes crime `source-failed`.

- [ ] **Step 1:** Write `test_late_source_no_rows_no_record_in_source_freshness_late` (a late source whose query finds nothing gives `no-record-in-source` with no value and `freshness: late` in `found.sources`, and the record validates against `postcode-area.schema.json`; Codex review of #528), `test_late_source_records_stale_value_kept` (worked example: allowed age P45D, last confirmed 1 Oct 2026 00:00 UTC, check at 16 Nov 2026 00:00 UTC → 46 days → `stale`; at 15 Nov 2026 00:00 UTC → 45 days → `recorded`), `test_lateness_ignores_state_file_word`, `test_failing_source_within_age_recorded`, `test_missing_state_file_every_topic_source_failed`, `test_not_cleared_source_source_failed`, `test_source_failed_never_zero_or_none` (the record carries no value), `test_counter_holds_no_postcode_or_area_code`, `test_counter_day_written_to_log_once`.
- [ ] **Step 2–4.** **Step 5:** Commit `feat: late, failed and missing sources in the area check (rule 7)`.

### R9: Parity with the sample path (batch 3; agent merge)
**Files:** Create `packages/vestagraph-area-read/tests/test_parity.py` and `tests/seed_from_sample.py` (writes synthetic editions through the pipeline's own load and switch functions, with grid points placed so each sample distance is exact).

**Acceptance:** for `NB1 4XY`, `NB7 1RR` and `NB9 9ZZ`, the database path's answer equals the sample path's, field by field, apart from `source`, the new fields, `walkingMinutes` and `walkingMethod`, and the wording-file fields (`coverage`, `doesNotEstablish`, `distanceMethod`, labels carrying "(synthetic)").

*R7 note (12 Dec 2026):* until a task builds the council rent series from the private rents edition (the council-rent topic reads only the newest month, so it cannot feed `captions`), `result.councilRent` is a gap on the database path (it carries the topic's own gap reason), while the sample path gives a caption: R9 expects that one difference for `NB1 4XY`. The council-rent record already carries the found council's code (`value.councilCode`).

- [ ] Write `test_parity_sample_postcodes_same_answer`; make it pass; commit `test: database and sample paths give the same answer`.

### R10a: Table Schemas for the batch 2 sources (batch 3, before R10's first load; founder merge: the licence register)
**Why (R6 finding, 11 Dec 2026):** several register records have `tableSchema: null` (for example `indices-of-deprivation-2025`, `dft-connectivity`, `mhclg-council-tax`, `ons-affordability`, `ons-private-rents`), and the pipeline's checks fail an edition whose record has no Table Schema ("the register has no Table Schema"), so these sources cannot go live. R6's tests load them with a one-field stand-in schema.

**Files:** Modify `packages/fixtures/reference/source-register.json` (a `tableSchema` per batch 2 source: each column the read path uses, its type as the adapter's `COLUMN_TYPES` declares it, `required` for the key columns, ranges only where the publisher states them); test in `packages/vestagraph-fixture-validator/tests/test_fixtures_source_register.py` and a pipeline test that each adapter's columns satisfy its record's schema.

**Acceptance:** every batch 2 source's record has a Table Schema whose field names are the adapter's column names; a load of each adapter's sample passes the checks; no range or rule is invented (only what the publisher's file or page states, cited in the record's notes).

- [ ] **Step 1:** Write `test_register_batch_2_sources_have_table_schemas`, `test_register_table_schema_fields_are_adapter_columns` (per source).
- [ ] **Step 2–4.** **Step 5:** Commit `feat: Table Schemas for the batch 2 sources`.

### F1b: Real-data shapes on the page (batch 3, before the live switch; founder merge: the licence register; FE-110)
*Added 12 Dec 2026 after R9's parity review.* **Files:** `frontend/src/lib/area/summaries.ts`, `topic-detail.ts` and the rent line view; the sample data and its generated copies.

**Acceptance:** the crime topic draws the record's `note` (DA-42's "count may be lower" note) wherever the count shows; transport connectivity shows the record's `score` (no "Decile Not known"), and its title and level never show an LSOA code as a name when a name is known; a council rent record that is recorded but whose caption has no figure shows "Council-wide average private rent: Not known" (TOPIC-34), never nothing; the sample's connectivity record takes the real score shape; the parity test (R9) narrows its connectivity exception. Wording drafts go to the copy review.

**Tests:** Vitest `crime note drawn with the count`, `connectivity shows the score`, `rent line with no figure says not known`; Playwright for the crime note and the rent line at 390 px with axe.

### R6c: The council tax year stored and shown (batch 3, before the live switch; agent merge; FE-110)
*Added 12 Dec 2026 after R9's parity review.* **Files:** the council tax adapter (`mhclg_council_tax.py`: the tax year from the publisher's own file or page, cited), its Table Schema field, the council tax topic module (`taxYear` in the record), tests.

**Acceptance:** the council tax record carries the tax year the publisher states; a file whose year cannot be read fails the tidy (never a guessed year, rule 1); TOPIC-52's tax year shows on the page.

**Tests:** `test_council_tax_tidy_reads_tax_year`, `test_council_tax_tidy_year_unreadable_fails`, `test_topic_council_tax_record_has_tax_year`.

### R10: Neon, first load, timing and memory (batch 3; founder tasks, then agent)

*25 Dec 2026 (DA-59): the agent runs the migrations and each load with the pipeline's runner: `uv run python -m vestagraph_pipeline migrate` (creates the `area` schema if missing, so no manual `CREATE SCHEMA`), `load --list` (the first-load order) and `load <source-id>`. Raw files go to R2 from the start (`R2_BUCKET`, `R2_ENDPOINT`, the `AWS_*` keys; #730, infra#235), not to a sandbox folder.*
- [ ] **Founder:** create the Neon project (London, Launch plan, 0070), keeping the 5-minute scale-to-zero (question 2); set the reader role's password in Neon and SOPS.
- [ ] **Founder, before the first migration:** confirm on Neon that the migrating role has CREATEROLE (migration 0002 creates `vestagraph_area_reader`), or create that role by hand (`CREATE ROLE vestagraph_area_reader LOGIN`, then `ALTER ROLE vestagraph_area_reader SET default_transaction_read_only = on`); then set its password.
- [ ] **Agent:** check psycopg's automatic prepared statements against Neon's pooled endpoint (PgBouncer in transaction mode can break them): if a check fails with "prepared statement does not exist", set `prepare_threshold=None` on the API's connections (the engine's `connect_args`) and re-measure.
- [ ] **Founder:** the one-off first load from the PC (0070) for ONSPD and the batch 2 sources; keep the connection string set for the next step. *14 Dec 2026 (IN-11): the agent now runs this load, the migrations and the state-file command from its sandbox, once infra opens the route to Neon (infra#218); the founder adds `DATABASE_URL_DIRECT` as a sandbox secret and removes it afterwards.*
- [ ] **Founder, after the first load:** run R10b's command to write the state file, and put the file on the server with the secret file (it is what the API reads as `DATA_STATE_FILE`; DA-47). The command (set `DATABASE_URL_DIRECT` to the Neon direct connection string first): `uv run python -m vestagraph_pipeline state-file <path>`. It prints one fixed message and writes nothing if the database cannot be read, if no live source is found, or if the target folder does not exist. Then remove the connection string from the PC.
- [ ] **Agent:** confirm on Neon's "Monitor query performance" page whether it keeps parameter values; record it with the date read in the design; stop and ask if it does.
- [ ] **Agent:** `tools/area_check_timing.py` (run by hand, never in CI): 200 checks warm, and the first check after a sleep measured separately (at least 10 sleeps), through the API in its 128 MB container; record medians, the 95th percentile and the container's peak memory, including the 20 English postcodes with the most places within 5 km (chosen from the live editions, central London expected), in `docs/reviews/<date>-area-check-timing.md`. Tests: `test_timing_script_refuses_ci` (it exits when `CI` is set), `test_timing_report_has_no_postcode` (the report lists counts and times only).
- [ ] If a warm check's 95th percentile is over 1 second, or peak memory is over 100 MB, stop and bring options to the founder.

### R10b: A command that writes the state file (batch 3; agent merge; DA-47)
**Files:** Modify `packages/vestagraph-pipeline/src/vestagraph_pipeline/__main__.py` or the pipeline's command entry (a `state-file <path>` command), Test `packages/vestagraph-pipeline/tests/test_pipeline_state_file_command.py`.

**Acceptance:** `python -m vestagraph_pipeline state-file <path>` reads `area.editions` and `area.source_state` (through the pipeline's own role), works the states out with `source_states` as of now, and writes the file with `write_state_file` (atomic, no row values, no failure text). It fails with a clear message and writes nothing when the database cannot be read. The API's `StateFile` reads what it writes.

- [ ] Write `test_state_file_command_writes_live_sources`, `test_state_file_command_database_unreadable_writes_nothing`, `test_state_file_command_output_read_by_api_state_reader`; see each fail; build; run.
- [ ] Commit `feat: a command that writes the data state file (R10b)`.

### R11: Privacy record and notice for Neon (batch 3, before the live server uses the database; **founder merge**)
**Files:** Create `docs/decisions/00NN-neon-receives-the-typed-postcode.md`, amending 0069's Assessment 2 **and 0061's DA-06 wording** ("searches never leave our systems" becomes "searches go only to our own database on Neon"): what Neon receives, logs and keeps; the read-only role; where the anonymous counter lives; Neon's location; its transfer basis quoted from Neon's standard DPA with the date read (question 4's answer). Modify the Privacy notice's area check section and its PRIV scenarios, the register (DA-06 and SE lines), the status file.

**Acceptance and tests:** the notice names Neon for the area check; every statement is quoted from the record; the PRIV scenarios for the new sentences pass in `make check`; the launch guard passes on the notice; merged before `AREA_DATA_SOURCE=database` is set on the live server (the founder's "merge #N" line, WW-34).

### R12: The place topics (batch 4; agent merge; one pull request per two or three topics)
**Files:** `topics/transport_stop.py`, `school.py`, `school_inspection.py`, `school_demand.py`, `amenity.py`, `planning.py`, `sold_price.py`, `broadband_coverage.py`, `air_quality.py`, `radon.py`, `green_space.py`, each with the join, coverage and key check of R6; place topics select by a box on easting and northing, then `within()` and `straight_line_metres`, nearest 10 per category (FE-19). Sold prices show street and property type only (DA-13). Each source's `sourceRecordId` filled (#349).

**Coverage named per topic (the ticket confirms from the publisher):** planning by **the councils that publish applications to Planning Data**, stored with the edition (a postcode whose council does not publish → `not-covered`); broadband by postcode (`PCDS`); radon by the grid square; air quality by the publisher's unit; green space by the LSOA year the file uses; the place sources by England.

**Acceptance and tests:** as R6 per topic, plus `test_<topic>_distance_from_vestagraph_area` (the SQL returns no distance column used for display), `test_<topic>_search_limit_uses_within`, `test_planning_council_not_publishing_not_covered`, `test_sold_price_no_house_number`.

### R13: About the data and `/healthz/data` from the register (batch 4; agent merge)
**Files:** Create `packages/vestagraph-api/src/vestagraph_api/about_data.py` (`GET /api/about-the-data`), Modify `health.py` (`GET /healthz/data`), `settings.py` (`DATA_STATE_FILE` exists since R8), `openapi.json`. Test `tests/test_about_data.py`, `tests/test_healthz_data.py`.

**Acceptance:** About the data lists only `cleared` sources, each with link, licence, attribution and dates; `/healthz/data` lists only ids and states, with lateness worked out as in R8; neither opens a database connection; a missing state file gives 503 on `/healthz/data`.

- [ ] Write `test_about_data_only_cleared_sources`, `test_about_data_no_database_connection`, `test_healthz_data_ids_and_states_only`, `test_healthz_data_missing_file_503`, `test_healthz_data_late_from_allowed_age`; commit `feat: About the data and /healthz/data from the register (DA-05)`.

### R13b: The server timer that rewrites the state file (batch 4; agent merge, infrastructure steps founder; DA-47)
**Files:** the group B design's systemd fallback (a service and timer that run the pipeline's sources and then R10b's command, writing the file the API reads). Any `deploy/` or infrastructure file is a founder merge.

**Acceptance:** after each pipeline run the state file is rewritten atomically, so lateness and `/healthz/data` follow the real runs; a failed run leaves the old file and the founder gets the alert.

- [ ] Plan it with the infrastructure repository's "Service request"; test the unit files by dry run.

### R14: Report a problem with real data (batch 4; agent merge)
**Files:** Modify `packages/vestagraph-api/src/vestagraph_api/report_store.py` (`build_index` from the register, counted topics and the live ONSPD council list in the state file), `report_problem.py` (`recordId` is a `sourceRecordId`, **looked up in that source's live edition** through the read-only role, REPORT-31 and BE-50's "Record exists in our data"); REPORT-21's fixture points at a seeded record. Tests in `tests/test_report_store.py`, `tests/test_report_problem_database.py`.

**Acceptance:** a report naming a record that exists in the live edition is accepted; a made-up id of the right shape is refused with the existing single answer; a Neon outage refuses, never counts; no postcode is ever part of a key or a query.

- [ ] Write `test_report_record_in_live_edition_accepted`, `test_report_well_shaped_unknown_record_refused`, `test_report_database_down_refused_not_counted`, `test_report_key_never_holds_postcode`.

### R15: Walking times and bus departures in the records (batch 5; agent merge; test first)
**Files:** `vestagraph_area`: `walking_minutes(seconds) -> int` (rounding rule decided and worked by hand then); `topics/bus_departures.py`; the place topics add `walkingMinutes` and `walkingMethod`. `no_route` and `not_computed` never become minutes (0061).

**Tests:** `test_walking_minutes_<worked examples>` (written with the rule), `test_no_route_has_no_minutes`, `test_not_computed_has_no_minutes`, `test_bus_departures_counted_by_buses_in_hour`, and R9's parity test widened to include walking fields.

### R16: Samples off the public path (last batch; agent merge)
**Files:** `settings.py` (the production guard also refuses `AREA_DATA_SOURCE=sample` when closed, once the founder sets the live server to `database`); the status file.

**Acceptance and tests:** `test_settings_production_sample_refused_even_closed`; the launch-blocker review records the live server's setting.

## Frontend tasks

### F1: Read the new answer states and fields (batch 3, after B1 and R1; agent merge)
*12 Dec 2026, FE-109 (founder, prompt windows): AREA-55, AREA-58, TOPIC-33 and AREA-32 stay off in the e2e list until the API names the Crown dependency's place ("the Channel Islands" or "the Isle of Man") and the link targets (City Explorer's council page, the England-only page) exist; their built parts are covered by Vitest.*
**Files:** `frontend/src/lib/area/check.ts` (`retired`, `noLocation`, `notCovered` with `crown-dependency`, the 422 mapped to AREA-04's inline message, the `postcode-lookup-unavailable` 503 mapped to AREA-28, other failures AREA-19), `types.ts`, the cards from B1, the result header (postcode and council's name, AREA-48), the gap rows (search distance from `result.searchDistances`, TOPIC-09), the housing affordability rent line (`result.councilRent`, TOPIC-33, TOPIC-34), the border notice (`result.crossesBorder`, AREA-32, AREA-35); AREA-05's new card. Gherkin as written in B1; TOPIC-09, TOPIC-33, TOPIC-34, AREA-28, AREA-32 and AREA-35 switched on.

**Withdraw:** withdraw AREA-05 (F1) / LAND-04 and LAND-06 (F4) in the same pull request, and remove them from `frontend/e2e/in-scope.ts`.

**Acceptance:** each card matches its board; a retired postcode never reads "We couldn't find that postcode"; the search distance, rent line and border notice are quoted from the answer, never computed in the page; no record id is written to device storage or a link.

**Tests:** Vitest `check.test.ts`: `retired answer maps to retired card`, `noLocation answer maps to no-location card`, `crown-dependency maps to not-yet-covered`, `422 maps to the inline format message`, `lookup-unavailable 503 maps to AREA-28`, `other 503 maps to could not load`; a storage test `no record id written to storage or share link`; Playwright with API mocks, one per card, each checking **focus moves to the card's heading** and **axe passes at 390 and 1440 px**.

### F2: About the data and source stamps from the register (batch 4; agent merge)
**Files:** `frontend/src/lib/about-data.ts` (reads `GET /api/about-the-data` on the server, revalidates hourly; `SourceRegister` filled), the page, `frontend/src/lib/area/sources.ts` (stamps use `found.sources` and the register name and link, FE-33; FE-107's sample rule ends for real records). ABOUT scenarios updated.

**Acceptance:** every row's link, licence and attribution come from the register; a source whose API row is missing says "Not recorded" rather than inventing one; the page builds when the API is down (shows a plain "Couldn't load the source list", never an empty list).

**Tests:** Vitest `about rows come from the API`, `missing row says not recorded`, `API down shows could not load`; Playwright: axe at 390 and 1440 px.

### F3: Late and unavailable sources on the page (batch 4; agent merge)
**Acceptance:** a `stale` record shows its fact exactly as a `recorded` one does, with no status word or date on the result (FE-33; the "Stale source (FE-33)" board), and About the data shows the date of the data we hold; a `source-failed` record shows "Not known right now" with "We don't hold a current copy of this source" (AREA-07).

**Tests:** Vitest `stale renders like recorded`, `source-failed renders not known right now, no value`; one Playwright scenario each, with axe at 390 and 1440 px.

### F4: Sample data off the public pages (last batch, after B1; agent merge; founder copy review)
**Files:** `frontend/src/lib/area/check.ts` (sample answers removed), `samples.ts`, `sample-answers.ts`, the landing's "Try a sample" and example replaced by B1's figure-free illustration (founder, question 5), Playwright tests moved to API mocks.

**Withdraw:** withdraw AREA-05 (F1) / LAND-04 and LAND-06 (F4) in the same pull request, and remove them from `frontend/e2e/in-scope.ts`.

**Acceptance:** no public page shows synthetic data (0070); the landing matches its board; the end-to-end tests pass using mocks.

**Tests:** `client bundle holds no sample postcode` (scans the built client files), `landing has no Try a sample control`, Playwright landing check with axe at 390 and 1440 px.

## Order and parallel work
Batch 3: B1 (boards, founder review) alongside R1, R2 and R3 (different files); then R4; then R5; then R6 and R8; then R7, R9; R10 (founder) can start any time; R11 before the live server switches; F1 after B1 and R1. Batch 4: R12 (several pull requests), R13, R14, F2, F3 in parallel where files do not overlap. Batch 5: R15. Last batch: R16, F4, then go-live (SE-12).

## Merges
Agent merges, by AGENTS.md "When merging", for every task except **R11** (privacy rule text and the Privacy notice: founder merge) and the founder's own steps in **R10**. **B1** merges after the founder has reviewed the boards. Any change to `.github/workflows/` or `deploy/` that a task needs (for example the state file's and the reader secret's mounts on the server) is a founder merge, or an infrastructure service request.
