# Batch 7 design: OpenStreetMap places, with four tidy-ups

**Date:** 15 Dec 2026. **Status:** approved by the founder, 15 Dec 2026 ("Approve (Recommended)"). **Tickets:** #133 (OpenStreetMap places), #648 (air quality removed), #636 (sources inline), #653 (loading states), #654 (withdrawn accessibility scenarios).

## Intent

A real postcode's Places panel already lists the nearest stops and schools (batch 6). This batch adds the other everyday places a buyer or renter asks about: shops, supermarkets, health locations, parks, places of worship and police stations, from OpenStreetMap. Today these categories are hidden on real postcodes, because rule 7 says missing data is never shown as "none". After this batch, a real postcode shows them with their distance, the OpenStreetMap credit and the ODbL statement, once the first load (R10) and this source's first load have run.

The tidy-ups ride alongside because their files do not overlap: air quality leaves the product everywhere (DA-50), Check an area gets shorter by putting sources inline on each fact line (#636), and two small clean-ups (#653, #654).

## Decisions (founder, 15 Dec 2026, prompt windows)

- Batch: "Batch 7 + tidy-ups (Recommended)".
- Park distance: "Nearest edge (Recommended)": the distance from the postcode to the closest point of the park's outline.
- Edge measurement: "Shapely (Recommended)": the standard geometry library, over our own function.
- Childcare: "Keep hidden (Recommended)": childcare stays hidden on real postcodes until a registration source (such as Ofsted's childcare register) is assessed. OpenStreetMap childcare is not extracted.
- Air quality (#648): "Remove everywhere": off real pages, the sample pages, the specifications, the wording and the design boards.
- #636: "In this batch": a short design pass and a board first, approved by the founder, then the build.
- Childcare row on real postcodes: "Leave it out" (over "Not covered yet (Recommended)" and keeping `source-failed`): a real postcode has no childcare row at all. The contract, `pilot-topics.json` (`everyday-places` and `family-view` list `childcare`), the specifications and the page change so that a missing childcare row is expected on real postcodes and never hides the places-held count. Sample postcodes keep their childcare rows.
- Places with no name: the founder first asked "Why are there no names what can we do" (answered: OSM is volunteer-mapped, mappers often draw a place without typing its name, sometimes the name is only in `brand` or `operator`), then chose "Brand, then a plain label (Recommended)": use `name`, else `brand`, else `operator`, else `official_name`; otherwise a plain label such as "Park (no name recorded)". Every real place shows; the label goes to the wording review; the first run reports how many places in each subtype had no name.

Already decided before this batch (not reopened):
- Licence cleared (decision 0070, DA-39); share-alike accepted (0061 point 7); OpenStreetMap data kept in its own attributed table (`openstreetmap-england` register record).
- The extraction runs on GitHub Actions, not on the server (group B design, `2026-11-20-stage-5b-group-b-data.md`, Task 8): the England extract is about 1.6 GB and the server and the agent sandbox are small.
- Publishing under the ODbL: "Automatic, own workflow (Recommended)" (20 Nov 2026, Task 8b, `publish-odbl.yml`).
- Places of worship: only the nearest places by distance, every faith alike; never counts, densities or an area's religious makeup (data-sources.md, 11 Nov 2026).
- No public Overpass, Nominatim or OSM tiles in production (data-sources.md).

## Goals

1. A GitHub Actions job builds a small places table from England's OpenStreetMap extract each quarter.
2. The pipeline fetches that table from a verified run, loads it as a numbered edition of `openstreetmap-england`, and the checks gate it like any other source.
3. The area reader lists the nearest places of each amenity subtype for a real postcode, with park distances measured to the nearest edge, every figure from `vestagraph_area` (rule 2).
4. The page shows them with the credit line "© OpenStreetMap contributors" and the ODbL statement, and a "not complete" line (OSM is volunteer-mapped; "none recorded in this source" never means "none nearby").
5. A workflow publishes the places table under the ODbL as a GitHub release after an edition goes live.
6. Air quality is gone from the product; Check an area is shorter; #653 and #654 are closed.

## Non-goals

- Walking times (DA-08, #425): a later batch. It will reuse this job's extract and places table.
- Childcare on real postcodes (stays hidden, above).
- Opening hours (#249), NHS service details (#142), whether a GP takes patients.
- Running the live load: that waits on R10 (infra#218, the founder's Neon steps). Every test here uses the throwaway PostGIS test database.

## Anti-goals (a failure even if it works)

- A missing category shown as none or as zero (rule 7). A postcode where OSM has no supermarket mapped reads "No supermarket recorded in this source" (changed to "found" by the founder, 21 Dec 2026, FE-128) with the search distance, never "none nearby".
- Any figure (distance, count, bar) worked out in SQL or in the job instead of `vestagraph_area`.
- An OSM-derived table used publicly without being offered under the ODbL.
- A religion shown, counted or stored. The extract keeps a place of worship's name and position only.
- The 1.6 GB extract downloaded on the server or in the agent sandbox.

## Constraints

- **Rule 2:** SQL selects candidates only; `vestagraph_area` works out each distance, the limit check, ordering, the count and the bar (as `topics/places.py` does for stops and schools).
- **Exactness:** distances today are exact (`vestagraph_area.grid`: integer squared distances, `isqrt` with an exact rounding check; FE-40: the limit itself counts). Park edges must keep the limit check and the whole-metre rounding exact. Shapely works in floating point, so it may choose the nearest part of an outline (and decide inside or outside), but the shown distance and the limit check are worked out exactly from integer coordinates: the squared distance from a point to a segment with integer ends is a rational number. The builder writes worked examples by hand (rule 2's test exception).
- **Coordinates:** OSM gives WGS84 longitude and latitude. The loader converts to whole British National Grid metres in PostGIS at load time (the crime topic converts with PostGIS too, at read time, `topics/crime.py`), so no projection package is added and every read stays integer. *Agent's call:* without the OSTN15 grid, PROJ falls back to a Helmert fit that can be a few metres out (`topics/crime.py` notes this); that is accepted and written in the loader's docstring, and a test converts a published Ordnance Survey reference point so the transformation in use is known.
- **Adapters and labels:** the source goes through the pipeline's adapter pattern (decision 0029); live-service tests stay out of the merge gate.
- **Workflow safety:** the job has `permissions: contents: read`, pinned actions, the Geofabrik extract checked against its published checksum, `timeout-minutes`, and no secret. The fetch accepts an artifact only from a run of this workflow file on `main` that succeeded (as Task 8 specifies for walking times).
- **New packages (founder merges):** pyosmium (reads the extract, in the job only) and Shapely (in `vestagraph_area`). githubkit (the pipeline fetches the artifact) is already approved (BE-41), so it adds no founder merge. Each gets its licence checked, a `docs/references/third-party.md` entry and a dependency review; WW-25 applies.
- **Founder-only files:** the new data-build workflow (`osm-places.yml`), `publish-odbl.yml`, and the register record's Table Schema.
- **Cadence:** quarterly, as the register records (`allowedAge` P120D). #133's body says monthly; the register is the later, decided value.
- **Who starts the job (0061):** schedules run on the server, never on GitHub ("scheduled runs can be late or dropped"), and the server pulls artifacts only from a successful `workflow_dispatch` run on `main` (group B Global Constraints). Until the server's scheduler exists, the agent dispatches the job by hand each quarter, as part of a load.
- **England first (rule 6)**; nation kept per row.

## Approaches

**Where to extract the places.** (a) GitHub Actions job (chosen, already decided in the group B design): free for a public repository, keeps the big file off small machines, and walking times can reuse it. (b) The pipeline on the server with pyosmium: one less moving part, but 1.6 GB of download and a node-location index on a small server. (c) Public Overpass: ruled out by its policy for commercial use.

**How to measure to a park's edge.** (a) Shapely in `vestagraph_area` (chosen by the founder): established, handles holes and multi-part parks. (b) Our own function: no new package, but we own the geometry and its odd cases. (c) PostGIS `ST_Distance`: ruled out, because the figure would come from SQL (rule 2).

## How it works (the parts decided)

**1. The job (`.github/workflows/osm-places.yml`).** Runs on `workflow_dispatch` only (0061). It downloads the Geofabrik England extract over HTTPS, checks it against Geofabrik's published MD5, and uses pyosmium to keep only the tags below. Each place becomes one row: its OSM type and id (the source identifier, for example `way/123`), subtype, name (may be empty), position (a point for every place; for parks also the outline), and the extract's date. Areas that are not parks become one point inside the area. *Agent's calls:* (1) each place gets exactly one subtype (the first matching rule in the list below wins), so a supermarket is never also a `shop`; (2) duplicates are removed in the job: a point inside an area of the same subtype is dropped in favour of the area, and a way that is also an outer member of a park relation counts once, as the relation; (3) the job records, per subtype, how many places had no `name` and how many were named from `brand`, `operator` or `official_name`. The output is one compressed CSV with the outline as WKT in WGS84, plus a manifest with its row counts, the extract's date and its checksum. The artifact is kept 90 days.

Subtypes (the registry's `amenity` subtypes, `pilot-topics.json`), with the tags the builder pins and cites from the OSM wiki before building:
- `supermarket`: `shop=supermarket`
- `shop`: everyday shops; the builder proposes the exact `shop=*` values (for example convenience, bakery, butcher, greengrocer) in the plan pull request, citing the wiki, for the founder to see
- `park`: `leisure=park`
- `pharmacy`: `amenity=pharmacy`
- `gp-surgery`: `amenity=doctors`
- `hospital`: `amenity=hospital`
- `clinic`: `amenity=clinic`
- `dentist`: `amenity=dentist`
- `police-station`: `amenity=police`
- `place-of-worship`: `amenity=place_of_worship` (no `religion` or `denomination` kept)
- `childcare`: not extracted (founder, above)

**2. The fetch and load (`sources/openstreetmap_england.py`).** The fetch finds the newest successful run of `osm-places.yml` on `main` (githubkit, a read-only token on the server), downloads its artifact, and checks the manifest's checksum. The edition stores `run_ref` (run id and commit). *Agent's calls:* the fetch accepts only runs started by `workflow_dispatch` on `main`, of this workflow file, that succeeded (0061), and refuses a run whose artifact has expired (the agent then dispatches a fresh run); the server's token needs Actions read only for now (the agent dispatches `publish-odbl.yml` by hand; Task 10's read and write comes with walking times). The tidy step converts every point and outline vertex to whole British National Grid metres in PostGIS, stores `nation` as `unknown` (OSM tags carry no nation and the Geofabrik England extract runs slightly into Wales and Scotland; the reader finds places by distance whatever their nation, `topics/places.py`), and declares an `easting` index as the other place loaders do. The checks use the register's `rowChangeLimit` (0.2) and refuse an empty edition (`emptyIsValid: false`). The register record gets its Table Schema.

**3. The reader (`topics/amenity.py`).** As `topics/places.py`: SQL selects the places in the square around the postcode (for parks, those whose outline's bounding box meets the square) and returns codes, words and coordinates, never a distance. `vestagraph_area` measures: straight line for points, nearest edge for parks (zero when the postcode's point is inside the park), and keeps the nearest `PLACES_PER_CATEGORY` per subtype inside `PLACE_SEARCH_LIMITS["amenity"]` (5,000 m). `amenity` leaves `PENDING_SOURCES`; a real postcode gets no `childcare` row (founder, above). Names come from the loaded display name (`name`, `brand`, `operator`, `official_name`, else the plain label), so a place is never refused for lacking a `name` (today `name_of` in `topics/places.py` raises on an empty name; the amenity topic must not).

**4. The page.** The Places panel and hero card show the new subtypes with the batch 6 wording pattern and the credit line "© OpenStreetMap contributors" with the ODbL statement and a link to https://www.openstreetmap.org/copyright. Health places carry the existing line that a location is not a service guarantee. New wording goes to the founder's wording review.

**5. ODbL publishing (`.github/workflows/publish-odbl.yml`).** `workflow_dispatch` with the run id of the live edition; `contents: write` in this workflow only; verifies the run as the fetch does, and attaches the places table to a release `odbl-<osm-date>` with the ODbL notice and "© OpenStreetMap contributors". When walking times arrive, the same workflow adds their table. Until the server can dispatch it, the agent dispatches it by hand after a load. *Agent's call:* artifacts last at most 90 days, shorter than the 120-day allowed age, so publishing is a timed step: the agent dispatches it in the same session as the load that makes an edition live; once released, the release holds the table.

**6. Air quality removed everywhere (#648).** Off `PENDING_SOURCES`, the report-a-problem topics, the fixtures (`postcode-area.json`, `pilot-topics.json`, `record-sources.json`), the generated files, the specifications (`area-topics.feature`, `area-glance.feature`, `report-a-problem.feature`), the web app (icons, summaries, About the data chapters) and the canvas boards. PD-23, PD-16 and 0070 get a dated note, not a rewrite. The `defra-air-quality` register record stays `blocked` as the history.

**7. Sources inline (#636).** A short design pass (`.design/area-sources-inline/`) and a canvas board: each fact line carries its source stamps inline on the level line, as the approved render draws them, with no source dropped (rule 1, FE-122). The founder approves the board, then the build. Target: Check an area at 1440 px for NB1 4XY about the render's 4,088 px.

**8. #653 and #654.** #653: fix the dark-mode focus box (item 4); send the three "checking" lines (item 1) to the wording review; items 2 and 3 are left as they are and noted in the issue. #654: delete A11Y-01 to A11Y-09, then remove #620's two guard strings.

## Pull requests (proposed; the plan fixes the order)

| PR | Contents | Merge |
|---|---|---|
| 7P | Batch plan, register lines, status note | Agent (documentation only) |
| 7J | The job `osm-places.yml` and its script, pyosmium | **Founder** (data-build workflow, new package) |
| 7R | Register record: Table Schema, attribution wording | **Founder** (licence register) |
| 7L | The fetch and loader (githubkit, approved in BE-41) | Agent |
| 7G | Shapely and the edge measurement in `vestagraph_area`, with worked examples | **Founder** (new package) |
| 7C | The reader `topics/amenity.py` | Agent |
| 7D | The page: new subtypes, the credit line, the no-name label, and no childcare row on real postcodes (contract, `pilot-topics.json`, specs) | Agent |
| 7O | `publish-odbl.yml` | **Founder** (data-publish workflow) |
| 7A | Air quality removed everywhere (#648), including `defra-air-quality`'s `recordTopics` in the source register | **Founder** (source register) |
| 7S | Sources inline (#636): board, then build | Agent, after the founder approves the board |
| 7T | #653 and #654 | Agent |

At most two builders at once (sandbox memory). 7A, 7S and 7T touch the page; 7D too, so they go one after another with 7D.

## What the founder will need to do

- Approve this design, then the batch plan.
- Approve the #636 board.
- A read-only GitHub token for the server, so the pipeline can download the job's artifact (an infrastructure request; never in chat or GitHub).
- "merge #N" for each founder pull request.
- The wording review for the new labels and lines.

## Left to the builder

- The exact `shop=*` values for `shop` (proposed in the plan, with citations).
- The point chosen inside a non-park area, and how outlines are simplified, if at all, to keep the artifact small (any simplification must never move an edge outwards by more than a stated tolerance, recorded in the module docstring).
- The CSV's column names and the Table Schema.
- The worked examples for the edge distance (inside, on the edge, a hole, two parts, a long thin park, the 5,000 m limit exactly).
