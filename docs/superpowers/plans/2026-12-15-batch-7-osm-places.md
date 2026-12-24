# Batch 7: OpenStreetMap places, with four tidy-ups

> **For agentic workers:** this batch plan records the founder's answers, the order and each pull request's acceptance criteria, with the tests that prove them. Work the WW-38 way (the builder rules file is git-ignored, so copy it into each worktree): build the batch start to finish, one review per pull request, Codex, then merge where the merge rules allow. Builders read `AGENTS.md`, the builder rules in `.superpowers/sdd/2026-12-14-batch-5/builder-rules.md` (still current), the batch 2 loader plan [`2026-12-11-b2-8-small-sources.md`](2026-12-11-b2-8-small-sources.md) for the loader pattern, and the batch 6 code for the place pattern (`sources/naptan_stops.py`, `topics/places.py`, `vestagraph_area.nearest`). Use superpowers:subagent-driven-development; steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a real postcode's Places panel lists the nearest shops, supermarkets, health locations, parks, places of worship and police stations from OpenStreetMap, with exact distances (parks to the nearest edge), the OpenStreetMap credit and the ODbL statement; and air quality is gone, Check an area is shorter, #653 and #654 are closed.

**Architecture:** a GitHub Actions job extracts the places from Geofabrik's England extract with pyosmium into one small CSV artifact; the pipeline fetches it from a verified run with githubkit, converts it to British National Grid metres in PostGIS, and loads it as an edition of `openstreetmap-england`; the area reader selects candidates in SQL and `vestagraph_area` measures them (Shapely picks the nearest part of a park's outline, exact integer arithmetic gives the figure); a second workflow publishes the table under the ODbL.

**Tech stack:** Python 3.14, uv workspace, PostGIS, psycopg, pyosmium (job only), githubkit, Shapely, GitHub Actions, Next.js and Playwright.

**Spec:** [`docs/superpowers/specs/2026-12-15-batch-7-osm-places-design.md`](../specs/2026-12-15-batch-7-osm-places-design.md) (founder approved, 15 Dec 2026: "Approve (Recommended)").

**Decisions (founder, 15 Dec 2026, prompt windows; register lines WW-45, DA-51 and DA-52):**
- Batch: "Batch 7 + tidy-ups (Recommended)".
- Park distance: "Nearest edge (Recommended)"; measured with "Shapely (Recommended)".
- Childcare: "Keep hidden (Recommended)", then for the row: "Leave it out" (no childcare row on real postcodes).
- Places with no name: asked "Why are there no names what can we do", then "Brand, then a plain label (Recommended)".
- Air quality (#648): "Remove everywhere".
- #636: "In this batch" (board first, founder approves).

**Not in batch 7:** walking times (DA-08, #425), childcare from any source, opening hours (#249), NHS service details (#142), the live load (waits on R10, infra#218).

## Global Constraints

- Rule 2: SQL selects candidates only; every distance, limit check, count and bar comes from `vestagraph_area`. Test expectations are hand-worked examples that show their working.
- Rule 7: a category with no place inside the limit reads "No <subtype> recorded in this source" (changed to "found" by the founder, 21 Dec 2026, FE-128) with the search distance; a source not loaded, not live or failed hides its categories and the places-held count (DA-48 note). A stale source still shows its places, with the stale wording, and they count as held (DA-48: "the recorded or stale" records), as stops and schools do (DA-54, 23 Dec 2026, #668: built in batch 8, 8A). Never "0" or "none nearby".
- Exactness: the limit check uses exact squared distances (FE-40: the limit itself counts); shown metres round as `vestagraph_area.grid.straight_line_metres` does.
- Search limit: `PLACE_SEARCH_LIMITS["amenity"]` (5,000 m); places per subtype: `PLACES_PER_CATEGORY` (FE-19).
- Subtypes and tags (first matching rule wins, one subtype per place): `supermarket` `shop=supermarket`; `shop` (values pinned in 7J, cited from the OSM wiki); `park` `leisure=park`; `pharmacy` `amenity=pharmacy`; `gp-surgery` `amenity=doctors`; `hospital` `amenity=hospital`; `clinic` `amenity=clinic`; `dentist` `amenity=dentist`; `police-station` `amenity=police`; `place-of-worship` `amenity=place_of_worship`. Childcare is not extracted.
- Places of worship: name and position only; no `religion` or `denomination` stored anywhere.
- Display name: `name`, else `brand`, else `operator`, else `official_name`, else the plain label "<Subtype> (no name recorded)" (wording review).
- Credit: "© OpenStreetMap contributors", the statement that the data is available under the Open Database Licence, and a link to https://www.openstreetmap.org/copyright.
- Nation: `unknown` on every OSM row; places are found by distance whatever their nation.
- New packages (each a founder merge, a `docs/references/third-party.md` entry, its licence read on its own page, the 7-day rule): pyosmium (7J), Shapely (7G). githubkit is already approved (BE-41); 7L adds it to the pipeline package with its `third-party.md` entry.
- Who starts the job: `workflow_dispatch` only (0061: schedules run on the server, not on GitHub); the agent dispatches it by hand until the server's scheduler exists.
- Founder-only files: `.github/workflows/osm-places.yml`, `.github/workflows/publish-odbl.yml`, the register record.
- No 1.6 GB extract in the sandbox or on the server; tests use small hand-made `.osm` files and the throwaway PostGIS database.
- At most two builders at once (sandbox memory). `make check-fast` before each push.

## Review Focus

1. A postcode inside a park, or exactly on its edge: distance 0, shown as the smallest distance wording, counted inside the limit. Test in 7G (`test_edge_metres_point_inside_park_zero`, `test_edge_metres_point_on_edge_zero`).
2. A park whose nearest part is a hole's edge (a postcode in a lake inside a park) or a second piece of a multipolygon. Test in 7G (`test_edge_metres_point_in_hole_measures_to_hole_edge`, `test_edge_metres_two_parts_nearest_part_used`).
3. A large park whose bounding box meets the search square while its centre is far outside it: it must still be a candidate. Test in 7C (`test_amenity_park_far_centre_near_edge_selected`).
4. An unnamed place, and one named only by its brand: shown, never refused. Test in 7J (`test_extract_display_name_brand_then_label`) and 7C (`test_amenity_unnamed_place_listed_with_label`).
5. A real postcode with no childcare row: the places-held count still shows. Test in 7D (`placesHeldOf` Vitest `real postcode without childcare keeps the count`).

---

## Pull requests and order

| PR | Contents | Files (main) | Merge |
|---|---|---|---|
| 7P | This plan, register lines WW-45, DA-51, DA-52, the status note | `docs/` | Agent (documentation only) |
| 7J | The extraction job and its script, pyosmium | `.github/workflows/osm-places.yml`, `tools/osm_places/`, `tools/tests/` | **Founder** (data-build workflow, new package) |
| 7G | Shapely and the edge measurement | `packages/vestagraph-area/src/vestagraph_area/edges.py` and tests | **Founder** (new package) |
| 7L | The fetch and loader (githubkit, approved in BE-41) | `packages/vestagraph-pipeline/src/vestagraph_pipeline/sources/openstreetmap_england.py` and tests | Agent |
| 7R | Register record: Table Schema, attribution | `packages/fixtures/reference/source-register.json` | **Founder** (licence register) |
| 7C | The reader | `packages/vestagraph-area-read/src/vestagraph_area_read/topics/amenity.py`, `builder.py` | Agent |
| 7D | The page: new subtypes, credit, no-name label, no childcare row | `frontend/src/components/area/`, `frontend/src/lib/area/`, fixtures and schema, specs | Agent |
| 7O | ODbL publishing | `.github/workflows/publish-odbl.yml`, `tools/publish_odbl/` | **Founder** (data-publish workflow) |
| 7A | Air quality removed everywhere (#648) | fixtures, the source register, specs, `frontend/`, `builder.py`, `report_problem.py`, boards | **Founder** (source register) |
| 7S | Sources inline (#636): board, founder approval, build | `.design/area-sources-inline/`, `frontend/src/components/area/` | Agent (after the board is approved) |
| 7T | #653 (focus box, wording to review) and #654 | `frontend/`, `docs/specs/pilot/public-pages.feature` | Agent |

**Order:**
1. 7P.
2. 7J and 7G in parallel worktrees (different files). 7T alongside them (frontend only).
3. 7L (needs 7J's CSV columns), then 7R (needs 7L's tidy output for the Table Schema). 7S's design pass and board in parallel; stop for the founder's board approval.
4. 7C (needs 7G and 7L), then 7A (touches `builder.py` after 7C), then 7D (page), then 7S's build (page, after 7D).
5. 7O last among the code (needs 7J's artifact layout).

Founder-only pull requests end with one "merge #N" question each.

## Acceptance criteria

### 7P: plan and register
- [ ] Register lines in `docs/decisions/README.md`: WW-45 (batch 7 scope, #636 in it), DA-51 (OSM places: subtypes, park edge with Shapely, childcare left out, display-name rule, nation `unknown`, quarterly), DA-52 (air quality removed everywhere; the dated notes on PD-23, PD-16, DA-50 and 0070 come with 7A). Founder words verbatim.
- [ ] `docs/planning/status.md`: "Next" names batch 7 and its plan; infra#220 recorded as merged everywhere it is mentioned (R10 now waits on the founder's Neon steps and infra applying Phase 36); founder to-dos gain the #636 board, the read-only GitHub token request and the five merges.
- [ ] Dated notes: `docs/references/data-sources.md` (the OSM row no longer lists childcare for real postcodes, DA-51) and the group B plan's Tasks 8 and 8b (places extracted by their own job `osm-places.yml`; publishing dispatched by the agent until the server can, still the automatic target the founder chose on 20 Nov 2026).

### 7J: extraction job
**Files:** create `tools/osm_places/extract.py` (`extract(osm_path: Path, out_csv: Path, manifest: Path) -> Manifest`), `tools/osm_places/tags.py` (`SUBTYPE_RULES: tuple[tuple[str, Callable[[TagList], bool]], ...]`, `subtype_of(tags) -> str | None`, `display_name(tags, subtype) -> tuple[str, NameSource]` with `NameSource = Literal["name", "brand", "operator", "official_name", "label"]`), `.github/workflows/osm-places.yml`; test `tools/tests/test_tools_osm_places.py` with small hand-made `.osm` XML files in `tools/tests/data/osm/`.
- CSV columns: `osm_ref` (`node/1`, `way/2`, `relation/3`), `subtype`, `name`, `name_source`, `lon`, `lat` (WGS84, seven decimals), `outline_wkt` (parks only, WGS84 `MULTIPOLYGON`, else empty), `osm_date` (`YYYY-MM-DD`, from the extract header's timestamp). Compressed as `osm-places.csv.gz`.
- Manifest (`manifest.json`): `osm_date`, `extract_url`, `extract_md5`, `csv_sha256`, `rows_by_subtype`, `unnamed_by_subtype` (places given the plain label, per subtype) and `named_from_other_tag_by_subtype` (named from brand, operator or official name; *split 17 Dec 2026 in 7J*).
- Non-park areas: one point inside the area (pyosmium's area handler; Shapely's `representative_point` is not used in the job; the builder uses the area's centroid when it lies inside, else the first vertex, and states it in the docstring).
- Duplicates: a node of subtype S inside an area of subtype S is dropped; a way that is an outer member of a `leisure=park` relation is not emitted on its own.
- Workflow: `workflow_dispatch` only, no `schedule` (0061); `permissions: contents: read`; actions pinned by commit; `timeout-minutes: 120`; downloads `https://download.geofabrik.de/europe/united-kingdom/england/england-latest.osm.pbf` (*corrected 17 Dec 2026: the address without `/england/` redirects*) and its `.md5`, refuses a mismatch; uploads the CSV and manifest with `retention-days: 90`; no secret. The builder confirms Geofabrik's file and checksum addresses on Geofabrik's own page before building.
- [ ] Test `test_extract_subtype_first_rule_wins` (a `shop=supermarket` node is `supermarket`, never `shop`).
- [ ] Test `test_extract_childcare_not_emitted` (`amenity=childcare`, `amenity=kindergarten`).
- [ ] Test `test_extract_place_of_worship_keeps_no_religion` (no `religion` value appears anywhere in the CSV).
- [ ] Test `test_extract_display_name_brand_then_label` (`brand=Co-op` only → `Co-op`, `brand`; no name tags → `Park (no name recorded)`, `label`).
- [ ] Test `test_extract_node_inside_same_subtype_area_dropped`; `test_extract_park_relation_member_way_not_duplicated`.
- [ ] Test `test_extract_park_outline_kept_with_hole` (a multipolygon with an inner ring keeps it).
- [ ] Test `test_extract_manifest_counts_and_hash` (row counts, unnamed counts, SHA-256 of the CSV).
- [ ] Test `test_extract_md5_mismatch_refused` (the download helper).
- [ ] zizmor and actionlint pass on the workflow (`workflow-lint.yml`).
- [ ] Commit `feat: extract OpenStreetMap places in a quarterly job (#133)`.

### 7G: edge measurement
**Files:** create `packages/vestagraph-area/src/vestagraph_area/edges.py`; modify `packages/vestagraph-area/pyproject.toml` (Shapely), `uv.lock`, `docs/references/third-party.md`; test `packages/vestagraph-area/tests/test_edges.py`.
**Produces:** `Outline` (frozen dataclass: `parts: tuple[tuple[tuple[GridPoint, ...], tuple[tuple[GridPoint, ...], ...]], ...]`, exterior ring and holes per part, integer grid metres); `edge_squared_metres(point: GridPoint, outline: Outline) -> Fraction` (0 when inside or on the edge); `edge_metres(point, outline) -> int` (rounded as `straight_line_metres`); `within_edge(point, outline, limit_metres: Fraction) -> bool`.
- Shapely decides inside (`covers`) and picks the nearest segment candidates; the returned figure is the exact squared distance from the point to the nearest segment, worked out with `Fraction` from the integer ends. Where floating point could pick the wrong segment, the function checks every segment within a small tolerance of Shapely's distance exactly and takes the minimum (the builder states the tolerance in the docstring).
- [ ] Hand-worked tests, each showing its working in a comment: `test_edge_metres_point_inside_park_zero`, `test_edge_metres_point_on_edge_zero`, `test_edge_metres_square_park_perpendicular` (square 0..100, point (150, 50) → 50), `test_edge_metres_corner_is_nearest` (point (130, 140) → √(30²+40²) = 50), `test_edge_metres_just_below_half_rounds_down` and `test_edge_metres_just_above_half_rounds_up` (integer coordinates cannot give exactly n + ½; pick a perpendicular case just under and just over, worked by hand), `test_edge_metres_point_in_hole_measures_to_hole_edge`, `test_edge_metres_two_parts_nearest_part_used`, `test_edge_metres_long_thin_park`, `test_within_edge_limit_exactly_counts` (squared distance equal to 5,000², FE-40).
- [ ] Mutation run on `vestagraph_area` is not required (#256 still open); note the module in #256.
- [ ] Commit `feat: measure to the nearest edge of a park (DA-51)`.

### 7L: fetch and loader
**Files:** create `packages/vestagraph-pipeline/src/vestagraph_pipeline/sources/openstreetmap_england.py`; modify `packages/vestagraph-pipeline/pyproject.toml` (githubkit), `uv.lock`, `docs/references/third-party.md`; test `packages/vestagraph-pipeline/tests/test_sources_openstreetmap_england.py`.
- Fetch: newest run of `.github/workflows/osm-places.yml` with `head_branch == "main"`, `conclusion == "success"`, `event == "workflow_dispatch"` (0061); downloads its artifact with the token from `GITHUB_ACTIONS_READ_TOKEN_FILE` (a secret file path; the token is read from that file, as the other secrets); checks `csv_sha256`; stores `run_ref` (run id and head commit).
- Tidy: loads the CSV, converts each point and outline vertex to whole BNG metres with PostGIS (`ST_Transform` to EPSG:27700, rounded), stores `nation = 'unknown'`, the display name and its source, the outline (BNG `MULTIPOLYGON`) and its bounding box columns (`min_easting`, `max_easting`, `min_northing`, `max_northing`), and declares indexes on `easting` and on the bounding box columns.
- Checks: `rowChangeLimit` 0.2 and non-empty from the register; every subtype in the manifest present.
- [ ] Tests: `test_openstreetmap_fetch_run_on_other_branch_refused`, `test_openstreetmap_fetch_run_from_other_workflow_refused`, `test_openstreetmap_fetch_failed_run_refused`, `test_openstreetmap_fetch_scheduled_run_refused`, `test_openstreetmap_fetch_artifact_expired_refused` (fails closed with a plain message; the agent dispatches a fresh run), `test_openstreetmap_fetch_hash_mismatch_refused` (githubkit responses faked; no network).
- [ ] Tests on the PostGIS test database: `test_openstreetmap_tidy_points_converted_to_grid` (a published Ordnance Survey reference point, cited, within 5 m), `test_openstreetmap_tidy_park_outline_and_box_stored`, `test_openstreetmap_tidy_nation_unknown`, `test_openstreetmap_tidy_renamed_column_fails_closed`, `test_openstreetmap_tidy_missing_coordinate_refused` (never 0,0).
- [ ] Commit `feat: load OpenStreetMap places from the extraction job (#133)`.

### 7R: register record
- [ ] `openstreetmap-england` gets its Table Schema (from 7L's tidy output), the attribution line from Global Constraints, `personalData` ("None: places, names and positions; no religion stored", replacing "Not assessed in the research"), and a note that childcare is not extracted (DA-51). The fixture validator passes.
- [ ] Commit `feat: the OpenStreetMap register record's schema and attribution (DA-51)`.

### 7C: reader
**Files:** create `packages/vestagraph-area-read/src/vestagraph_area_read/topics/amenity.py`; modify `topics/places.py` (`PLACE_TOPICS` adds `amenity`), `builder.py` (`amenity` leaves `PENDING_SOURCES`; no `childcare` row on real postcodes), `vestagraph_area.nearest` if it needs an edge-aware entry point (`nearest_places` takes a distance function, or a new `nearest_amenities`; the builder picks one and records it in the Interfaces of 7D's brief); test `packages/vestagraph-area-read/tests/test_topic_amenity.py`.
- SQL selects points in the square (`places.box`) and parks whose bounding box meets it; returns codes, words and coordinates (outline as WKB), never a distance.
- [ ] Tests: `test_amenity_nearest_per_subtype_kept`, `test_amenity_park_far_centre_near_edge_selected`, `test_amenity_park_inside_distance_zero`, `test_amenity_none_within_limit_no_record_in_source`, `test_amenity_source_not_live_hides_categories`, `test_amenity_ties_stable_by_osm_ref`, `test_amenity_unnamed_place_listed_with_label`, `test_amenity_no_childcare_row_on_real_postcode`, `test_amenity_place_of_worship_has_no_religion_field`.
- [ ] Commit `feat: the nearest OpenStreetMap places for a real postcode (#133)`.

### 7D: page
- [ ] On a real postcode the Places panel and the hero card show the new subtypes with the batch 6 pattern (labels from `pilot-topics.json` `subtypeNames`), the credit line and link, and the health line that a location is not a service guarantee. Sample postcodes look unchanged.
- [ ] No childcare row on real postcodes: the contract (`area.schema.json` and the API's contract schemas), `pilot-topics.json` (`everyday-places`, `family-view`) and `placesHeldOf` (`frontend/src/lib/area/view.ts`) accept its absence; regenerate with `make generate`.
- [ ] Specs updated with new scenario IDs for the credit line, the no-name label and the missing childcare row; new wording goes to the wording review page.
- [ ] Vitest: `real postcode without childcare keeps the count`; `unnamed place shows the plain label`. Playwright (390 px and keyboard): OSM places shown with the credit; source missing hides the categories and the count; checked against the board (look follows the board, words follow the specs).
- [ ] Commit `feat: OpenStreetMap places on Check an area (#133)`.

### 7O: ODbL publishing
**Files:** create `.github/workflows/publish-odbl.yml`, `tools/publish_odbl/notes.py` (`release_notes(manifest: Manifest) -> str`); test `tools/tests/test_tools_publish_odbl.py`.
- `workflow_dispatch` with input `run_id`; `permissions: contents: write` in this workflow only; verifies the run as 7L does (workflow file, `main`, success); attaches `osm-places.csv.gz` and `manifest.json` to release `odbl-<osm_date>` with the ODbL notice and "© OpenStreetMap contributors". The agent dispatches it after a load makes an edition live (timed step: within the artifact's 90 days).
- [ ] Tests: `test_tools_publish_odbl_release_notes_contain_licence_and_credit`, `test_tools_publish_odbl_run_from_other_workflow_refused`.
- [ ] Commit `feat: publish OpenStreetMap-derived places under the ODbL`.

### 7A: air quality removed everywhere (#648)
- [ ] `air-quality` leaves `PENDING_SOURCES`, `RECORD_TOPIC_ORDER` (and its schema enum), the report-a-problem topics, the fixtures, the generated files, the specs (`area-topics.feature`, `area-glance.feature`, `report-a-problem.feature`; scenarios withdrawn by tag, not renumbered), the web app (`topic-icons.ts`, `summaries.ts`, `topic-detail.ts`, `sources.ts`, `view.ts`, About the data `chapters.ts`) and the canvas boards. If the canvas cannot be reached, stop and tell the founder.
- [ ] Dated notes on PD-23, PD-16, DA-50 and decision 0070 pointing to DA-52; `defra-air-quality` stays `blocked` and its `recordTopics` becomes empty (the fixture validator's `test_source_register_every_record_topic_has_a_register_record` needs the register and `record-sources.json` to match). This edits the source register, so 7A is a founder merge.
- [ ] `grep -rni "air.quality" docs/specs frontend/src packages --include=*.py --include=*.ts --include=*.tsx --include=*.json --include=*.feature` lists only the register record, history and withdrawn scenarios.
- [ ] Commit `feat: remove air quality from the product (#648, DA-52)`.

### 7S: sources inline (#636)
- [ ] Design pass in `.design/area-sources-inline/` (brief and tasks, decision 0031) and a canvas board at 390 and 1440 px, light and dark: each fact line carries its source stamps inline on the level line; nothing dropped (rule 1, FE-122). **Stop for the founder's approval.**
- [ ] Build to the board. Playwright: every source stamp still present (count before equals count after for NB1 4XY); page height at 1440 px for NB1 4XY recorded against the render's 4,088 px; keyboard and 390 px.
- [ ] Commit `feat: sources inline on each fact line (#636)`.

### 7T: #653 and #654
- [ ] #654: delete A11Y-01 to A11Y-09 from `docs/specs/pilot/public-pages.feature`, then remove #620's two guard strings; the spec tests pass.
- [ ] #653 item 4: the dark-mode focus box on the "Checking <postcode>…" paragraph matches the light-mode focus style (Playwright dark-mode focus test). Item 1 goes to the wording review page; items 2 and 3 noted on the issue as left as they are.
- [ ] Commit `fix: retire withdrawn accessibility scenarios and the dark focus box (#654, #653)`.

## End of the batch
- New wording (7C, 7D, 7S) goes on the wording review page; the founder's answers are applied in one pull request when the review is done.
- The status file is updated once (WW-42).
- The first load of OpenStreetMap places joins the R10 guide's steps, after infra#218; the server needs `GITHUB_ACTIONS_READ_TOKEN_FILE` (a secret file path) (an infrastructure "Service request", with a tracking issue here). After that load the agent dispatches `publish-odbl.yml`.
