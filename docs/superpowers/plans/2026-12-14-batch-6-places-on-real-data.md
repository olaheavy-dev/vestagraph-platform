# Batch 6: places on real data (stops and schools)

> **For agentic workers:** this batch plan records the founder's answers, the order and each pull request's acceptance criteria. Work the WW-38 way: build the batch start to finish, one review per pull request, Codex, then merge where the merge rules allow. Builders read `AGENTS.md`, the builder rules in `.superpowers/sdd/2026-12-14-batch-5/builder-rules.md` (still current), and the batch 2 loader plan [`2026-12-11-b2-8-small-sources.md`](2026-12-11-b2-8-small-sources.md) for the loader pattern.

**Goal:** a real postcode's Places panel lists the nearest bus, rail and other stops (NaPTAN) and schools (DfE Get Information about Schools), with the count, the distance bars and each source's attribution, once the first load has run on Neon.

**Decisions (founder, 14 Dec 2026, prompt windows; register lines DA-49 and WW-44):**
- Batch: "Places on real data (Recommended)", over walking times and more area topics.
- OpenStreetMap places (shops, health, parks, places of worship, police): "Next batch (Recommended)". Batch 7 brings the new package (pyosmium), the GitHub Actions job and the share-alike (ODbL) publishing (#133). Until then those categories stay hidden on real postcodes (rule 7: never shown as none).
- Attribution: "OGL's default line (Recommended)": "Contains public sector information licensed under the Open Government Licence v3.0." (read on the licence page, https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/, on 14 Dec 2026), with the source's name and date.
- Stop types: "Bus, coach, rail, tram, metro, ferry (Recommended)": active stops only; no taxi ranks, car parks, airport parts or station entrances (a station counts once).
- Schools: "All schools, incl. independent (Recommended)": open establishments only, each labelled with its type and phase; no further education colleges, universities or children's centres.

**Not in batch 6:** OpenStreetMap places (#133, batch 7), walking times (DA-08, #425), school inspection results (#135, its licence is open), opening hours (#249).

## Pull requests and order

| PR | Contents | Files (main) | Merge |
|---|---|---|---|
| 6P | This plan, register lines DA-49 and WW-44, one status note | `docs/` | Agent (documentation only) |
| 6A | NaPTAN loader (#128) | `packages/vestagraph-pipeline/src/vestagraph_pipeline/sources/naptan_stops.py` and tests | Agent |
| 6B | DfE schools loader (#129), keeping the school URN as the source identifier (#349, schools part) | `.../sources/dfe_schools.py` and tests | Agent |
| 6R | Register records for `naptan-stops` and `dfe-schools`: attribution, Table Schemas, NaPTAN's cadence read from the publisher | `packages/fixtures/reference/source-register.json` | **Founder** ("merge #N"; licence register, as batch 3's R10a) |
| 6C | Area reader: the nearest stops and schools for a real postcode; the area package works out distance, count and bar (the D1 rules) | `packages/vestagraph-area-read/`, `packages/vestagraph-area/` | Agent |
| 6D | The page shows real places with the attribution line; the D2 wording keeps working | `frontend/src/components/area/`, specs | Agent |
| 6E | Follow-ups: the shared loader in lookups and chat (#625), the InnerPage leftovers (#620, #619), the chat distance bars (#638) | `frontend/` (not `components/area/`) | Agent |

**Order:** 6P first. 6A and 6B in parallel worktrees (different files). Then 6R (needs both column lists) alongside 6E. Then 6C, then 6D. At most two builders run at once (sandbox memory). Real-data checks wait for infra's Neon access (infra#218); every test here uses the throwaway PostGIS test database.

## Acceptance criteria

**6A NaPTAN loader**
- Fetches the national CSV download named on the register's source page. Before building, the builder reads the download page and records the exact URL and the publisher's stated update rate; if the page asks for registration or forbids automated download, stop and ask.
- Keeps only active stops of the chosen types. The builder pins the NaPTAN `StopType` codes for bus, coach, rail, tram, metro and ferry (with the official code list as the source, cited in the module docstring) and keeps a station once (its access area or main point, not each entrance).
- Stores the ATCO code (source identifier), common name, stop type, the point as British National Grid easting and northing, and the publisher's modification date. Rows outside England are kept with their nation field (rule 6), not dropped silently.
- Tests: tidy on a small hand-made CSV covering every kept type, an inactive stop, an excluded type (taxi rank), a station with several entrances, a missing coordinate (fails or is skipped as the pattern says, never placed at 0,0, rule 7), and a renamed header (fails closed).

**6B DfE schools loader**
- Fetches GIAS's public daily "all establishment data" download (downloads only; never the website pages or the API, which the acceptable use policy forbids for crawling). If the download route needs anything beyond a plain HTTPS fetch, stop and ask.
- Keeps open establishments of school types only (the builder pins the `TypeOfEstablishment` groups kept and dropped, citing GIAS's code list); keeps URN, name, type, phase, the point (easting, northing), the local authority and the opening date.
- **Privacy:** drops every person-named column (head teacher title, first name, last name and similar). A test proves no such column reaches the table.
- Tests: tidy on a small hand-made CSV with an open primary, an open independent, a special school, a closed school, a further education college, a children's centre, a row with no coordinates, and the person-named columns.

**6R register records**
- Both records get the attribution line above, their Table Schemas (from 6A and 6B's tidy output) and, for NaPTAN, the cadence and allowed age read from the publisher's page (replacing "unknown"); the fixture validator passes. `founderWords` quotes the 14 Dec answers.

**6C area reader**
- For a real postcode, the reader returns the nearest stops and schools within the existing search limit (`SEARCH_LIMIT_METRES`), using a PostGIS spatial index (as crime does). Distances, the places-held count and the bar percentages come from `vestagraph_area` (rule 2), with the D1 rules unchanged.
- A source that is not loaded, not live or stale leaves its category out and hides the count (DA-48 note: "Hide the count"), never "0 places" (rule 7). *23 Dec 2026 (DA-54, #668): for a stale source only, this is replaced: its places stay as `stale` rows and count as held. A source not loaded or not live still leaves its category out and hides the count.*
- Each place carries its source stamp: source name, data date, the attribution line, and its source identifier (URN or ATCO code) for Report a problem (#349).
- Tests: a postcode with places of both kinds; a postcode with none within the limit (says none recorded in this source, not none nearby); one source missing; ties in distance (stable order by identifier); a place exactly at the limit.

**6D page**
- On a real postcode, the Places panel shows stops and schools with kind labels ("Bus stop", "Rail station", "Primary school, academy", and so on, wording from the specs), the distance bars and the attribution under the list. Sample postcodes look unchanged.
- The visible difference between before and after is checked against the board (look follows the board, words follow the specs); nothing existing is dropped.
- Playwright: real-postcode places shown; source missing (category hidden, count hidden); attribution present; 390 px and keyboard.

**6E follow-ups:** each ticket's own acceptance criteria; #638 uses the same rule as the page (DA-48 note).

## End of the batch
- New wording (6C, 6D) goes on the wording review page; the founder's open answers there are applied in one pull request when the founder says the review is done.
- The status file is updated once (WW-42).
- The first load of stops and schools joins the R10 guide's steps, for when infra#218 is done.
