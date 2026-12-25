# 0070: What the MVP is, and the first source licences

**ID:** PD-23 (with DA-39, BE-51, WW-34)  
**Status:** Accepted (founder, 8 Dec 2026, prompt windows; quoted below)  
**Date:** 2026-12-08  
**Stage:** 5b (batch 2)  
**Applies, without changing:** [0046](0046-public-area-check-first.md) (the free public area check comes first), [0052](0052-pilot-only-gate.md) (the pilot gate), [0061](0061-pilot-data-pipeline-postcodes-and-walking-times.md) (the pipeline; only the founder sets a source to `cleared`, case by case), [0060](0060-pilot-foundation-hosting-and-database.md) and [0067](0067-own-server-in-london-and-neon-london.md) (Neon in London).  
**Amends (no older text is rewritten):** [0051](0051-ai-in-the-public-pilot.md), so the public ChatGPT and Claude connection comes after the first public version, not with it; and PD-16, so a source that fails its licence check now blocks launch instead of being switched off for launch, because the MVP needs every pilot topic real.  
*24 Dec 2026 (PD-24, founder, prompt windows): green space is out of the MVP ("Drop green space from the MVP"), and compare two postcodes, priorities, the printable summary and the full share link are in ("All four in the MVP"). The rest of this record stands.*  

*25 Dec 2026 (DA-58): green space is removed entirely, not shown as 'not yet covered'.*
**Plan:** [`2026-12-08-batch-2-pipeline.md`](../superpowers/plans/2026-12-08-batch-2-pipeline.md).

## Context
On 8 Dec 2026 the founder asked when Vestagraph would reach MVP. No record defined MVP: doc 04 §5 says its build order "is not an MVP classification". The area check runs on sample data only. The pipeline (0061) and the database packages (0062) are decided, but nothing for them is built and no Neon project exists. The agent put the scope and the questions batch 2 needs to the founder in prompt windows, after a planning pass over 0061, 0062, the group B plan and `docs/references/data-sources.md`.

## Options
For the MVP's scope, the founder was offered three options.

### Option A: Area check, a few real sources
The area check for England with real data for a first set of sources (for example flood, crime, schools and transport); the other topics show "not yet covered". About 2 to 4 weeks, the agent estimated for this option.

### Option B: Area check, every pilot topic real
Go public only when every pilot topic has real data. Several more weeks, and each source needs a licence decision first.

### Option C: Area check plus ChatGPT and Claude
Also launch the ChatGPT and Claude connection. Several weeks more.

The other questions (merges, walking times, map layers, City Explorer and the energy certificate lookup, Neon, the scheduler, the spreadsheet reader, the first loads, and each licence) were offered with two or three options each. The options chosen and not chosen are quoted under Decision.

## Recommendation
The agent recommended "a few real sources" first, because it proves the core use soonest. It also recommended leaving the map layers, City Explorer and the energy certificate lookup out of the MVP, creating Neon in batch 2, and running the first loads from the server. The founder chose otherwise on each of these, as quoted below. The founder followed the recommendation on the merges, the bigger sandbox, walking times, the scheduler and the spreadsheet reader. The founder typed the parallel batch answer, and the licence windows had no single recommendation. The founder gave no reason beyond the options chosen, except for the typed answer quoted below.

## Decision

### What the MVP is (the first public version)
- **Every pilot topic on real data** ("Area check, every pilot topic real", chosen over the agent's recommended "Area check, a few real sources" and over "Area check plus ChatGPT and Claude"). No sample data is shown publicly. Route-only topics (official links) count as real already.
- **Walking times stay in** ("Keep, build last (Recommended)"), as 0061's launch blocker.
- **Map layers are in** ("In the MVP", over the agent's recommended "Out of this MVP"): flood zones, surface water, noise, listed buildings and conservation areas. Flood zones and noise were cleared in 0061. Surface water, listed buildings and conservation areas are still to decide (see Consequences). Where the layers appear on the page is designed before they are built (agent's call; FE-105 today has no maps on the result page).
- **City Explorer and the live energy certificate lookup are in** ("In the MVP", over the agent's recommended "Out of this MVP").
- **ChatGPT and Claude are not part of this MVP.** The founder chose option B over option C, so the public ChatGPT and Claude connection follows later (this amends 0051).
- **Not asked:** the pilot's own anonymous on-page chat (0063). Its place in the first launch stays with PD-22 ("Decide at go-live"), with the energy certificate and "Use in ChatGPT or Claude" stubs.

### How batch 2 runs (WW-34)
- **In parallel** (founder, typed: "We can do parallel, sandbox picks the pipeline by personal PC works on the launch blockers"). The cloud sandbox builds the pipeline. The founder's own PC works on the launch blockers #512 to #515.
- **Founder-only pull requests in batch 2** ("Agent merges, I review after (Recommended)"): the agent merges each once Codex is clean and every check is green. The sandbox rule still needs the founder's own message naming each pull request ("merge #N"), so the agent asks for that line each time; the founder reviews the summary afterwards.
- **A bigger sandbox** ("Ask infra for a bigger sandbox (Recommended)", over letting CI be the full check): infrastructure #200; the founder decides on the monthly cost when infrastructure gives it.

### Database and running the pipeline
- **Neon is created in batch 3** ("Wait until batch 3", over the agent's recommended "Launch plan, create in batch 2"). Batch 2's tests use a throwaway PostGIS database (0062). The plan stays Launch (0060) unless the founder changes it when creating the project.
- **The scheduler:** the server's memory is measured first (`free -m`, `docker stats`) in an infrastructure session, then 0061's rule decides between Dagster and the timers fallback ("Measure, then follow 0061 (Recommended)").
- **The first real loads** run once from the founder's PC with the direct connection string ("One-off run from your PC", over the agent's recommended "Wait for the server runner"). The connection string is removed from the PC afterwards, and the scheduled runs move to the server when it is ready (agent's call). *14 Dec 2026 (IN-11): the agent now runs the first loads from its sandbox once infra opens the route to Neon (infra#218); the founder adds the connection string as a sandbox secret and removes it afterwards.*

### Spreadsheet reader (BE-51)
- **`python-calamine`** is approved ("python-calamine (Recommended)", over "openpyxl + an ODS reader"). It reads xlsx and ODS, is MIT licensed, has no other dependencies, and released 0.10.0 on 27 Nov 2026 (PyPI, read 8 Dec 2026; about 12 million downloads in the last month). It reads the MHCLG council tax levels, the DfT connectivity metric and the ONS affordability and private rents files.

### Source licences (DA-39)
Only the founder sets a source to `cleared` (0061). These are the founder's answers. The licence register (`packages/fixtures/reference/source-register.json`, built in batch 2) records each one with this decision as its `statusDecision`. Before a source's first live load, the agent re-reads the publisher's own page or file, records the date and what it says, and stops and asks if it differs from what is recorded here (agent's call).

**Cleared** under the licence the research records in `docs/references/data-sources.md`, with its attribution (prompt windows "Licences 1" to "Licences 4", every option ticked):

| Source | Licence as recorded |
|---|---|
| ONS Postcode Directory | OGL, with Ordnance Survey and Royal Mail attribution; Northern Ireland not loaded (its own licence) |
| Environment Agency flood risk by postcode | OGL (data.gov.uk page) |
| Police recorded crime (data.police.uk) | OGL |
| NaPTAN | OGL |
| DfE school list (GIAS) | OGL; downloads only, no crawling |
| DfE school applications and offers | OGL v3.0 |
| MHCLG council tax levels | OGL v3.0 |
| ONS housing affordability ratio | OGL v3.0 |
| ONS private rents index | OGL v3.0 |
| HM Land Registry Price Paid | OGL except third-party address rights; shown as street and property type only (DA-13) |
| Ofcom Connected Nations (broadband) | OGL, per Ofcom's data note |
| BGS/UKHSA radon atlas | OGL (BGS dataset page); attribution wording to confirm from the download |
| OpenStreetMap places, and the walking times built from it | ODbL; share-alike accepted (0061 point 7), published with attribution |

**Cleared on condition** that the agent finds the licence stated on the publisher's own page or file; if it does not, the source stays off and comes back to the founder. This delegates that one factual check, for these five sources only. Each record stays `open` until the agent records the publisher's address, the date read and the quoted licence line in the register. Then it becomes `cleared`, with a `statusDecision` citing 0070 and that evidence, and the founder is told in the batch summary:

| Source | What is recorded today |
|---|---|
| Deprivation, English Indices of Deprivation 2025 | OGL on the GOV.UK release, "licence to confirm" |
| Ofsted inspections | "Licence unverified (gov.uk default OGL)" |
| Planning applications (Planning Data) | The constraint datasets are OGL v3.0; the applications dataset's own licence is not read |
| Defra air quality (background maps) | Only the general UK-AIR terms were read *17 Dec 2026 (DA-52, #648): air quality removed from the product everywhere.* |
| Natural England green space | "OGL, except some layers with other terms", seen in a search snippet only |

Already cleared before today (0061): BODS bus timetables, the DfT transport connectivity metric, and the map layers for flood zones and noise.

## Consequences
- **Size.** With every pilot topic, the maps, City Explorer and the energy certificate lookup in, the agent's estimate is about 7 to 9 batches to MVP (about 10 to 12 pull requests a batch), assuming the conditional licences clear and the server has memory for the scheduler. A source that stays off blocks launch until it is solved or the scope changes.
- **Sources still to decide** when their batch comes: those City Explorer and the energy certificate lookup need beyond this list, the map layers not cleared in 0061 (surface water, listed buildings, conservation areas), and the Ofsted childcare register for the family view (`docs/references/data-sources.md`; not asked on 8 Dec 2026).
- **Privacy.** When the area check reads Neon with a typed postcode, Neon is a new recipient: 0069 and the Privacy notice are updated first (0069, "Revisit when"), as a founder merge.
- **Revisit when** a conditional source fails its check, the server's memory is measured, infrastructure gives the bigger sandbox's cost, or the founder changes the MVP's scope.
