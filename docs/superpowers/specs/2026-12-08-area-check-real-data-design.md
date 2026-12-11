# The area check reads real data (B2-9, #527): design

**Date:** 8 Dec 2026. **Size:** a project (about 20 pull requests across batches 3 to the last batch). **Status:** proposed, for the founder's approval in a prompt window (the issue's acceptance criterion). Questions 2 to 5 and the "too new" postcode wording are answered (8 Dec 2026, "Founder answers" at the end); question 1, approving this version, is open. Revised on 8 Dec 2026 after a fresh-context design review (its fixes are marked "after the design review"). Every other choice is marked *agent's call* and can be changed. A builder check was done by the agent reading the document as its builder (not a separate reviewer); a fresh-context review is part of the pull request's pre-push review. **Plan:** [`2026-12-08-area-check-real-data.md`](../plans/2026-12-08-area-check-real-data.md).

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
| A malformed postcode returns **422** "not a postcode" (no value echoed) | `area.py` | The group B plan: "a malformed one is 'not a postcode', never 'unknown'" (plan line 39). *Revised after the design review:* "malformed" means exactly what FE-90 says for the landing box: upper-case, remove white space, put one space before the last three characters when 5 to 7 remain, then match the official pattern (register FE-90). The API and the web app use the same rule, so a postcode the box accepts is never refused by the API. The web app shows a 422 as AREA-04's inline message under the "Postcode" field. |
| New answer state `noLocation` (no postcode echo beyond what was typed) | `AreaCheckResponse` | *Added after the design review.* ONSPD gives some postcodes no usable point: positional quality indicator 9 is "no grid reference available", and 6 is "postcode sector mean, (mainly PO Boxes)" ([ONSPD User Guide, February 2025](https://www.ons.gov.uk/file?uri=%2Faboutus%2Ftransparencyandgovernance%2Ffreedomofinformationfoi%2Fukpostcodesandcorrespondinglocalauthorityfebruary2025%2Fonspduserguidefeb2025.pdf), field `OSGRDIND`, read 8 Dec 2026). The same guide says most area fields "will otherwise be blank for postcodes with no grid reference". A sector mean can be far from the postcode, so every distance, radius and nearby place measured from it would be wrong. *Agent's call:* both answer `noLocation` (a card, no topics), never a `found` answer with invented gaps. These are mainly PO Boxes, not homes. The card's words go to the copy review and its board to the founder (plan task B1). |
| A postcode not in our list (`notFound`) keeps its state; the page's words change | the web app and AREA-05 | Founder, 8 Dec 2026 (prompt window): "Say it may be too new (Recommended)", for example "We don't know this postcode yet. New postcodes can take a few months to reach the list we use"; exact words in the copy review. The 5b data design already said "new postcodes can take up to a quarter to appear" (line 117). |
| A Neon outage during the lookup returns **503** with a new problem type, `https://vestagraph.com/problems/postcode-lookup-unavailable` | `area.py`, `problems.py` | *Added after the design review.* AREA-28 already describes this state: "the page says the postcode lookup service isn't responding and that nothing is wrong with the postcode, offers 'Try again'". A network failure or our API being down stays AREA-19 ("Couldn't load this · Try again"). The closed check keeps its own 503 ("Not available yet"). |
| `found.place`: `{ "name": <text or null>, "council": { "code", "name" } or null }` | `Found` | #490: "a real postcode's header shows the postcode and 'England' only", and the page takes the council from local-authority records. ONSPD gives every postcode its council code. The place name is the council's name (founder, question 3: "The council's name (Recommended)"), from ONSPD's `OSLAUA` and its names list. |
| `found.sources`: one entry per source the answer used, `{ "sourceId", "provenance": "cached" or "unavailable", "editionDate", "confirmedOn", "freshness": "fresh" or "late" }` | `Found` | 0029: every outside value "carries a provenance label", which "the data contract … keep[s]" even though the page shows no status word (FE-33, status file 14 Nov 2026). Today the label exists only in prose. |
| Record fields `sourceId` (the register id, for example `police-uk-crime`) and `sourceRecordId` (the source's own public identifier: a school URN, a NaPTAN code, a flood warning area code; absent where the source has none) | `postcodeAreaItem` | #349: Report a problem counts a fact by the source's own identifier, "never Vestagraph's record id (which holds the postcode)". |
| `result.searchDistances`: `[{ "recordId", "metres", "display" }]` for every `no-record-in-source` record of a place topic | `generated-area-result.schema.json`, `postcode_result` | #490 and TOPIC-09: the gap reads "No supermarket found within <the search distance> in this source". DA-20 keeps distances out of labels; this gives the page the distance, worked out by `display_distance`, so nothing is typed. |
| `result.councilRent`: the council-wide rent caption for the postcode's council, or a gap | `generated-area-result.schema.json`, `postcode_result` | #490 and TOPIC-33, TOPIC-34: the rent line waits because the answer carries no council-wide rent. The caption is worked out by `vestagraph_area.captions`, as `council-result.json` is today. |
| `result.crossesBorder`: `true` when the place search reaches into Wales or Scotland, else `false` | `generated-area-result.schema.json`, `postcode_result` | *Added after the design review.* AREA-32 ("a notice says the search reaches into another nation, that places beyond the border may be missing from this search (B9)") and AREA-35 ("no topic reads as a clean result because of the border"), drawn on the approved states board "Search crossing the border (B9)". Decided by `vestagraph_area` from ONSPD inputs (see "Border crossing"). The sample path writes `false` for every sample postcode. |

**What the sample path writes for the new `found` fields** (*agent's call*, so the two paths stay one contract): `place.name` is the sample postcode's `placeName` from `postcode-area.json`; `place.council` is the council named by its `council-rent` record (`councilCode`, and the council's `name` in `council-area.json`), or `null` when it has none; `sources` has one entry per source the records use, keyed by `record-sources.json`, with `provenance: "cached"`, `editionDate` the records' `source.date`, and `confirmedOn` and `freshness` `null` (samples are never fetched, so neither is known; `null` never reads as "fresh"). The sample path never answers `retired`, `noLocation` or the lookup 503.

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
2b. *Added after the design review:* every search limit is decided with `within()`, never with rounded metres: the crime mile, the 500 m sold-price and planning radii, the 5 km place search (`SEARCH_LIMIT_METRES`), the forces a crime search touches and the border check. SQL boxes only narrow the rows read.
2c. *Added after the design review:* `crosses_border(point, other_nation_points, limit) -> bool` (see "Border crossing").
3. `search_distances(records, limits) -> list[...]`: for each `no-record-in-source` place record, the topic's search limit and its `display_distance`. The limits stay in `vestagraph_area` as constants beside `SEARCH_LIMIT_METRES` (`priorities.py:30`).
4. Batch 5: `walking_minutes(seconds) -> int`, with its rounding rule decided then (test first, worked examples).

Sources published only in latitude and longitude (OpenStreetMap, Planning Data) are converted to grid references once, by the pipeline at tidy time, and the method is recorded in the edition (*agent's call*). A coordinate is never shown, so this is an input conversion, not a shown figure; the builder confirms which transformation PostGIS uses in the test image and in Neon and records its stated accuracy.

## The read path

```
typed text
  → normalise_postcode            (" nb1  4xy " → "NB1 4XY"; malformed → 422)
  → lookup in ons_postcode_directory_current (one query, postcode as a bound parameter)
       unknown        → {state: notFound}            ("too new" wording, founder 8 Dec 2026)
       retired        → {state: retired, retiredOn}  (DOTERM set and not older than DOINTR)
       Wales/Scotland → {state: notCovered, nation}
       BT             → {state: notCovered, nation: northern-ireland}   (no NI rows loaded)
       GY/JE/IM       → {state: notCovered, nation: crown-dependency}   (by ONSPD's country code)
       quality 6 or 9, or no point → {state: noLocation}   (England only)
       database error → 503 postcode-lookup-unavailable (AREA-28: Try again)
       found          → point (easting, northing), quality marker, LSOA21/LSOA11/LSOA01,
                        council (OSLAUA, as at the preceding May), PFA and other area codes
  → border inputs: any live non-England postcode point inside the largest search box
  → for each topic, in its own SAVEPOINT with its own time limit:
       check the view answers for the live edition read inside the snapshot,
       then its query against that source's _current view
       (inputs only; selection by key or a box, then within() in vestagraph_area)
  → rows → records in today's shape (wording file, register, edition dates)
  → vestagraph_area: within(), distances, crime counts, search distances,
       crosses-border, council rent caption,
       then postcode_result (glance, topics, priorities, nearby places)
  → {state: found, postcode, nation: england, place, sources, result, records}
```

*Order changed, 9 Dec 2026 (B2-6 review).* The nation is now checked before no-location (retired stays first), so a Welsh, Scottish or crown dependency postcode answers not covered whatever its `OSGRDIND`. Founder's answer in the prompt window: "Nation first (Recommended)". A `CTRY` code the load's schema does not allow, met at lookup, is a lookup failure (503), never "unknown".


**Postcode lookup.** The group B plan's `normalise_postcode` and `lookup_postcode` (plan Task 7, built in B2-6) are reused as they are, including their rule that a database error raises `PostcodeLookupFailed("postcode lookup failed")` with neither `__cause__` nor `__context__` set. *Agent's call:* they move into a new small read package (below), so the API never imports the pipeline (which carries boto3, githubkit and the adapters). **For B2-6:** write `postcodes.py` importing only the standard library, psycopg and SQLAlchemy, so the move in batch 3 is a file move.

*Revised after the design review*, the lookup's rules, from the ONSPD User Guide (February 2025, read 8 Dec 2026; the builder re-reads the guide for the edition loaded):
- **Retired:** `DOTERM` is "if present, the most recent occurrence of the postcode's date of termination, otherwise: null = 'live' postcode", and `DOINTR` is "the most recent occurrence of the postcode's date of introduction". A postcode is `retired` only when `DOTERM` is set **and** is not older than `DOINTR`; a postcode brought back into use after its termination answers as live. `retiredOn` is `DOTERM`'s year and month.
- **Crown dependencies:** keyed on `CTRY`: "L93000001 = Channel Islands; M83000003 = Isle of Man".
- **No usable point:** `OSGRDIND` 9 or 6 answers `noLocation` (contract table above).
- **The areas are "as at the preceding May":** the guide says ONSPD "relates postcodes … to administrative and electoral areas as at the preceding May". A source keyed on a council code from another year can therefore hold codes ONSPD does not (see "Joining each topic to the postcode").
- **The parameter is text:** the normalised postcode is bound as text and compared with a text column of the same form (`PCDS`, the postcode with one space), with no cast or function on either side, so the unique index on `pcds` is used and no expression holds the value. *Note, 11 Dec 2026 (#535): the table has no primary key; the load makes a unique index on `pcds` instead, and `EXPLAIN` shows an index scan through the `_current` view.*

**A new read package, `packages/vestagraph-area-read`** (*agent's call*). It holds the postcode lookup, one query module per topic, the record builder and two stores behind one interface:

```python
class AreaStore(Protocol):
    def check(self, typed: str) -> AreaAnswer: ...   # notFound | retired | notCovered | found
```

- `SampleAreaStore`: today's behaviour, from the fixture files (moved out of `area.py`).
- `DatabaseAreaStore`: the read path above.

It imports `vestagraph_area` (for every figure) and nothing from the API, the generator or the pipeline; import-linter gets a contract for each. The pipeline may import it (for the lookup), never the other way round.

**Each topic's query.** One module per record topic, each a function `fetch(conn, place: PostcodePlace) -> list[Row]`, reading only `area.<source>_current`. Keyed topics select by the postcode or an area code (flood risk and broadband by postcode; deprivation, connectivity, green space by LSOA; council tax, affordability, council rent by council code; radon by grid square). Place topics select rows whose grid point is within the topic's search limit (a box on easting and northing, then the exact distance from `vestagraph_area`), nearest 10 per category for the places a card shows (FE-19). SQL only selects; it never returns a figure that is shown.

### Joining each topic to the postcode, and its coverage
*Added after the design review.* A topic must never say "no record" when the real reason is that our codes and the source's codes do not match, or that the source does not cover the place. So every topic module declares three things, and the topic's ticket names them from the publisher's own file (the cells marked "ticket" are checked there; nothing here is assumed about a source's format):

1. **The join:** the ONSPD field it joins on.
2. **Its coverage test:** how the read path knows the source covers this postcode, from data the pipeline stores with the edition (for example the list of councils or forces present in it).
3. **Its key check:** for a keyed topic, whether the postcode's code exists in the edition at all.

The outcome rule, the same for every topic:
- the postcode's code is **unknown to the edition** (for example a council code from a different year's boundaries) → `source-failed`, and the anonymous no-data counter for that source goes up by one;
- the place is **outside the source's coverage** → `not-covered`;
- **covered, code known, and nothing found** → `no-record-in-source`, the only case that reads as a gap in the source.

| Record topic | Joins on | Coverage test | Ticket must confirm |
|---|---|---|---|
| `flood-risk-postcode`, `broadband-coverage` | `PCDS` (the postcode) | the source's nations; England for flood | whether the file lists postcodes with no properties at risk (so "no row" means "none at risk") or leaves them out (then a missing postcode is `no-record-in-source`, never "none"). *Answered for flood, 9 Dec 2026 (ticket B2-7a, read from the Environment Agency's download): the file lists only postcodes in areas at risk, and postcodes with no property in any category appear only in a starred form (for example a sector followed by `*`), which never matches a real postcode. So a postcode absent from the file is `no-record-in-source`, never "none at risk". Broadband is still to confirm at its own ticket.* |
| `deprivation-rank`, `transport-connectivity`, `green-space` | the LSOA field matching the publisher's census year: `LSOA21`, `LSOA11` or `LSOA01` (all three are in ONSPD) | the codes present in the edition | which LSOA year the file uses; for IoD 2025 and the DfT metric, read from the file, not assumed. *Answered 11 Dec 2026 (B2-8, read from the files): IoD 2025 uses 2021 LSOAs (header "LSOA code (2021)"), so join on `LSOA21`; the DfT metric's key column is `LSOA21CD`, so also `LSOA21`. Green space is still to confirm at its own ticket.* |
| `air-quality` | the publisher's unit (the sample uses `neighbourhood`; Defra's background maps are gridded, to confirm) | the grid's extent | the unit and how the postcode's point maps to it |
| `radon` | the 1 km grid square holding the postcode's point | the atlas's extent | the square's reference form |
| `council-tax`, `affordability`, `council-rent` | `OSLAUA` (council, "as at the preceding May") | the council codes present in the edition | the publisher's code year; a council reorganised since then has a code ONSPD's May list may not match, which is the "unknown code" case above, never a gap. *11 Dec 2026 (B2-8): not confirmed for council tax, affordability or private rents; the three files state no code year in the columns the adapters read, and none is guessed. The batch 3 read path ticket, in its first test against a real edition, checks the codes against ONSPD's `OSLAUA` and records the year here. For comparison, IoD 2025 carries council codes with 2024 boundaries (header "Local Authority District code (2024)"); it is not joined by council.* |
| `crime` | the postcode's point; forces by `PFA` | the forces that supplied the month (see "Crime: forces missing a month") | see that section |
| `planning` | the postcode's point | **the councils that publish applications to Planning Data**, by organisation, stored with the edition; a postcode whose council (`OSLAUA`) is not among them is `not-covered`, never "no applications nearby" | how the dataset names the publishing organisation and maps it to a council code |
| `sold-price` | the sale's postcode, placed at that postcode's ONSPD point | England and Wales | that Price Paid carries the postcode; DA-13 still applies |
| `transport-stop`, `school`, `school-inspection`, `school-demand`, `amenity`, `bus-departures` | the place's own grid point | England (the sources' nations) | the grid columns; school demand's join to the school (URN) |

### Crime: forces missing a month
*Added after the design review, from police.uk's own pages (read 8 Dec 2026).* The police.uk changelog lists forces that did not supply a month, for example "Crime data not provided for October 2026. The force will provide a data refresh as soon as possible" (British Transport Police) and "Crime data not provided for September 2026" (Cumbria Constabulary), and under Known Issues for Greater Manchester Police: "Currently no crime, outcome or stop and search data is available" ([police.uk changelog](https://data.police.uk/changelog/)). The About page says such issues are "In most cases … temporary and fixed in the following month's publication", that crime locations "always represent the approximate location of a crime", replaced "with the co-ordinates of the map point", and "If the nearest map point is more than 20km away, the co-ordinates are zeroed out" ([police.uk About](https://data.police.uk/about/)). The API's `crimes-street-dates` method lists a force list per month for stop and search only, not for crime ([police.uk API](https://data.police.uk/docs/method/crimes-street-dates/)).

So a missing force would make a 1-mile count look lower than it is, which rule 7 forbids. The design:
- **The pipeline stores, with each crime edition, the set of forces whose crime data the month contains.** *Open check for the crime ticket (B2-7b):* confirm from the monthly archive (`https://data.police.uk/data/archive/[year]-[month].zip`, police.uk About) how the files are split by force, and so how "this force supplied this month" can be read from the download itself. If it cannot be read reliably from the file, the ticket stops and asks; the changelog is prose and is not parsed.
  - *Settled by B2-7b, 9 Dec 2026 (read from data.police.uk/data/, /about/ and /data/archive/, and from the central directory of `archive/2026-10.zip`, listed by ranged requests):* the archive is one ZIP of the last 36 months, with a folder per month and, for each force that supplied the month, `<month>/<month>-<force>-street.csv` (and `-outcomes.csv`, `-stop-and-search.csv`). A force that did not supply a month has no street file: October 2026 has 41, with none for Greater Manchester, Nottinghamshire, South Wales or the British Transport Police. So the forces of an edition are read from the file names; the adapter writes the force into every row, and the set is `SELECT DISTINCT force`. A street file with no crime would hide its force, so the adapter refuses it. Still open for the read ticket: whether a force can supply a file with only part of its month (the publisher says nothing).
- **The forces a search touches:** the distinct `PFA` codes of live ONSPD postcodes whose points are `within()` the crime limit of the postcode's point (from ONSPD alone, no new boundary source), mapped to police.uk force ids by a small reference file, `police-force-areas.json` (*open check:* ONS `E23`/`W15` codes to police.uk ids, built from both publishers' own lists, each row with its source).
  - *Settled by B2-7b, 9 Dec 2026:* the ONS list is the Open Geography Portal's "Police Force Areas (Dec 2016) Names and Codes in the United Kingdom" (service `Police_Force_Areas_Dec_2016_Names_and_Codes_in_the_United_Kingdom_2022`, queried 9 Dec 2026): 39 `E23` codes, 4 `W15` codes, and Scotland, Northern Ireland and two placeholder rows. police.uk's list is `https://data.police.uk/api/forces` (44 ids, queried 9 Dec 2026), and its ids are the force names in the archive's file names. The 43 England and Wales rows match the police.uk ids by name with only one difference to write by hand: ONS "Metropolitan Police" is police.uk `metropolitan`. Other names differ only in case and spaces ("Devon and Cornwall" is `devon-and-cornwall`, "Dyfed-Powys" is `dyfed-powys`). Northern Ireland and the British Transport Police have no `E23` or `W15` code, so a postcode never touches them. The read ticket builds `police-force-areas.json` from these two lists, each row with its source.
- **If any force the search touches is missing from the month**, the crime topic is `source-failed` ("Not known right now"), not a lower count. If every touched force is present, the count is `recorded`.
- **Crimes with zeroed co-ordinates** cannot be placed, so they are never counted; the crime wording's "does not establish" line says counts are of approximate locations (copy review).

### Border crossing (AREA-32, AREA-35)
*Added after the design review.* The board "Search crossing the border (B9)" and AREA-32 show a notice when the search reaches into another nation. The read path's first query after the lookup also selects any live ONSPD postcode whose `CTRY` is Wales or Scotland and whose point lies inside a box around the postcode's point as wide as the largest place search limit (`SEARCH_LIMIT_METRES`, 5,000 m). `vestagraph_area.crosses_border(point, points, limit)` then decides with `within()`, so the box only selects inputs and the decision is the package's. Topics stay England-only (rule 6); a topic with nothing found near the border still reads as `no-record-in-source` with its search distance, never "none exist" (AREA-35), and the page adds AREA-32's notice when `result.crossesBorder` is true. A postcode point is a centre, not a boundary, so a search that reaches a few metres over the border with no postcode there will not be flagged; this limit goes on About the data (copy review).

**One consistent snapshot, one topic at a time** (*revised after the design review; the rules in the next two paragraphs are the design, not notes*):
1. Every query for one request runs in one read-only transaction at `REPEATABLE READ`.
2. **The live edition is read inside the snapshot.** The first statement reads each source's `live` edition number from `area.editions`. Every `_current` view exposes its edition number as a column (a pipeline requirement: the view is `SELECT <n> AS edition, * FROM area.<source>_e<n>`; the switch already recreates the view, 5b design). Each topic's query also selects that column and checks it equals the number read at the start. **A mismatch, or a view that returns no edition at all because its new table looks empty, makes that topic `source-failed`, never `no-record-in-source`.** For keyed topics with no row, the check is a separate `SELECT edition FROM area.<source>_current LIMIT 1` in the same savepoint, so "no row for this key" is only believed when the view proves it is the expected edition.
3. **Each topic runs inside its own `SAVEPOINT`**, with `SET LOCAL statement_timeout` set to the smaller of 2 seconds and the time left in the 5-second request budget (recomputed before each topic). On any database error (a timeout, a missing view, an edition mismatch raised as an error) the savepoint is rolled back, the snapshot is kept, that topic becomes `source-failed`, and the next topic runs. When the budget is used up, every remaining topic is `source-failed` without a query.

*Why (design review, 8 Dec 2026):* PostgreSQL says "Internal access to the system catalogs is not done using the isolation level of the current transaction … newly created database objects such as tables are visible to concurrent Repeatable Read … transactions, even though the rows they contain are not" ([PostgreSQL, MVCC caveats](https://www.postgresql.org/docs/current/mvcc-caveats.html), read 8 Dec 2026), so a view repointed after the snapshot began is read with its new definition and its new table can look empty. And an error aborts the whole PostgreSQL transaction, so without savepoints one failed topic would fail every topic after it.

**Registry and priorities.** `pilot-topics.json` and `sample-priorities.json` stay bundled reference data, read once at start-up, as today.

## Missing, late and failed sources (rule 7, 0029)

| What happened | Record status | Provenance (0029) | What the page says (approved wording) |
|---|---|---|---|
| Source live and within its allowed age; rows found | `recorded` | Cached, with `confirmedOn` | the fact |
| Live and within age; nothing within the search limit, or no row for a keyed area | `no-record-in-source` | Cached | the gap label plus the search distance (TOPIC-09, DA-20); counts as found (FE-38) |
| Live but older than its allowed age, **worked out per request** from the edition's last-confirmed date and the register's `allowedAge` (not taken from the state file's word, which can be hours old) | `stale`, value kept | Cached, `freshness: late` | the fact, looking the same as a current one; About the data shows the date of the data we hold (FE-33 as amended, "Dates only, no notes" and "No exceptions"; the approved states board "Stale source (FE-33)": "the fact on the result is unchanged"; the web app already reads `stale` this way, `frontend/src/lib/area/summaries.ts:41`). The `stale` status and `freshness: late` stay in the data contract for the area tools and the chat (FE-33). *Corrected by the design review: an earlier draft said the value is "marked as out of date" on the page, which contradicts FE-33.* |
| Live but older than its allowed age, and nothing within the search limit (or no row for a keyed area) | `no-record-in-source`, no value (a `stale` record needs a value, `postcode-area.schema.json`) | Cached, `freshness: late` in `found.sources` | the gap label plus the search distance, as for a current source; the lateness shows only where dates show (About the data), as for any late source (FE-33 as amended). Codex review of #528, 8 Dec 2026 |
| The last run failed but the live edition is within age (`failing`) | `recorded` | Cached | the fact (the live edition is still the checked one; the founder gets the alert) |
| No live edition, no `_current` view, register not `cleared`, an edition mismatch, the postcode's code unknown to the edition, a force missing from the crime month, or the topic's query failed or timed out | `source-failed`, no value | Unavailable |
| The state file is missing or unreadable (so no source can be shown as confirmed) | every topic `source-failed`, no value | Unavailable | as the row above, for every topic; `/healthz/data` answers 503 so the founder is alerted | "Not known right now" with "We don't hold a current copy of this source" (AREA-07); the other topics still show |
| The postcode's point is outside what the source covers | `not-covered`, no value | — | "Not yet covered" |
| The postcode lookup itself cannot run (Neon down, no free connection, or the connect timeout) | no answer | — | 503 `postcode-lookup-unavailable`, which the web app shows as AREA-28 (the postcode lookup isn't responding, nothing is wrong with the postcode, "Try again"), never "We couldn't find that postcode" |

There is no **Live** value (the area check makes no live outside calls) and no **Fallback** (0029 allows only a named alternative source, and none is named). 0029's label rule follows: every shown value is **Cached** ("with when it was fetched": `confirmedOn`); a Cached value past its refresh period is **stale**; a missing one is **Unavailable**.

**The anonymous no-data counter** (0014 allows "how often a source has no data"): one integer per day, source and reason (`unknown-code` or `force-missing`), with no postcode, area code or time finer than the day. *Agent's call:* it lives in the API's memory and a finished day's counts are written to the API's log, exactly as Report a problem's counts are today (0069 Assessment 3), so a check still writes nothing to Neon.

## About the data and `/healthz/data`

- **The pipeline's state file** (group B Task 5, `write_state_file`) today holds each source's id and `fresh`, `late` or `failing`. *Agent's call:* it also holds each live edition's number, publisher date and last-confirmed date. None of these is personal data. The API reads the file (path in a new setting, `DATA_STATE_FILE`) when it changes, never Neon.
- **`GET /healthz/data`** returns only source ids and states, as 0061 says. Absent or unreadable file: 503 with "state file missing", so the uptime check alerts.
- **`GET /api/about-the-data`** (new, open while the check is closed, no input): one row per `cleared` register record: name, publisher, link, licence and its link, attribution, restrictions, the edition's publisher date, last confirmed, and freshness. It reads the register (bundled with the API) and the state file. The response is cacheable for an hour.
- **The About the data page** (FE-106) reads that endpoint on the server side and revalidates hourly, instead of the bundled fixtures. The `SourceRegister` type already in `frontend/src/lib/about-data.ts` was shaped for this. The "Sample data" label goes, and FE-107's rule ("Sample label, no link … until the licence register") is met: the stamp shows the register's name and link.
- **The result's source stamps** use `found.sources` and the register name, with the official link (FE-33).

## Privacy
**What Neon receives:** the normalised postcode, once per check, as a bound parameter of the lookup query (`WHERE postcode = $1`); then derived area codes and a grid point for the topic queries. It receives no IP address (the API never has one: Caddy removes it, 0069 Assessment 1), no time zone, no cookie and nothing else about the visitor. The connection comes from our server only, over TLS.

**A separate read-only database role for the API** (*added after the design review*): `vestagraph_area_reader`, granted `USAGE` on schema `area` and `SELECT` on the `_current` views and `area.editions` only, with `default_transaction_read_only = on` set on the role. It cannot read the `personal` schema (0058) or write anything. Its connection string is a SOPS secret mounted as a file, as the other secrets are (`settings.py`, `/run/secrets`), never in the environment or the repository. The pipeline keeps its own role. The role is created by an Alembic migration (no password in it; the founder sets the password in Neon and SOPS).

**What is logged:** nothing with the postcode.
- Our side: SQLAlchemy engines with `hide_parameters=True` (group B plan, line 23); psycopg errors caught and replaced as above; structlog never given the request body (today's rule, `area.py` docstring); the access log keeps the route, status and time only (0069 Assessment 3).
- Neon's side, from Neon's own page (Neon, [Metrics and logs](https://neon.com/docs/reference/metrics-logs), read 8 Dec 2026): "Statement logging is off by default. Query text isn't logged (`log_statement` is `none`), slow queries aren't logged (`log_min_duration_statement` is `-1`)", and "`log_min_error_statement` … `panic`: The SQL statement that caused an error isn't included". Neon warns that slow-query lines "include the full statement text, including any literal values". *Agent's call:* we never turn on slow-query logging, because PostgreSQL then also logs **bound parameters** in full by default ("`-1` (the default) allows bind parameters to be logged in full", `log_parameter_max_length`, which "affects log messages printed as a result of … `log_min_duration_statement`"; [PostgreSQL, Error Reporting and Logging](https://www.postgresql.org/docs/current/runtime-config-logging.html), read 8 Dec 2026), so a bound postcode would be logged too (error messages carry no parameters by default: `log_parameter_max_length_on_error` is `0`); the postcode is never a literal in SQL text (bound parameters only, tested); the builder reads Neon's "Monitor query performance" page and confirms whether it keeps parameter values, and stops and asks if it does.

**What is kept:** nothing. No table is written by a check. Neon's 7-day restore history (0060) holds no search because no search is written.

**Records and notice, before switch-on (founder merge):**
1. A new decision record that amends 0069's Assessment 2 (0069 asks for this: "Revisit when … the database is created (group B: Neon is a new recipient)") **and 0061's DA-06 line "searches never leave our systems"** (*added after the design review*: with this design the typed postcode reaches Neon, our database processor; the record restates DA-06 as "searches go only to our own database on Neon, never to a postcode service or any other outside party", so no record says something untrue): Neon added as a recipient of the typed postcode, its location (AWS London, 0067), the transfer basis read from Neon's own data processing agreement, the facts above (including where the anonymous no-data counter lives), and the outcome. Founder's answer to question 4: "Neon's standard DPA (Recommended)"; the record quotes the agreement's transfer clauses with the date read.
2. The Privacy notice: the area check's section names Neon (the D3 design noted "Neon is not created yet … group B's pull request adds it", `2026-12-05-privacy-notice-and-about-data-design.md:104`).
3. Both merge before `AREA_DATA_SOURCE=database` is set on the live server, and the check stays closed until go-live (SE-12).

## Performance on the shared server
- **Memory:** the API holds no data in memory beyond the registry and priorities (a few KB); one answer is tens to a few hundred records. Peak memory in the 128 MB container is measured in R10, including the densest central-London postcodes (the most places within 5 km), not guessed.
- **One pool approach** (*revised after the design review*): the API uses one SQLAlchemy engine (Core, 0062) with its own queue pool, so `hide_parameters=True` covers every statement: `create_engine(url, hide_parameters=True, pool_size=3, max_overflow=0, pool_timeout=1, pool_pre_ping=True, connect_args={"connect_timeout": 5})`. `psycopg_pool` is not used by the API. SQLAlchemy's pre-ping "tests connections for liveness upon each checkout" and recycles a dead one ([SQLAlchemy 2.0, Dealing with Disconnects](https://docs.sqlalchemy.org/en/20/core/pooling.html), read 8 Dec 2026), which covers the connections Neon closes when it sleeps (Neon's Compute lifecycle page, above). Two separate limits: **the busy wait** (`pool_timeout`, 1 second for a free connection when 3 checks are running) and **the connect timeout** (5 seconds for a new connection, long enough for Neon to wake). Either failing gives the lookup 503 (AREA-28).
- **No blocking calls inside `async def`** (*added after the design review*): the area-check route becomes a plain `def` function, which FastAPI runs in its thread pool, so a slow database call never blocks the event loop that also answers `/healthz` and the other routes. The `ClosedUntilOpen` guard stays as it is (it wraps the handler FastAPI builds). A test runs a slow check and asserts `/healthz` still answers at once.
- **Limits:** a statement timeout per topic (the smaller of 2 seconds and what is left of the 5-second budget, above). A topic whose query times out becomes `source-failed`; the rest still show. Cloudflare's per-IP limit on `/api/` stays the outer guard (0069).
- **Queries:** about 1 lookup plus one per record topic (about 19 today, `postcode-area.schema.json`'s topic list), in one transaction on one connection. The pipeline creates the indexes each edition table needs when it loads it (postcode primary key; area-code keys; easting and northing), named in each source's ticket.
- **Neon's sleep:** the founder kept the 5-minute sleep (question 2). The first check after a quiet spell waits for the compute to start, which Neon describes as "a few hundred milliseconds", with "cold" memory buffers (above); R10 measures that first check separately.
- **Measured, not guessed:** in batch 3, a script (founder's PC or the server, never CI) times 200 checks of real postcodes against Neon, warm and as the first check after a sleep, records the medians and the 95th percentile, and records the API container's peak memory with the densest central-London postcodes, in `docs/reviews/`. *Agent's call:* the target is under 1 second for a warm check; if it misses, the agent comes back with options before batch 4.

## The sample data: kept for tests, removed from public use
- A new setting `AREA_DATA_SOURCE` (`sample` or `database`): `sample` by default locally and in tests, `database` on the live server from batch 3. **The guard fails closed** (*revised after the design review*): the API refuses to start with `AREA_CHECK_OPEN` on and `AREA_DATA_SOURCE=sample` unless `APP_ENV` is explicitly `local` or `test` (the two non-production values `settings.py` allows). A missing or unexpected `APP_ENV` is treated as production. Tested, so sample answers can never reach the public by a mistyped setting.
- The sample files stay: the generator still makes `area-result.json` and the other generated files from them; the Gherkin specifications, Vitest and the Playwright tests still use them (the end-to-end tests run the API with `sample`).
- **The web app** answers the sample postcodes from its bundled copy today (FE-105, `frontend/src/lib/area/check.ts`). In the last batch, before go-live, that path and "Try a sample" leave the public pages (0070: "the samples removed, then `AREA_CHECK_OPEN`"); founder's answer to question 5: "Remove; illustration instead (Recommended)", a figure-free illustration drawn on a board first (plan task B1). The tests keep a sample-only build flag or API mocks (*agent's call:* API mocks in Playwright, so the public build carries no sample data at all; a test checks the client bundle holds no sample postcode).

## Report a problem with real data (BE-50, #349)
Today the accepted reports are an index built from the sample postcodes (`report_store.py`, `build_index`). With real data, the index becomes: every `cleared` register id, every counted topic that source serves, and every council code in the live ONSPD edition (read once per edition from the state file's list, not per request). A fact's `recordId` in a report is its `sourceRecordId` (#349). *Revised after the design review:* it is **looked up in that source's live edition** (`SELECT 1 FROM area.<source>_current WHERE <source id column> = %s`, through the read-only role), as REPORT-31 and the founder's BE-50 choice "Record exists in our data (Recommended)" require; a shape check alone would accept any made-up identifier. The lookup holds no postcode. A Neon outage gives the report route's existing single refusal, never an accepted count. *Agent's call:* nothing stores record ids between visits (they hold the postcode): the web app's share links and recent postcodes keep postcodes only on the visitor's device by their choice (0014), and F1 adds a test that no record id is written to storage or a link. REPORT-21's sample count (`SYNTHETIC-FWA-001`) is pointed at a real record's identifier in the test fixtures.

## Testing (no live services in the merge gate, 0029)
- **Unit, test first:** each new `vestagraph_area` function with worked examples that show their working (rule 2's test exception), through the `test-first` skill.
- **PostGIS fixture (B2-1):** a test helper creates small synthetic editions through the pipeline's own load and switch functions, so the views are made the way production makes them. Every topic query and builder has tests: rows found, none within the limit, a key with no row, a missing view, a timeout (`statement_timeout` set very low), a late source in the state file.
- **Parity test:** synthetic database rows whose grid points give exactly today's sample distances (for example a stop 120 m east of `NB1 4XY`'s point), seeded from the sample records. The database path's answer for `NB1 4XY`, `NB7 1RR` and `NB9 9ZZ` must equal the sample path's, field by field, apart from `source`, the new fields, `walkingMinutes` and `walkingMethod` (walking times arrive in batch 5), and the wording fields that come from the wording file (`coverage`, `doesNotEstablish`, `distanceMethod`, and labels that carry "(synthetic)"). This proves the record builder keeps today's shape.
- **Contract tests:** every database-path answer validates against `RECORD_SCHEMA` and `RESULT_SCHEMA` (`vestagraph_api.contract_schemas`) and `openapi.json`.
- **Privacy tests:** the postcode is absent from captured logs, from the text of every SQL statement sent (a connection wrapper records statement texts), from exception messages and from `__cause__` and `__context__`, for every outcome.
- **One test per lookup outcome** (found, Wales, Scotland, Northern Ireland, crown dependency, retired, reintroduced after retirement, no grid reference, sector mean, unknown, not a postcode, database error), at the API level.
- **Coverage and joins:** per topic, an unknown code (`source-failed` and the counter), outside coverage (`not-covered`) and covered-but-empty (`no-record-in-source`); crime with a touched force missing from the month; a postcode near the Welsh border (`crossesBorder`).
- **Snapshot and savepoints:** the failing topic runs **first**, and every later topic still answers; an edition switched during the check, including the case where the new table looks empty, gives `source-failed`, never a gap.
- **Accessibility:** every new card and state is checked with axe at 390 and 1440 px, and focus moves to the card's heading when it appears (as the existing result states do).
- **Gherkin:** new scenarios for the retired postcode, the crown dependency card, the no-location card, AREA-05's new "too new" wording, a late source and the search distance (TOPIC-09 switched on), written with each task.
- **Outside the merge gate:** a nightly smoke check against Neon only if the founder wants one later; the batch 3 timing script runs by hand.

## Rollout across batches (0070)
| Batch | What the area check gains | Public? |
|---|---|---|
| 2 (now) | This design. B2-6 writes the lookup so it can move (above). | No |
| 3 | The boards for the new cards and header (founder review, before any UI task); the contract changes; the read package; `within`, `straight_line_metres`, `crime_counts`, `search_distances`, `crosses_border`; the wording file; `DatabaseAreaStore` with ONSPD (all lookup outcomes, the place header with the council's name, the border check) and the batch 2 sources (flood risk by postcode, crime, connectivity, deprivation, council tax, affordability, private rents); every other topic `source-failed`; the state file read per request; the read-only role; the setting and its fail-closed guard; Neon created and first loaded (founder); timing and memory measured. The live server switches to `database` only after the privacy record and notice (founder merge) are merged. | No (closed, SE-12) |
| 4 | The place sources' queries (stops, schools, inspections, school demand, everyday places, planning, sold prices, broadband, air quality, radon, green space); `GET /api/about-the-data` and the page from the register; `/healthz/data`; Report a problem against the live editions. | No |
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
The read package's internal layout; each topic's exact SQL; the wording file's schema details; the state file's exact field names; the transformation PostGIS uses for latitude and longitude; the anonymous counter's name. The checks each topic's ticket must make are in "Joining each topic to the postcode" and "Crime: forces missing a month".

## Questions for the founder
Window 1 (two questions), window 2 (three questions). The design follows each recommended option.

**Question 1. Approve this design?** (*updated after the design review, 8 Dec 2026*)
What is decided: how the area check reads real data, as written above. The response keeps its shape, with the listed additions (retired, no-location and "too new" postcodes, crown dependencies, the council's name in the header, the border notice, the search distance and the council rent line). Each figure still comes from `vestagraph_area`. A topic only says "no record" when the source covers the place, knows its code and found nothing; otherwise it says "Not known right now" or "Not yet covered", and crime says "Not known right now" when a police force near the postcode did not publish that month. One failing topic never stops the others. The typed postcode goes only to our own database (Neon), read-only and never logged; the privacy record and notice merge first, as your merge. The new cards and the landing illustration are drawn as boards for your review before they are built. Rollout over batches 3 to the last.
- **Approve (Recommended):** the batch 3 tasks start from the plan, beginning with the boards. Why: it reuses everything already built and approved (the response shape, `vestagraph_area`, the pipeline's views), adds only what #490, #349 and the review found, and every gap reads honestly (rule 7).
- **Approve with changes:** tell me what to change; I update the design and ask again.
- **Not yet:** the read path waits; batch 3 does Neon and the scheduler only.

*Questions 2 to 5 are answered (see "Founder answers"); kept here as asked.*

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
- **A postcode not in our list:** "Say it may be too new (Recommended)": for example "We don't know this postcode yet. New postcodes can take a few months to reach the list we use"; the exact words go to the copy review. This changes AREA-05's card on the board and the AREA-05 specification (plan task B1 and F1).
- **Question 1, approving this design:** "Approve (Recommended)" (8 Dec 2026, prompt window, asked after the design review's fixes, on this version).
