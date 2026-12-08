# The area check reads real data (B2-9, #527): design

**Date:** 8 Dec 2026. **Size:** a project (about 20 pull requests across batches 3 to the last batch). **Status:** proposed, for the founder's approval in a prompt window (the issue's acceptance criterion). The questions only the founder can answer are at the end, written as prompt-window questions; the design is built around each recommended option, so a different answer changes the parts named in that question. Every other choice is marked *agent's call* and can be changed. A builder check was done by the agent reading the document as its builder (not a separate reviewer); a fresh-context review is part of the pull request's pre-push review. **Plan:** [`2026-12-08-area-check-real-data.md`](../plans/2026-12-08-area-check-real-data.md).

**Records it follows:** [0070](../../decisions/0070-mvp-scope-and-first-source-licences.md) (the MVP: every pilot topic real, "No sample data is shown publicly", line 34; Neon is a new recipient, line 90), [0061](../../decisions/0061-pilot-data-pipeline-postcodes-and-walking-times.md) and its design [`2026-11-20-stage-5b-data-design.md`](2026-11-20-stage-5b-data-design.md) (editions, `_current` views, the postcode outcomes, the state file), [0062](../../decisions/0062-database-packages-and-test-database.md) (psycopg, SQLAlchemy, Alembic, the PostGIS test database), [0046](../../decisions/0046-public-area-check-first.md) (postcode only; searched postcodes never reach a log), [0063](../../decisions/0063-pilot-privacy-and-anonymous-chat-first.md), [0069](../../decisions/0069-legitimate-interest-assessments-first-notice.md) (Assessment 2, the area check; "Revisit when … Neon is a new recipient", line 56), [0014](../../decisions/0014-privacy-and-data-protection.md), [0029](../../decisions/0029-external-services.md) (Live, Cached, Fallback, Unavailable); register lines FE-38 (counts from `vestagraph_area`), DA-14 (each fact at its level), DA-18, DA-20 (gap labels carry no distance), FE-105, FE-106, FE-107, SE-12 (the check opens at go-live), BE-50 (Report a problem). Issues: [#490](https://github.com/olaheavy-dev/vestagraph-platform/issues/490) (no search distance, council-wide rent or place name), [#349](https://github.com/olaheavy-dev/vestagraph-platform/issues/349) (no source identifiers), [#335](https://github.com/olaheavy-dev/vestagraph-platform/issues/335) (energy certificate register; not part of this design, see Non-goals).

## Intent and why
Today `POST /api/area-check` answers only the bundled sample postcodes. `load_area_data` reads three fixture files once at start-up (`packages/vestagraph-api/src/vestagraph_api/area.py:53`), `check_postcode` matches the typed text against the sample postcodes (`area.py:132`, `vestagraph_area/area_check.py`), and the records are echoed from `postcode-area.json` (`area.py:144`). The MVP needs every pilot topic on real data, with no sample data shown publicly (0070). The pipeline (batch 2) will put each source's checked edition behind a `<source>_current` view in Neon. This design joins the two: a typed postcode is looked up in our own copy of the ONS Postcode Directory (ONSPD), each topic reads its `_current` view, the rows become records in today's shape, and `vestagraph_area` works out every figure, as it does now.

**Success:** the API answers any English postcode from the live editions, with the same response shape the web app already reads (plus the fields #490 and #349 ask for); every gap, late source and failed source reads as such and never as zero or a clean result; the typed postcode reaches only Neon, as a bound query parameter, and no log; the sample files stay for the tests and the generator but are never shown publicly; and the founder has approved the privacy changes before the check opens.

## Goals
1. **Data contract first:** the response keeps today's shape; additions are listed and justified below.
2. **One read path:** postcode, then ONSPD, then each topic's query, then records, then `vestagraph_area`.
3. **Honest gaps (rule 7):** missing, late and failed sources each have one defined record status and label (0029).
4. **About the data and `/healthz/data`** come from the licence register and the pipeline's state file, never from a database query per request.
5. **Privacy:** what Neon receives, logs and keeps is stated and tested; 0069 and the Privacy notice change first, as a founder merge.
6. **Fits the shared 4 GB server:** the API keeps its 128 MB limit (`deploy/compose.yml:27`).
7. **Phased:** each batch switches on the topics whose sources are live; nothing opens publicly before the last batch.

## Non-goals
- Building the pipeline, its sources or Neon (batch 2 and the batch 3 founder task).
- The map layers, City Explorer's own pages and the energy certificate lookup (batches 6 and 7, 0070). The energy certificate lookup stays a live call with its own design (#335 is its open check).
- The area tools for ChatGPT and Claude (after the MVP, 0070); they will reuse the same read package.
- Address-level lookup (0046: postcode only).
- Precomputing results for every postcode (see Approaches).

## Anti-goals (a failure even if it works)
- A topic whose source is missing, late or broken shown as zero, empty, "none" or a clean result.
- A figure worked out in SQL, PostGIS or the web app instead of `vestagraph_area` (rule 2).
- The typed postcode written into a log, an exception message, a SQL statement's text, or any outside service other than Neon.
- Sample (synthetic) records answering a real postcode, or shown on a public page after go-live (0070).
- A source whose register record is not `cleared` read by the API.
- The API reading Neon for `/healthz/data` or About the data, so outside checks keep Neon awake.

## Constraints
- **The API container has 128 MB** (`deploy/compose.yml:27`), on a 4 GB server shared with another project and, later, Dagster (0068's memory table).
- **Neon** (London, Launch plan, 0.25 compute units to start, 0060 and 0067) scales a compute to zero "after 5 minutes" of inactivity and reactivates "within a few hundred milliseconds" (Neon, [Scale to Zero](https://neon.com/docs/introduction/scale-to-zero), read 8 Dec 2026). On the Launch plan this can be disabled (Neon, [Plans](https://neon.com/docs/introduction/plans), read 8 Dec 2026). *Added by the design review (8 Dec 2026):* Neon's [Compute lifecycle](https://neon.com/docs/introduction/compute-lifecycle) page (read 8 Dec 2026) says the timer counts "no active queries", that truly inactive connections "are closed" when the compute suspends (session state such as prepared statements is lost), that waking "generally takes a few hundred milliseconds" and may take "slightly longer" after 7 idle days, and that "Postgres memory buffers are cold after a compute wakes up", so early queries can be slower. An idle open connection therefore does not keep Neon awake, but the pool must check a connection before handing it out (psycopg_pool's `check=ConnectionPool.check_connection`; "By default no check is made", [psycopg pool API](https://www.psycopg.org/psycopg3/docs/api/pool.html), read 8 Dec 2026), or the first check after every sleep gets a dead connection.
- **Packages:** only those already approved: psycopg 3 with `binary` and `pool`, SQLAlchemy 2, Alembic (0062). No new package is needed.
- **Import rules** (`pyproject.toml:124` onwards): the area, engine and generator packages never import the API; the API never imports the generator.
- **The postcode never leaves our systems** except to Neon, which is our database processor (0061: "searches never leave our systems"; 0070 line 90).

## The data contract (decided first)

### What stays the same
- **The request:** `POST /api/area-check` with `{"postcode": "<text>"}` in the body, never the address (0046). Closed with 503 "Not available yet" until `AREA_CHECK_OPEN` (SE-12).
- **The `found` answer:** `state`, `postcode`, `nation`, `result` and `records`, exactly as today (`area.py`, `Found`). `result` is one entry of `area-result.json`'s `postcodes` list, made by `vestagraph_area.area_check.postcode_result`. Each record keeps the shape of `postcodeAreaItem` in `packages/fixtures/schema/postcode-area.schema.json`: `id`, `postcode`, `topic`, `subtype`, `status`, `label`, `level`, `coverage`, `doesNotEstablish`, `link`, `note`, `value`, `source`. The value shapes (`transportStopValue`, `crimeValue` and the others) do not change.
- **Record ids** keep the pattern `POSTCODE-AREA-TOPIC-N` (for example `NB1-4XY-AREA-SCHOOL-1`), because the result's `distances`, `nearbyPlaces` and `priorities` and the web app refer to records by id. *Agent's call:* `N` is given in a fixed order (nearest first, then the source's own identifier), so the same postcode and editions always give the same ids.
- **`source` on a real record:** `origin` `official-dataset`, `synthetic` `false`, `label` the register record's `name`, `date` the edition's publisher date (`area.editions.publisher_date`), `citationUrl` the register's `sourceUrl`. The schema already allows all of these (`common.schema.json`, `$defs/source`).

Keeping the shape means the web app's result page, compare, share and printout need no change to read a real answer, and the sample path and the database path can be compared field by field in tests.

### What changes, and why
All additions are new optional fields or new answer states, so today's web app keeps working while they are built. Each becomes required in the API's own response model once the database path fills it.

| Change | Where | Why |
|---|---|---|
| New answer state `retired`, with `retiredOn` (year and month, as ONSPD records it) and no postcode echo beyond what was typed | `AreaCheckResponse` in `area.py`; `openapi.json` | The approved data design says "a retired postcode says it was retired and when" (5b data design, line 117). Today a retired postcode could only read as "We couldn't find that postcode", which is untrue. |
| `notCovered.nation` gains `crown-dependency` (Channel Islands, Isle of Man) | `NotCovered` in `area.py` | The same line 117: GY, JE and IM show "not yet covered", keyed on ONSPD's country code. Today's enum has only Wales, Scotland and Northern Ireland (`area.py:89`). |
| A malformed postcode returns **422** "not a postcode" (no value echoed) | `area.py` | The group B plan: "a malformed one is 'not a postcode', never 'unknown'" (plan line 39). The web app already blocks malformed input before sending (AREA-04), so this is a backstop. |
| `found.place`: `{ "name": <text or null>, "council": { "code", "name" } or null }` | `Found` | #490: "a real postcode's header shows the postcode and 'England' only", and the page takes the council from local-authority records. ONSPD gives every postcode its council code. The place name follows founder question 3. |
| `found.sources`: one entry per source the answer used, `{ "sourceId", "provenance": "cached" or "unavailable", "editionDate", "confirmedOn", "freshness": "fresh" or "late" }` | `Found` | 0029: every outside value "carries a provenance label", which "the data contract … keep[s]" even though the page shows no status word (FE-33, status file 14 Nov 2026). Today the label exists only in prose. |
| Record fields `sourceId` (the register id, for example `police-uk-crime`) and `sourceRecordId` (the source's own public identifier: a school URN, a NaPTAN code, a flood warning area code; absent where the source has none) | `postcodeAreaItem` | #349: Report a problem counts a fact by the source's own identifier, "never Vestagraph's record id (which holds the postcode)". |
| `result.searchDistances`: `[{ "recordId", "metres", "display" }]` for every `no-record-in-source` record of a place topic | `generated-area-result.schema.json`, `postcode_result` | #490 and TOPIC-09: the gap reads "No supermarket found within <the search distance> in this source". DA-20 keeps distances out of labels; this gives the page the distance, worked out by `display_distance`, so nothing is typed. |
| `result.councilRent`: the council-wide rent caption for the postcode's council, or a gap | `generated-area-result.schema.json`, `postcode_result` | #490 and TOPIC-33, TOPIC-34: the rent line waits because the answer carries no council-wide rent. The caption is worked out by `vestagraph_area.captions`, as `council-result.json` is today. |

The generator writes the same new result fields into `area-result.json` from the sample data, so the sample path and the database path stay one contract. `make generate` regenerates `openapi.json`, `contract_schemas.json` and the web app's types.

### What a real record is made of
The `_current` views hold tidied **inputs** only (5b data design, line 92). The read path turns them into records like this:

| Record field | Comes from |
|---|---|
| `status` | the rules in "Missing, late and failed sources" |
| `label` | the place's own name from the source (stop, school, planning reference); for area figures, the wording file (below) |
| `level` | the topic's level, as DA-14 and today's sample records set it: `from-postcode-centre` (stops, schools, places), `radius` 1609.344 m (crime), `radius` 500 m (sold prices, planning), `postcode` (flood risk, broadband), `neighbourhood` with the LSOA name (deprivation, connectivity, green space, air quality as the sample has it), `grid-square` 1000 m (radon), `local-authority` with the council name (council tax, affordability, council rent). Where a publisher's real unit differs from the sample's (for example air quality), the source's ticket records the real unit and the level follows it, never the other way round. |
| `coverage`, `doesNotEstablish`, `distanceMethod`, `walkingMethod`, gap labels | **a new reference file**, `packages/fixtures/reference/area-record-wording.json`, one entry per record topic, schema-checked. *Agent's call:* the first version copies today's sample wording without "(synthetic)", and the founder's copy review approves it (text users see). Wording is never typed in code. |
| `value` inputs (names, codes, dates, counts as published) | the view's columns, unchanged |
| `value.distanceMetres` | **worked out by `vestagraph_area`** from the postcode's point and the place's point (new function, below); never from PostGIS |
| `value.walkingMinutes` | **worked out by `vestagraph_area`** from Valhalla's stored seconds (batch 5; DA-18 treats the seconds as the sourced input) |
| `crimeValue.counts` | **worked out by `vestagraph_area`**: the view gives each crime's category and point within the search; the package counts by category and leaves out a category with none (the schema's "at least 1", rule 7) |
| `source` | the register record and the edition, as above |

### New calculations in `vestagraph_area` (rule 2; test first)
1. `straight_line_metres(a: GridPoint, b: GridPoint) -> int`: the distance between two British National Grid points (easting and northing in whole metres), rounded to the nearest metre, halves away from zero, using whole-number arithmetic (`math.isqrt` with an exact rounding check, so no `float`). Worked examples in the tests: (0,0)→(120,0) = 120; (0,0)→(3,4) = 5; (0,0)→(1,1) = 1 (√2 ≈ 1.414); (0,0)→(1,2) = 2 (√5 ≈ 2.236). *Agent's call:* grid distance is used because ONSPD, NaPTAN and GIAS publish grid references; the limit (the grid's scale error) is stated on About the data, citing Ordnance Survey's guide to coordinate systems for its size (the builder reads and quotes it).
2. `crime_counts(points, categories) -> list[CategoryCount]`: counts by the published category, in a fixed order, with no zero entries.
2a. *Added by the design review:* `within(a: GridPoint, b: GridPoint, limit_metres: Fraction) -> bool`, comparing the **squared** distance with the squared limit exactly. Whether a place or a crime is inside a search limit is never decided from the rounded metres: a crime at (1138, 1138) from the postcode's point is √2,590,088 = 1,609.375… m, which rounds to 1,609 m, yet it is outside 1 mile (1,609.344² = 2,589,988.11…), so a rounded comparison would count it.
3. `search_distances(records, limits) -> list[...]`: for each `no-record-in-source` place record, the topic's search limit and its `display_distance`. The limits stay in `vestagraph_area` as constants beside `SEARCH_LIMIT_METRES` (`priorities.py:30`).
4. Batch 5: `walking_minutes(seconds) -> int`, with its rounding rule decided then (test first, worked examples).

Sources published only in latitude and longitude (OpenStreetMap, Planning Data) are converted to grid references once, by the pipeline at tidy time, and the method is recorded in the edition (*agent's call*). A coordinate is never shown, so this is an input conversion, not a shown figure; the builder confirms which transformation PostGIS uses in the test image and in Neon and records its stated accuracy.

## The read path

```
typed text
  → normalise_postcode            (" nb1  4xy " → "NB1 4XY"; malformed → 422)
  → lookup in ons_postcode_directory_current (one query, postcode as a bound parameter)
       unknown        → {state: notFound}
       retired        → {state: retired, retiredOn}
       Wales/Scotland → {state: notCovered, nation}
       BT             → {state: notCovered, nation: northern-ireland}   (no NI rows loaded)
       GY/JE/IM       → {state: notCovered, nation: crown-dependency}   (by ONSPD's country code)
       database error → 503 "Couldn't load" (AREA-19: Try again)
       found          → point (easting, northing), quality marker, LSOA, council and other area codes
  → for each topic, its query against that source's _current view
       (inputs only; selection by key or "within the search limit")
  → rows → records in today's shape (wording file, register, edition dates)
  → vestagraph_area: distances, crime counts, search distances, council rent caption,
       then postcode_result (glance, topics, priorities, nearby places)
  → {state: found, postcode, nation: england, place, sources, result, records}
```

**Postcode lookup.** The group B plan's `normalise_postcode` and `lookup_postcode` (plan Task 7, built in B2-6) are reused as they are, including their rule that a database error raises `PostcodeLookupFailed("postcode lookup failed")` with neither `__cause__` nor `__context__` set. *Agent's call:* they move into a new small read package (below), so the API never imports the pipeline (which carries boto3, githubkit and the adapters). **For B2-6:** write `postcodes.py` importing only the standard library, psycopg and SQLAlchemy, so the move in batch 3 is a file move.

**A new read package, `packages/vestagraph-area-read`** (*agent's call*). It holds the postcode lookup, one query module per topic, the record builder and two stores behind one interface:

```python
class AreaStore(Protocol):
    def check(self, typed: str) -> AreaAnswer: ...   # notFound | retired | notCovered | found
```

- `SampleAreaStore`: today's behaviour, from the fixture files (moved out of `area.py`).
- `DatabaseAreaStore`: the read path above.

It imports `vestagraph_area` (for every figure) and nothing from the API, the generator or the pipeline; import-linter gets a contract for each. The pipeline may import it (for the lookup), never the other way round.

**Each topic's query.** One module per record topic, each a function `fetch(conn, place: PostcodePlace) -> list[Row]`, reading only `area.<source>_current`. Keyed topics select by the postcode or an area code (flood risk and broadband by postcode; deprivation, connectivity, green space by LSOA; council tax, affordability, council rent by council code; radon by grid square). Place topics select rows whose grid point is within the topic's search limit (a box on easting and northing, then the exact distance from `vestagraph_area`), nearest 10 per category for the places a card shows (FE-19). SQL only selects; it never returns a figure that is shown.

**One consistent snapshot.** *Agent's call:* every query for one request runs in one read-only transaction at `REPEATABLE READ`, so a source switching live mid-request (one transaction that repoints its view, 5b design) cannot mix two editions in one answer.

*Design review note (8 Dec 2026), two limits the builder must handle:* (1) PostgreSQL says "Internal access to the system catalogs is not done using the isolation level of the current transaction … newly created database objects such as tables are visible to concurrent Repeatable Read … transactions, even though the rows they contain are not" ([PostgreSQL, MVCC caveats](https://www.postgresql.org/docs/current/mvcc-caveats.html), read 8 Dec 2026). A view repointed after the snapshot was taken is read with its **new** definition, and its new edition table can look empty, which would show as `no-record-in-source` (rule 7). So each topic reads the live edition number from `area.editions` inside the snapshot and checks that the view answers for that edition (for example, the view exposes its edition number as a column); a mismatch makes that topic `source-failed`, never a gap. (2) A statement timeout or a missing view raises an error, and an error aborts the whole PostgreSQL transaction, so every later topic would fail too. Each topic's query runs inside its own `SAVEPOINT`, rolled back on error (the snapshot is kept), with `SET LOCAL statement_timeout` set to the smaller of 2 seconds and what is left of the 5-second request budget.

**Registry and priorities.** `pilot-topics.json` and `sample-priorities.json` stay bundled reference data, read once at start-up, as today.

## Missing, late and failed sources (rule 7, 0029)

| What happened | Record status | Provenance (0029) | What the page says (approved wording) |
|---|---|---|---|
| Source live and within its allowed age; rows found | `recorded` | Cached, with `confirmedOn` | the fact |
| Live and within age; nothing within the search limit, or no row for a keyed area | `no-record-in-source` | Cached | the gap label plus the search distance (TOPIC-09, DA-20); counts as found (FE-38) |
| Live but older than its allowed age (`late` in the state file) | `stale`, value kept | Cached, `freshness: late` | the fact, looking the same as a current one; About the data shows the date of the data we hold (FE-33 as amended, "Dates only, no notes" and "No exceptions"; the approved states board "Stale source (FE-33)": "the fact on the result is unchanged"; the web app already reads `stale` this way, `frontend/src/lib/area/summaries.ts:41`). The `stale` status and `freshness: late` stay in the data contract for the area tools and the chat (FE-33). *Corrected by the design review: an earlier draft said the value is "marked as out of date" on the page, which contradicts FE-33.* |
| The last run failed but the live edition is within age (`failing`) | `recorded` | Cached | the fact (the live edition is still the checked one; the founder gets the alert) |
| No live edition, no `_current` view, register not `cleared`, or the topic's query failed or timed out | `source-failed`, no value | Unavailable | "Not known right now" with "We don't hold a current copy of this source" (AREA-07); the other topics still show |
| The postcode's point is outside what the source covers | `not-covered`, no value | — | "Not yet covered" |
| The postcode lookup itself cannot run (Neon down) | no answer | — | 503, which the web app shows as "Couldn't load this · Try again" (AREA-19), never "We couldn't find that postcode" |

There is no **Live** value (the area check makes no live outside calls) and no **Fallback** (0029 allows only a named alternative source, and none is named). A keyed source with no row for a valid area is also counted in an anonymous daily counter per source (no postcode, no area code), which 0014 allows ("how often a source has no data"), so the founder can see a source with holes.

## About the data and `/healthz/data`

- **The pipeline's state file** (group B Task 5, `write_state_file`) today holds each source's id and `fresh`, `late` or `failing`. *Agent's call:* it also holds each live edition's number, publisher date and last-confirmed date. None of these is personal data. The API reads the file (path in a new setting, `DATA_STATE_FILE`) when it changes, never Neon.
- **`GET /healthz/data`** returns only source ids and states, as 0061 says. Absent or unreadable file: 503 with "state file missing", so the uptime check alerts.
- **`GET /api/about-the-data`** (new, open while the check is closed, no input): one row per `cleared` register record: name, publisher, link, licence and its link, attribution, restrictions, the edition's publisher date, last confirmed, and freshness. It reads the register (bundled with the API) and the state file. The response is cacheable for an hour.
- **The About the data page** (FE-106) reads that endpoint on the server side and revalidates hourly, instead of the bundled fixtures. The `SourceRegister` type already in `frontend/src/lib/about-data.ts` was shaped for this. The "Sample data" label goes, and FE-107's rule ("Sample label, no link … until the licence register") is met: the stamp shows the register's name and link.
- **The result's source stamps** use `found.sources` and the register name, with the official link (FE-33).

## Privacy
**What Neon receives:** the normalised postcode, once per check, as a bound parameter of the lookup query (`WHERE postcode = $1`); then derived area codes and a grid point for the topic queries. It receives no IP address (the API never has one: Caddy removes it, 0069 Assessment 1), no time zone, no cookie and nothing else about the visitor. The connection comes from our server only, over TLS.

**What is logged:** nothing with the postcode.
- Our side: SQLAlchemy engines with `hide_parameters=True` (group B plan, line 23); psycopg errors caught and replaced as above; structlog never given the request body (today's rule, `area.py` docstring); the access log keeps the route, status and time only (0069 Assessment 3).
- Neon's side, from Neon's own page (Neon, [Metrics and logs](https://neon.com/docs/reference/metrics-logs), read 8 Dec 2026): "Statement logging is off by default. Query text isn't logged (`log_statement` is `none`), slow queries aren't logged (`log_min_duration_statement` is `-1`)", and "`log_min_error_statement` … `panic`: The SQL statement that caused an error isn't included". Neon warns that slow-query lines "include the full statement text, including any literal values". *Agent's call:* we never turn on slow-query logging, because PostgreSQL then also logs **bound parameters** in full by default ("`-1` (the default) allows bind parameters to be logged in full", `log_parameter_max_length`, which "affects log messages printed as a result of … `log_min_duration_statement`"; [PostgreSQL, Error Reporting and Logging](https://www.postgresql.org/docs/current/runtime-config-logging.html), read 8 Dec 2026), so a bound postcode would be logged too (error messages carry no parameters by default: `log_parameter_max_length_on_error` is `0`); the postcode is never a literal in SQL text (bound parameters only, tested); the builder reads Neon's "Monitor query performance" page and confirms whether it keeps parameter values, and stops and asks if it does.

**What is kept:** nothing. No table is written by a check. Neon's 7-day restore history (0060) holds no search because no search is written.

**Records and notice, before switch-on (founder merge):**
1. A new decision record that amends 0069's Assessment 2 (0069 asks for this: "Revisit when … the database is created (group B: Neon is a new recipient)"): Neon added as a recipient of the typed postcode, its location (AWS London, 0067), the transfer basis read from Neon's own data processing agreement, the facts above, and the outcome. The founder confirms which Neon terms the account is under (question 4).
2. The Privacy notice: the area check's section names Neon (the D3 design noted "Neon is not created yet … group B's pull request adds it", `2026-12-05-privacy-notice-and-about-data-design.md:104`).
3. Both merge before `AREA_DATA_SOURCE=database` is set on the live server, and the check stays closed until go-live (SE-12).

## Performance on the shared server
- **Memory:** the API holds no data in memory beyond the registry and priorities (a few KB); one answer is tens to a few hundred records. A connection pool (psycopg-pool, approved) with `min_size=0` and `max_size=3` (*agent's call*), so no idle connection is held. The builder confirms on Neon's pages whether an idle open connection stops scale-to-zero, and sets the pool's idle timeout under 5 minutes if it does.
- **Limits:** a statement timeout per query (*agent's call:* 2 seconds) and a whole-request budget (5 seconds). A topic whose query times out becomes `source-failed`; the rest still show. A lookup timeout is the 503. At most 3 checks run at once (the pool size); a fourth waits up to 1 second, then gets the 503. Cloudflare's per-IP limit on `/api/` stays the outer guard (0069).
- **Queries:** about 1 lookup plus one per record topic (about 19 today, `postcode-area.schema.json`'s topic list), in one transaction on one connection. The pipeline creates the indexes each edition table needs when it loads it (postcode primary key; area-code keys; easting and northing), named in each source's ticket.
- **Neon's sleep:** with the default 5-minute scale-to-zero, the first check after a quiet spell waits for the compute to start, which Neon describes as "a few hundred milliseconds" (above). Founder question 2 decides whether to keep that.
- **Measured, not guessed:** in batch 3, a script (founder's PC or the server, never CI) times 200 checks of real postcodes against Neon, warm and after a sleep, and records the medians and the 95th percentile in `docs/reviews/`. *Agent's call:* the target is under 1 second for a warm check; if it misses, the agent comes back with options before batch 4.

## The sample data: kept for tests, removed from public use
- A new setting `AREA_DATA_SOURCE` (`sample` or `database`): `sample` by default locally and in tests, `database` on the live server from batch 3. The API refuses to start in production when `AREA_CHECK_OPEN` is on and `AREA_DATA_SOURCE` is `sample` (a settings check, tested), so sample answers can never reach the public.
- The sample files stay: the generator still makes `area-result.json` and the other generated files from them; the Gherkin specifications, Vitest and the Playwright tests still use them (the end-to-end tests run the API with `sample`).
- **The web app** answers the sample postcodes from its bundled copy today (FE-105, `frontend/src/lib/area/check.ts`). In the last batch, before go-live, that path and "Try a sample" leave the public pages (0070: "the samples removed, then `AREA_CHECK_OPEN`"); what replaces them is founder question 5. The tests keep a sample-only build flag or API mocks (*agent's call:* API mocks in Playwright, so the public build carries no sample data at all; a test checks the client bundle holds no sample postcode).

## Report a problem with real data (BE-50, #349)
Today the accepted reports are an index built from the sample postcodes (`report_store.py`, `build_index`). With real data, the index becomes: every `cleared` register id, every counted topic that source serves, and every council code in the live ONSPD edition (read once per edition from the state file's list, not per request). A fact's `recordId` in a report is its `sourceRecordId` (#349), checked only for shape, never against a postcode. REPORT-21's sample count (`SYNTHETIC-FWA-001`) is pointed at a real record's identifier in the test fixtures.

## Testing (no live services in the merge gate, 0029)
- **Unit, test first:** each new `vestagraph_area` function with worked examples that show their working (rule 2's test exception), through the `test-first` skill.
- **PostGIS fixture (B2-1):** a test helper creates small synthetic editions through the pipeline's own load and switch functions, so the views are made the way production makes them. Every topic query and builder has tests: rows found, none within the limit, a key with no row, a missing view, a timeout (`statement_timeout` set very low), a late source in the state file.
- **Parity test:** synthetic database rows whose grid points give exactly today's sample distances (for example a stop 120 m east of `NB1 4XY`'s point), seeded from the sample records. The database path's answer for `NB1 4XY`, `NB7 1RR` and `NB9 9ZZ` must equal the sample path's, field by field, apart from `source` and the new fields. This proves the record builder keeps today's shape.
- **Contract tests:** every database-path answer validates against `RECORD_SCHEMA` and `RESULT_SCHEMA` (`vestagraph_api.contract_schemas`) and `openapi.json`.
- **Privacy tests:** the postcode is absent from captured logs, from the text of every SQL statement sent (a connection wrapper records statement texts), from exception messages and from `__cause__` and `__context__`, for every outcome.
- **One test per lookup outcome** (found, Wales, Scotland, Northern Ireland, crown dependency, retired, unknown, not a postcode, database error), at the API level.
- **Gherkin:** new scenarios for the retired postcode, the crown dependency card, a late source and the search distance (TOPIC-09 switched on), written with each task.
- **Outside the merge gate:** a nightly smoke check against Neon only if the founder wants one later; the batch 3 timing script runs by hand.

## Rollout across batches (0070)
| Batch | What the area check gains | Public? |
|---|---|---|
| 2 (now) | This design. B2-6 writes the lookup so it can move (above). | No |
| 3 | The contract changes; the read package; `straight_line_metres`, `crime_counts`, `search_distances`; the wording file; `DatabaseAreaStore` with ONSPD and the batch 2 sources (flood risk by postcode, crime, connectivity, deprivation, council tax, affordability, private rents); every other topic `source-failed`; the setting and its production guard; Neon created and first loaded (founder); timing measured. The live server switches to `database` only after the privacy record and notice (founder merge) are merged. | No (closed, SE-12) |
| 4 | The place sources' queries (stops, schools, inspections, school demand, everyday places, planning, sold prices, broadband, air quality, radon, green space); `GET /api/about-the-data` and the page from the register; `/healthz/data`; Report a problem's index from the register; place name and council (#490). | No |
| 5 | Walking times and bus departures in the records; `walking_minutes`. | No |
| Last | Samples off the public pages; the production guard on; the launch blockers of 0061; then `AREA_CHECK_OPEN` at go-live (SE-12). | Yes |

## Approaches considered
**Where the figures are worked out.**
- **At request time, in `vestagraph_area` (chosen):** one code path for the sample and the database; nothing stored per postcode; a fix to a calculation applies at once.
- **Precomputed by the pipeline for every postcode:** fast reads, but every English postcode (counted when ONSPD is loaded at B2-6) × about 19 topics to store and refresh on every edition, against Neon's storage price (0060), and a second path to keep in step. The 5b design allows it ("either when asked or precomputed"); not needed at the pilot's traffic.

**Where the postcode lookup runs.**
- **In Neon, with the topic data (chosen):** one database, one edition model, ONSPD loaded once.
- **A copy on the server (a local file the API reads):** would keep the postcode itself from Neon, but the topic queries still send Neon the postcode's point and area codes, which locate the same few homes; so Neon stays a recipient of location data either way, and the copy adds a second store and a second edition switch on a small server.

**How the API reaches the code.**
- **A small read package (chosen):** the API stays free of the pipeline's packages; one place for the read logic the area tools will reuse.
- **The API imports the pipeline:** no new package, but the API image would carry the adapters and their packages.

## Left to the builder
The read package's internal layout; each topic's exact SQL; the wording file's schema details; the state file's exact field names; how `retiredOn` is formatted from ONSPD's field (confirmed on the ONS user guide for the edition in use, as Task 7 already asks); the transformation PostGIS uses for latitude and longitude; the pool's idle timeout; the anonymous no-row counter's name.

## Questions for the founder
Window 1 (two questions), window 2 (three questions). The design follows each recommended option.

**Question 1. Approve this design?**
What is decided: how the area check reads real data, as written above (the response keeps its shape with the listed additions; each figure still comes from `vestagraph_area`; gaps, late and failed sources each read as such; the privacy changes merge before switch-on; the rollout over batches 3 to the last).
- **Approve (Recommended):** the batch 3 tasks start from the plan. Why: it reuses everything already built and approved (the response shape, `vestagraph_area`, the pipeline's views) and adds only what #490 and #349 ask for.
- **Approve with changes:** tell me what to change; I update the design and ask again.
- **Not yet:** the read path waits; batch 3 does Neon and the scheduler only.

**Question 2. Should Neon go to sleep between searches?**
Why it matters: Neon stops its compute after 5 minutes with no queries and starts again on the next one, which Neon says takes "a few hundred milliseconds". Sleeping saves money; staying awake makes every search equally quick.
- **Keep the 5-minute sleep (Recommended):** the first search after a quiet spell is a little slower; you pay only for the minutes in use. Why: at the pilot's traffic the database is idle most of the day, and the pipeline's runs already wake it (0061 choice 10, "Trim the wake-ups").
- **Sleep after 1 hour instead:** fewer slow first searches; pays for up to an hour of compute after each burst of use.
- **Never sleep:** always quick. Cost, worked out from 0060's price: 0.25 compute units × 730 hours a month = 182.5 compute-unit hours × $0.106 = about $19.35 a month for compute alone, before storage, which brings it close to the $25 Neon alert (0060). *(Design review, 8 Dec 2026: an earlier draft added "Neon also asks for a manual weekly restart when it never sleeps"; Neon's Scale to Zero and Compute lifecycle pages, read 8 Dec 2026, do not say this, so it is withdrawn. The founder's answer did not depend on it.)*

**Question 3. What place name does a real postcode's header show? (#490)**
Why it matters: today a real postcode's header shows only the postcode and "England". The sample shows a town name ("Northbridge (synthetic)").
- **The council's name (Recommended):** for example "Sheffield". It comes from the postcode directory's council code and the code-to-name list for councils (ONS's user guide says "Lookup files linking these codes to statutory area names are included with the ONSPD, in the 'Documents' folder", [ONSPD User Guide, February 2025](https://www.ons.gov.uk/file?uri=%2Faboutus%2Ftransparencyandgovernance%2Ffreedomofinformationfoi%2Fukpostcodesandcorrespondinglocalauthorityfebruary2025%2Fonspduserguidefeb2025.pdf), read 8 Dec 2026; the builder confirms it for the edition in use; if not, the council-names file of the same publisher, ONS, under the same licence check); no new topic source. The header already links "About <council>" to City Explorer (AREA-48).
- **The ward's name:** more local, from the directory's ward code and the same kind of names list; ward names are less familiar and change with boundary reviews.
- **A town or village name from a new source:** the most natural, but needs a new source and its own licence decision (for example a place-names dataset), so it waits for that decision.
- **Postcode and "England" only (as now):** nothing to build; the header says less.

**Question 4. Which Neon terms is the account under?**
Why it matters: the Privacy notice and the updated assessment must name the basis on which Neon receives typed postcodes and any transfer outside the UK, as 0069 did for Cloudflare and DigitalOcean.
- **Neon's standard data processing agreement, part of its terms (Recommended):** I read Neon's published agreement when Neon is created, quote its transfer clauses in the new record, and you confirm in that pull request. Why: it is how 0069 handled Cloudflare and DigitalOcean.
- **A signed agreement:** if you have signed one separately, I record that instead; tell me where it is.

**Question 5. What replaces "Try a sample" when the sample data comes off the public pages?**
Why it matters: 0070 says "No sample data is shown publicly", so the "Try a sample" button and the sample postcodes (FE-105), and the landing's example result, go before go-live.
- **Remove "Try a sample"; the landing's example becomes a figure-free illustration (Recommended):** nothing invented, nothing to keep up to date, no real address implied. The postcode box stays first.
- **A real example postcode of a public place you choose (for example a town hall):** answered live like any search, so it always shows real, dated facts; the chosen place is named publicly and its facts change with each edition.
- **Keep the sample, labelled "Sample data":** the quickest, but it changes 0070's "No sample data is shown publicly", so it needs a new decision.

## Founder answers (8 Dec 2026, prompt window)
- **Question 2, Neon sleep:** "Keep the 5-minute sleep (Recommended)".
- **Question 3, place name:** "The council's name (Recommended)".
- **Question 4, Neon terms:** "Neon's standard DPA (Recommended)".
- **Question 5, samples:** "Remove; illustration instead (Recommended)".
- **Question 1, approving this design:** asked after the design review.
