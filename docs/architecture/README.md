# Architecture (C4 diagrams)

Two diagrams that show how Vestagraph fits together, following the [C4 model](https://c4model.com/): first the **system context** (who and what Vestagraph talks to), then the **containers** (the separate parts that run or hold data). Decision 0027 asks for them, and they are updated as the system grows.

**How to read them.**
- A **solid box with a solid outline** exists in the repository today (stage 2).
- A **dashed box** is **planned**: it is decided or recommended, but nothing has been built. Each planned box names the stage and the decision that plans it.
- GitHub draws the diagrams from the Mermaid text on this page. If a diagram does not draw in your viewer, the plain-language text under it says the same thing.
- Planned boxes are not promises of a design. Where a choice is still open (for example the database), the box says so and names no product.

## 1. System context

"System context" is the widest view. It shows Vestagraph as one box, the people who use or build it, and the outside services it will talk to.

```mermaid
flowchart TB
    user["Buyer or renter<br/>Checks a home, sees the real cost,<br/>tracks questions and answers (England first)"]
    builders["Founder and coding agents<br/>Plan, build, review and merge the work<br/>(AGENTS.md, decision 0035)"]

    vestagraph["Vestagraph<br/>Home decision workspace.<br/>Today: synthetic sample data, a cost engine,<br/>its checks and the web app shell (first slice,<br/>not yet deployed)"]

    data["Official and open England data<br/>PLANNED: area data at stage 5b, per-home<br/>data at stage 6 (decision 0046). Sources not chosen<br/>(DA-04 to DA-06). Every value labelled<br/>Live, Cached, Fallback or Unavailable<br/>(decision 0029)"]
    models["AI model providers<br/>PLANNED: stage 5b for the pilot's chat (decisions 0051, 0056; 0058 and 0063: the chat in the pilot makes model calls, now for anonymous visitors without sign-in; Claude, 0064), stage 6 for the rest. Provider chosen at 5b (AI-01);<br/>decision 0042 planned OpenAI and Anthropic<br/>behind Vestagraph's adapter.<br/>Explain and draft; never calculate<br/>(decisions 0004, 0023)"]
    portals["Listing portals and agent websites<br/>Never scraped or copied (decision 0028).<br/>The user supplies what they have"]

    user -.->|"PLANNED: enters their own listing details,<br/>documents and estimates; reads results"| vestagraph
    builders -->|"Change the repository; CI checks every change"| vestagraph
    vestagraph -.->|"PLANNED: reads through adapters"| data
    vestagraph -.->|"PLANNED: sends supplied text,<br/>receives wording"| models
    user -->|"Browses a listing themselves.<br/>Vestagraph never fetches it"| portals

    classDef planned stroke-dasharray: 6 4,fill:#f6f6f6,color:#333
    class data,models planned
```

**In plain language**
- **The user** is the only end user. Buyers and renters have equal weight (doc 03).
- **The founder and the coding agents** are the other "people" in the picture, because today the repository and its automatic checks are the whole product. The rules they follow are in `AGENTS.md`.
- **The user supplies the listing.** Vestagraph never scrapes or crawls property portals or agent sites, and never copies listing text, photos or floor plans (decision 0028). People paste text, upload documents and enter figures themselves, and each value keeps a label saying where it came from.
- **Outside data services are planned.** None is called today. When one is added, it sits behind a single adapter, and every value it supplies is labelled **Live**, **Cached**, **Fallback** or **Unavailable**; "Unavailable" never looks like a clean result (decision 0029). The roadmap's first candidates are energy certificate data, then sold-price data, then planning and flood data (doc 04 §5), but no source or vendor is chosen.
- **AI model providers are planned.** AI explains findings and drafts questions. It never calculates a number: every figure comes from the cost engine (decisions 0004, 0019, 0023).

## 2. Containers

A "container" here means a separately runnable or storable part: a program, a library, a data file set or a pipeline. The top group is what exists now. The lower group is planned for later stages.

```mermaid
flowchart TB
    user["Buyer or renter"]

    subgraph today["In the repository today (stage 2, plus the web app shell)"]
        direction TB
        data[("Fixture data<br/>JSON, packages/fixtures/data<br/>Inputs only, each with its source")]
        schema[("Schemas<br/>JSON Schema 2020-12<br/>packages/fixtures/schema")]
        cases[("Test cases<br/>JSON, packages/fixtures/test-cases<br/>Independently worked examples")]
        engine["Cost engine<br/>Python package, vestagraph_engine<br/>(packages/vestagraph-engine)<br/>No I/O, HTTP, AI, clock or random"]
        generator["Generator<br/>Python package<br/>vestagraph_generator"]
        area["Area package<br/>Python package, vestagraph_area<br/>(packages/vestagraph-area)<br/>At a glance counts, distances, buses, priorities"]
        generated[("Generated costs<br/>packages/fixtures/generated/costs.json<br/>Every calculated output, each with a figure ID")]
        arearesult[("Generated area result<br/>packages/fixtures/generated/area-result.json<br/>Every area figure the boards quote")]
        validator["Validator<br/>Python package<br/>vestagraph_fixture_validator"]
        tests["Python tests<br/>pytest, Hypothesis, architecture tests<br/>engine, generator and fixture tests"]
        specs["Specification tests<br/>pytest-bdd (packages/specs/tests)<br/>Gherkin specs from docs/specs/"]
        web["Web app shell, #86 first slice (decisions 0048, 0049)<br/>TypeScript, Next.js, React, in frontend/<br/>Landing, How it works, Privacy, draft stubs<br/>Runs locally and in checks; not deployed yet"]
        ci["Checks<br/>make check and GitHub Actions CI<br/>CodeQL, dependency review, mutation testing (manual)"]
    end

    subgraph later["PLANNED: not built"]
        direction TB
        api["API, stage 5b (decisions 0046, 0049)<br/>Python, FastAPI, from the founder's template<br/>OpenAPI document (packages/vestagraph-api/openapi.json)<br/>Merged (#411); not deployed, area check closed"]
        mcp["MCP server: public area tools at stage 5b (decision 0051), cost tools at stage 6<br/>official mcp Python SDK (decision 0049)<br/>read-only (decision 0037)"]
        agents["Agents: the chat (chosen at 5b, decision 0056; 0063: in the pilot for anonymous visitors), home agents at stage 6 (decision 0023)<br/>Framework chosen by a trial at the start of 5b:<br/>Agent Framework or LangGraph, Python (0049)<br/>AG-UI endpoint on the API"]
        copilot["Chat route in the web app: the chat page `/chat` (decision 0056; 0063: in the pilot, with no sign-in), home chat at stage 6<br/>(decisions 0042, 0049)<br/>CopilotKit runtime route (open-source path)<br/>Streams AG-UI to and from the API"]
        aspire["Aspire app host and OpenTelemetry, stage 5b<br/>App host written in TypeScript (decision 0049)<br/>Runs the pieces locally and shows traces<br/>(decision 0025)"]
        db[("Database<br/>Neon PostgreSQL + PostGIS (DA-03, 0060)<br/>Homes, questions, replies, decisions")]
    end

    generator -->|reads| data
    generator -->|calls| engine
    generator -->|calls| area
    generator -->|writes| generated
    generator -->|writes| arearesult
    validator -->|loads| schema
    validator -->|checks| data
    validator -->|checks| cases
    validator -->|checks| generated
    validator -->|checks| arearesult
    tests -->|exercise| engine
    tests -->|exercise| area
    tests -->|exercise| generator
    specs -->|check IDs in| generated
    ci -->|runs| validator
    ci -->|"runs, then fails if the generated file<br/>differs from the committed one"| generator
    ci -->|runs| tests
    ci -->|runs| specs
    ci -->|"runs: build, unit tests,<br/>@ui scenarios with axe"| web
    generator -->|"make generate also copies four data files<br/>and makes the web app's types"| web
    web -->|"reads copies of the generated area result,<br/>sample postcode data, pilot topics and launch placeholders"| arearesult
    web -->|"types come from the schemas<br/>and openapi.json"| schema

    user -.->|"PLANNED: uses"| web
    web -.->|"PLANNED: REST calls (none yet)"| api
    web -.->|"PLANNED: chat"| copilot
    copilot -.->|"PLANNED: AG-UI"| agents
    api -.->|"PLANNED: uses"| engine
    api -.->|"PLANNED: hosts"| mcp
    api -.->|"PLANNED: hosts"| agents
    agents -.->|"PLANNED: tools call"| engine
    mcp -.->|"PLANNED: tools call"| engine
    api -.->|"PLANNED: reads and writes"| db
    aspire -.->|"PLANNED: runs and traces"| api

    classDef planned stroke-dasharray: 6 4,fill:#f6f6f6,color:#333
    class api,mcp,agents,copilot,aspire,db planned
```

**What exists now**

| Container | Where | What it does |
|---|---|---|
| Fixture data | `packages/fixtures/data/` | Hand-maintained inputs only: household, homes, evidence, documents, questions, replies, the snapshot and synthetic area context. No totals (`AGENTS.md` rule 2). |
| Schemas | `packages/fixtures/schema/` | The contract: JSON Schema files for the data, the test cases and the generated output. |
| Test cases | `packages/fixtures/test-cases/` | Calculations worked out independently of the engine, with their working, so a wrong calculation cannot confirm itself. |
| Cost engine | `packages/vestagraph-engine/` (Python, `vestagraph_engine`, decision 0049) | The only place calculated cost figures come from (decision 0019); it produces `costs.json` through the generator. Architecture tests keep it free of I/O. |
| Area package | `packages/vestagraph-area/` (Python, `vestagraph_area`, FE-38) | The tested source of area figures (At a glance counts, display distances, buses per hour, priority results); it produces `area-result.json` through the generator. It calculates no cost figure. |
| Generator | `packages/vestagraph-generator/` (Python, `vestagraph_generator`) | `make generate`: reads the data, calls the engine and the area package, writes `costs.json`, `area-result.json`, `council-result.json` and `energy-certificate-result.json`; nothing is written if any of them cannot be generated. |
| Generated costs | `packages/fixtures/generated/costs.json` | The committed cost output. Never edited by hand. |
| Generated area result | `packages/fixtures/generated/area-result.json` | The committed area output the design boards quote. Never edited by hand. |
| Validator | `packages/vestagraph-fixture-validator/` (Python, `vestagraph_fixture_validator`, on jsonschema and referencing) | `make validate`: checks every data, test-case and generated file against its schema. |
| Python tests | `packages/*/tests/` | pytest tests, Hypothesis property tests, architecture tests and the generator's end-to-end tests. |
| Specification tests | `packages/specs/tests/` | pytest-bdd runs the Gherkin specifications in `docs/specs/` (decision 0043); data steps check every cited figure and evidence ID against the fixtures and `costs.json`. |
| Web app shell | `frontend/` (Next.js 16, React 19, Tailwind on `tokens.css`; from the founder's template v0.3.0) | The first slice of #86, with the board-parity look (#448): the shell with a Display panel (a bottom sheet on phones) and a phone Menu, the landing page with the hero's places and map, How it works and Privacy notice (the Accessibility page was retired, FE-118), Check an area (B1 of #153: the postcode form and the states of a check; the result layout follows in B2 and B3) and draft stubs for the other pages. It reads **copies** that `make generate` writes into `frontend/src/lib/generated/` (six: the area result, the energy certificate result, the sample postcode data, the pilot topics, the record sources and the launch placeholders), and its types are generated from the schemas (`frontend/src/lib/fixtures/types/`) and from `openapi.json` (`frontend/src/lib/api/schema.d.ts`). Its only API call is `POST /api/area-check` from Check an area, for a postcode that is not one of the three sample postcodes (the postcode is in the request body, never in a URL); Check an energy certificate (#595) posts its form to its own page, `POST /energy-certificate` (a Next.js Server Function on the web app's server, the number in the body only, never in a URL; while the register is not connected it answers from the sample certificates, FE-114); and it makes no request to an outside host; a typed postcode stays in the URL fragment. `make check` builds it, runs its unit tests and runs the `@ui` scenarios of `docs/specs/` in Playwright (decision 0043, #86). |
| Checks | `Makefile`, `.github/workflows/`, repository settings | `make check` locally and in CI (the agent sandbox runs `make check-fast`, which skips `next build` and runs the browser tests in one variant, only when the web app changed: WW-36), running the merge-conflict marker check (BE-46) and the Python checks (mypy strict, `ruff format`, `ruff check`, the validator, pytest); `make generated-check` fails if the committed output is out of date. CodeQL (`actions` and `python`), dependency review and workflow linting also run. `make mutate` (mutmut on the Python engine) is manual and not part of CI. |

**In plain language: how data flows today.** A person edits the inputs in the fixture data. The generator reads them, asks the cost engine to calculate every total (differences between homes are deferred to stage 5: BE-27, #96), and writes `costs.json`; it also asks the area package for the area, council and energy certificate figures and writes `area-result.json`, `council-result.json` and `energy-certificate-result.json`. The validator checks that the inputs, the worked test cases and all four outputs match their schemas, and CI regenerates them and fails if a committed copy is different. That is how the project keeps one rule: **inputs are typed once with a source; calculated cost figures only ever come from the engine, and area figures from the tested area package.** **The web app sits at the end of that flow:** `make generate` then copies six of the generated or fixture files into `frontend/src/lib/generated/` and makes the app's TypeScript types from the schemas and from the API's `openapi.json`; CI fails if those copies are stale. The pages show figures only from those copies, never typed by hand, and the app's only API call is Check an area's `POST /api/area-check` for a postcode that is not a sample (B1 of #153); the energy certificate lookup is a form posted to the web app's own server (`POST /energy-certificate`, #595), not the API. **The hero's nearby places follow the same route (FE-95, FE-97):** `vestagraph_area` (`hero_places`) works out the nearest place of each Nearby kind and the "+N more nearby" count within 800 m, and writes them as `nearbyPlaces` in `area-result.json`; the copy in `frontend/src/lib/generated/` is read by `frontend/src/lib/hero-places.ts`, which gives the hero card (`HeroCard`) and the map (`HeroMap`) their rows, pins and count. `split-distance.ts` carries no data, so the browser bundle stays small (a test guards it).

**What is planned, and not built**

| Planned part | Stage | Notes |
|---|---|---|
| Web app (Next.js, React): the rest | 5 | The first slice is built (above). Board parity (#86, #448) adds the hero's places and map, the board's look and the Display sheet. Still planned: the deploy (two images), place search, the screens and the chat link. It started from a one-time copy of the founder's Next.js template in `frontend/` and reads the fixture and generated files with no backend until stage 5b (decisions 0048, 0049). |
| API (Python, FastAPI) | 5b (area data), 6 (costs and questions) | Serves the public area check first (decision 0046), then costs and the questions workflow from the same engine. Starts from a one-time copy of the founder's FastAPI template (decisions 0040, 0049, #93); TypeScript types for the web app are generated from the API's OpenAPI document (decision 0042). |
| MCP server | 5b (public area tools, decision 0051), 6 (cost tools) | Built with the official `mcp` Python SDK. At 5b it exposes read-only public area tools without keys (decision 0051); at stage 6 it adds read-only cost tools behind 0038's keys (decisions 0037, 0038, 0049). |
| Agents and chat | Framework chosen at 5b for the chat (decisions 0051, 0056; no on-page chat; 0063: an anonymous chat page in the pilot), 6 (home agents and chat) | LangGraph (*22 Nov 2026, decision 0066: chosen over Microsoft Agent Framework by the AI-09 trial; decisions 0023, 0049 and 0051 led to the trial*). The API streams agent replies over AG-UI; the web app talks to it through a CopilotKit runtime route, using the open-source path only (decision 0042). Agents quote only figures the engine supplied. |
| Aspire and OpenTelemetry | 5b | Local app host, written in TypeScript, and trace dashboard for the pieces above (decisions 0025, 0049). |
| Database | 5b | PostgreSQL with PostGIS on Neon, London (DA-03, decisions 0060 and 0067): the public area data, and real chats' words for 14 days (0063, 0064; accounts, chats and saved areas, 0058, wait until sign-in opens), in separate schemas; later homes, questions, replies and decisions. |

The planned pieces and their order are in the [ordered backlog](../planning/backlog.md). The built pieces above are Python, plus the web app shell in TypeScript (the .NET code was removed in port step P8, decision 0049).

## Keeping this page true

Update the diagrams in the same pull request that adds, removes or renames a container or an outside service, and move a box out of the dashed group when it is built. Do not add a vendor to a planned box until a decision record chooses it.
