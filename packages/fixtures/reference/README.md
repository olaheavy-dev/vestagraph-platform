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

## `record-sources.json` (BE-50, REPORT-31)

Not official data: Vestagraph's own table from each record topic of `data/postcode-area.json` to the source key that Report a problem counts it under (a key of `schema/problem-report-counts.schema.json`'s `source` list). Each value comes from the record's own `source.label` (the sample records are labelled "shaped like" that source). The API reads it to build its record-exists index, and `make frontend-generate` copies it into the web app (`frontend/src/lib/generated/record-sources.json`), so the two cannot disagree. A test checks that its topics equal the record topics of `schema/postcode-area.schema.json`.
