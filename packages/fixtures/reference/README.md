# Reference data

Real official data, unlike the invented files in `data/`. Each table lives in one JSON file checked by the schema of the same name in `../schema/` (`make validate`), and names its source URL and effective date (AGENTS.md rule 3). These are words for codes, not tax, legal, tenancy or privacy rules.

## `energy-code-tables.json` (DA-09, energy certificate by certificate number)

Words for the codes in an energy certificate record: `propertyType`, `builtForm` and `improvement` (the register's `improvement_number`). **Partial** (`"partial": true`): until the build stage it holds only the codes the sample certificates in `data/energy-certificates.json` use; the full tables for every schema in scope come with the page's build. A code with no entry must show "Not on this certificate", never the raw code (design 2026-11-18).

| Table | Source | Effective date |
|---|---|---|
| `propertyType`, `builtForm` | `PropertyTypeCode` and `SAP-BuiltFormCode` in `SAP-Domains.xsd` of RdSAP-Schema-21.0.1, in the energy certificate register's published schemas (MHCLG `epb-data-warehouse` repository, pinned to commit `d7adc11`) | as published (the file states none); checked 18 Nov 2026 |
| `improvement` | the England and Wales (`EAW`) block of `ExternalDefinitions.xml` of RdSAP-Schema-21.0.1, `Improvement-Summary` (language 1, English), same repository and commit | revision 8.1, dated 3 Jun 2025; checked 18 Nov 2026 |

- Words are copied as published, except that a non-breaking space is written as an ordinary space.
- Code meanings can vary between schema versions ([codes API documentation](https://get-energy-performance-data.communities.gov.uk/api-technical-documentation/codes-info)); these tables come from RdSAP 21.0.1 only. The sample certificates on older schemas (B, C, D and H on RdSAP 17.0, 17.1 and 20.0.0) are decoded with these tables, which assumes the codes did not change between versions; that assumption is checked at stage 5b. The one sample on an older SAP schema (G) holds no property type or built form code.
- The register's own codes endpoint needs a bearer token, so the tables come from the published schema files, which are the register's definitions of these codes. Licence: Open Government Licence v3.0, as for the register's open data.
- The `validity` source line is a legal rule line, not a code table. Its `effectiveDate` (9 Jan 2013) is the commencement date; regulation 9 is as amended up to 6 Apr 2016, checked 19 Nov 2026. Both limbs of paragraph (2) are applied: (a) ten years from the registration date, and (b) no newer certificate since entered, so a replaced or cancelled certificate shows no validity date.

## `source-register.json` (DA-05, decisions 0061 and 0070)

The source licence register: one record per data source, checked by `schema/source-register.schema.json`. The pipeline makes a source live only when its record is `cleared`; only the founder sets that (0061), so a `cleared` record must carry the decision that cleared it and the founder's words (`statusDecision`).

- **Statuses come only from decisions 0061 and 0070 (DA-38, DA-39).** The 13 sources 0070 cleared, the walking times built from OpenStreetMap, and BODS, the DfT connectivity metric, flood zones and noise (0061) are `cleared`. The five sources 0070 cleared on condition are `open` with the condition in `statusDecision.condition`; each becomes `cleared` only when the agent records the publisher's address, the date read and the quoted licence line in `licenceEvidence` (empty until then). Every other source is `open` with no decision.
- **Licence names, attribution lines and publisher pages are copied from [`docs/references/data-sources.md`](../../../docs/references/data-sources.md) and the research it cites.** `licenceReadOn` is the date that research read the page, not a fresh read; before a source's first live load the agent reads the publisher's page again and stops and asks if it differs (0070). A `null` means the research recorded nothing; notes say what is still to confirm.
- `recordTopics` lists the topics of `data/record-sources.json` the source supplies; a test checks every topic has exactly one record.
- `cadence` is the publisher's update rate as the research records it (`unknown` where it records none, to be read from the publisher's page at the source's adapter ticket), and `allowedAge` follows it: the founder's decision of 8 Dec 2026, DA-40 (daily 3 days, weekly 10, monthly 45, quarterly 120, twice-yearly 240, yearly 400). `featureSwitch` is `source:<id>`, one per source, so a source that is not cleared switches off only its own facts (DA-40). `bigSource`, `emptyIsValid` and `rowChangeLimit` are still the agent's proposals for the founder's review, not publisher statements. `tableSchema` (a Frictionless Table Schema subset) is `null` until the source's adapter is built.

## `area-record-wording.json` (batch 3, R2; founder's copy review at the end of the batch)

The fixed words a real area record carries, one entry per record topic of `schema/postcode-area.schema.json` (checked by `schema/area-record-wording.schema.json`): `coverage`, `doesNotEstablish`, `level` (without the per-place area name), `distanceMethod` and `walkingMethod` where the topic has them, `gapLabels` keyed by gap status (only labels that name no place), and `doesNotEstablishBySubtype` (amenity places of worship). This is wording, not a data table: no rule, and no figure except each level's radius, which is the sample's own and is checked against `PLACE_SEARCH_LIMITS` in `vestagraph_area` (`test_place_search_limits_radius_topics_equal_the_wording_files_level_radius`). Until the copy review changes it, each entry equals the sample wording in `data/postcode-area.json` without "(synthetic)", except crime (below). A test checks every topic has an entry and none contains "synthetic".

**Copy-review list (all words here are unreviewed; none is approved):**

- Every entry is the sample wording carried over, not yet reviewed as wording for real records.
- **Crime `doesNotEstablish`, draft:** adds "locations are approximate" to the sample sentence. Source: police.uk [About](https://data.police.uk/about/) says crime locations "always represent the approximate location of a crime — not the exact place that it happened", read 11 Dec 2026.
- **Crime `unlocatedNote`, draft (DA-42, #552, founder 11 Dec 2026):** "This police force publishes some crimes without a location, so this count may be lower than the real figure." Shown only when a force's share of crimes with no location is 1% or more (R6). The page above lists "the number of crimes that have been uploaded with no location" among its checks; it does not say how many.
- **`recordedLabel`, drafts (batch 3 R6):** the fixed part of a recorded record's label for the seven batch 2 topics, taken from the sample labels without "(synthetic)"; the read path adds ", " and the area's name or the data month. Transport connectivity reads "score", not "position": DfT publishes a score from 0 to 100, not a rank.
- **New gap labels, drafts (batch 3 R6):** every gap status the seven batch 2 topics can give (crime, flood risk, deprivation, connectivity, council tax, affordability, council rent), and place-free gap labels for bus departures, school demand and amenities, whose sample gap labels name a stop, a school or a subtype (R2 review). The crime "no record" label carries no distance (DA-20). The "failed lookup" lines follow the sample's pattern.
- **"Lookup failed" labels for topics with no module yet, drafts (batch 3 R7; review M3):** transport stop, school, school inspection, sold prices, nearby places, planning, green space, air quality, school places, bus departures and broadband each got a `source-failed` label such as "Transport stop lookup failed; not known right now". For these topics no lookup ran: the source is not loaded until batch 4, so every real postcode reads it. The copy review should choose a wording that does not claim a failure (for example "Not known right now"). Each `doesNotEstablish` line follows the sample's pattern ("A failed lookup does not mean ...").
- **Neighbourhood name on a record with no module (batch 3 R7; review M7):** the topics with no module yet that have a neighbourhood level (green space, air quality) carry the LSOA's published name from the deprivation record. When that name is not known, the record schema still needs a name, so the LSOA's own code (for example `E01012345`) stands in. The copy review should decide whether a code is acceptable there, or whether those gap records should use a level that needs no name.
- **Crime `doesNotEstablish`, BTP sentence, draft (DA-44, founder 11 Dec 2026):** "The count does not include crimes on the railway recorded by British Transport Police." The read path leaves British Transport Police rows out every month (it has no police force area, so a missing month cannot be detected).
- **Crime note with two forces:** the note says "This police force"; a search can touch two forces. The record lists each touched force (`value.forces`) with whether its share reaches 1%, so the page can name the force; the wording may need a plural form.

## `police-force-areas.json` (batch 3 R6; design "Crime: forces missing a month")

ONS police force area codes (the `PFA` ONSPD gives each postcode) to police.uk force ids (the force names in the crime archive's file names), checked by `schema/police-force-areas.schema.json`. The crime topic uses it to learn which forces its 1-mile search touches, and so whether every one of them supplied the month.

| List | Source | Read |
|---|---|---|
| ONS codes and names | Open Geography Portal, "Police Force Areas (December 2023) Names and Codes in the UK" (`PFA_DEC_2023_UK_NC`), the year ONSPD's `PFA23CD` column uses | 11 Dec 2026 |
| police.uk ids and names | `https://data.police.uk/api/forces` (44 forces) | 11 Dec 2026 |

- **Match rule:** a row is matched when exactly one police.uk name is the ONS name followed by one space and "Police", "Constabulary", "Service" or "Police Service" (letter case ignored). 42 of the 43 England and Wales rows match by it (the Metropolitan Police is "Metropolitan Police Service", id `metropolitan`).
- **Confirmed by hand, with a note on the row:** `E23000034`, ONS "London, City of", is police.uk `city-of-london`, "City of London Police". The names differ only in form; the City of London's police force area is policed by the City of London Police. Confirmed from both lists, read 11 Dec 2026 (controller ruling on R6). All 43 England and Wales codes are mapped.
- Left out on purpose: Scotland (`S23000009`; police.uk publishes no street files for it), Northern Ireland (its postcodes are not loaded) and the two placeholder rows. The British Transport Police has no police force area. A crime search near the Scottish border touches Scottish postcodes, so it reads "Not known right now" rather than a count that leaves Scotland out.
