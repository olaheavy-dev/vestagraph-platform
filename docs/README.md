# Documentation index

## Folder structure

```
docs/
├── README.md            this index
├── product/             the main product and delivery documents (numbered, read in order)
├── architecture/        C4 context and container diagrams (Mermaid)
├── assets/              the asset register and media files
│   ├── concepts/        AI-generated concept images (discussion only)
│   └── imagery/         AI-generated atmosphere photos (illustrative)
├── decisions/           one record per decision, plus the register
├── planning/            the status file, stage checklists and working plans
├── references/          links to official third-party documentation
├── reviews/             dated document reviews and audits
├── specs/               the prototype specification: executable Gherkin features (decision 0043)
└── superpowers/         agent specs and plans written with the Superpowers skills (decision 0050)
```

Planned folders, added when their stage starts: `.design/<feature>/` at the repository root for design-skill outputs (brief, information architecture, tasks, reviews), a deliberate exception to this structure (decision 0031), and `docs/learning-log.md` for the founder's explain-back notes (decision 0011).

## What each document is for

| Document | Owns | Status |
|---|---|---|
| [01 Product brief v1.1](product/01-product-brief-v1.1.md) | The original concept | **Historical.** Superseded where 02–04 differ |
| [02 Research and direction](product/02-research-and-direction.md) | Product decisions, scope, free/paid split, data feasibility | Current |
| [03 Prototype and image direction](product/03-prototype-and-image-direction.md) | Prototype behaviour, screens, visual direction, image review | Current |
| [04 Project goals and delivery](product/04-project-goals-and-delivery.md) | Goals, roadmap (§9), ways-of-working summary (§10; rules in `AGENTS.md`), budget, commercial safeguards | Current |
| [05 Ideas and product thinking](product/05-ideas-and-product-thinking.md) | How new features are found and shaped, and the ideas worth exploring (none scheduled) | Current |
| [Architecture (C4 diagrams)](architecture/README.md) | The system context and container diagrams: what exists today and what is planned (decision 0027) | Current |
| [Decision register](decisions/README.md) | Every decision's status and record | Current |
| [Asset register](assets/README.md) | Where each image or media file came from and its terms | Current |
| [Status](planning/status.md) | Current stage, open pull requests, what's next, blockers and the founder's to-dos; overwritten every session (decision 0050) | Current |
| [Superpowers specs and plans](superpowers/) | Feature specs and implementation plans written with the Superpowers skills, each summarised in the chat when written (decision 0050) | Current |
| [Stage 1 confirmation list](planning/stage-1-confirmation.md) | Stage 1 decisions and gate | Stage 1 |
| [Stage 2 plan](planning/stage-2-plan.md) | Approved sample data, data contract, tasks and gate | Stage 2 |
| [.NET 11 and C# 15 plan](planning/dotnet-11-and-csharp-15-plan.md) | Superseded by decision 0049 (back to Python); kept because older records link to it | History |
| [Specifications](specs/README.md) | The prototype specification: rules, templates, and the executable screen, story and MCP features | Stage 3 onwards |
| [Social content plan](planning/social-content-plan.md) | Video series that "drive" through the website for TikTok, Instagram and X, with the rules every post follows (idea, not scheduled) | Idea |
| [Ordered backlog](planning/backlog.md) | Every issue from the stage 2 close-out to stage 6, in order, by milestone | All stages |
| [Python port ledger](planning/python-port-ledger.md) | Every former C# test and worked case, with the Python test that replaces it; complete, and .NET was removed in P8 (decision 0049) | Python port |
| [Document review, 23 Oct 2026](reviews/2026-10-23-document-review.md) | Corrections and specification gaps found in the first review | Record |
| [Free data sources assessment](references/data-sources.md) | Licence, terms, limits and coverage of free UK data sources for area information, checked 11 Nov 2026 (#123) | Stage 3 onwards |
| [Third-party documentation](references/third-party.md) | Official documentation links and pinned versions for tools and packages | Current |
| [Competitor check of the doc 05 ideas, 11 Nov 2026](reviews/2026-11-11-competitor-check-of-ideas.md) | What UK products publicly offered for each idea, with how each claim was verified | Record |
| [Research on a ChatGPT product review, 13 Nov 2026](reviews/2026-11-13-chatgpt-ideas-research.md) | Free and paid sources behind ChatGPT's suggestions; pilot extras | Record |
| [Competitor report comparison, 13 Nov 2026](reviews/2026-11-13-competitor-report-comparison.md) | A competitor's reports, observed with a day pass; gaps in our specs; founder decisions D1 to D8 | Record |
| [Pilot design review, 14 Nov 2026](reviews/2026-11-14-pilot-design-review.md) | The competitor benchmark checklist, a scorecard of the pilot specifications and boards, findings, and founder decisions on layering, units, flood age, sold prices, "Is it safe?" and priorities | Record |
| [Pilot look-and-feel review, 14 Nov 2026](reviews/2026-11-14-pilot-look-and-feel-review.md) | What would elevate the pilot's look: what to keep, ranked elevations, quick wins, and founder decisions on surfaces, figures, dark mode, photos and sources | Record |
| [Landing page design review, 11 Dec 2026](reviews/2026-12-11-landing-page-review.md) | Current critique, responsive before-and-after views, proposed scope and approval gate | Proposal |
| [Check an area design review, 12 Dec 2026](reviews/2026-12-12-area-page-review.md) | Live `/area` critique, matched before-and-after views (light, dark, sparse), v3 atlas dossier direction and motion spec | Proposal |
| [About the data design review, 12 Dec 2026](reviews/2026-12-12-about-the-data-review.md) | Live `/about-the-data` critique, matched before-and-after views (light and dark), approved Option 1 Data Transparency Hub | Proposal |
| [How it works design review, 12 Dec 2026](reviews/2026-12-12-how-it-works-review.md) | Live `/how-it-works` critique, matched before-and-after views (light and dark), approved Editorial Field Guide | Proposal |
| [Check an energy certificate design review, 12 Dec 2026](reviews/2026-12-12-energy-certificate-review.md) | Live `/energy-certificate` draft stub vs. proposed empty lookup state and UK EPC dossier (light and dark) | Proposal |
| [Chat design review, 12 Dec 2026](reviews/2026-12-12-chat-review.md) | Live `/chat` draft stub vs. proposed first-visit consent card (`WCHAT-112`) and active split-pane AI workspace (light and dark) | Proposal |
| [Use in ChatGPT or Claude design review, 12 Dec 2026](reviews/2026-12-12-use-in-chatgpt-or-claude-review.md) | Live `/use-in-chatgpt-or-claude` draft stub vs. approved papercraft hero and all-steps-visible visual card grid (light and dark) | Proposal |
| [Privacy notice design review, 13 Dec 2026](reviews/2026-12-13-privacy-review.md) | Live `/privacy` critique and approved ICO-style Layered Privacy Notice (light and dark) | Proposal |
| [Recovery & Loading states design review, 13 Dec 2026](reviews/2026-12-13-recovery-screens-review.md) | Bespoke papercraft `404` & `Error` recovery screens plus zero-CLS `loading.tsx` and `<VestagraphLoader />` system (light and dark) | Approved (13 Dec 2026); built in #608, except `loading.tsx` (it hid pages without JavaScript, FE-119): moves between pages show the review's progress hairline instead (FE-121) |
| [Chat Widgets & Edge States addendum, 13 Dec 2026](reviews/2026-12-13-chat-widgets-review.md) | Approved Compare table, multi-agent progress, Places around (800 m radial mini-map), Schools, Transport, Council, MCP embed, and pause/error widgets (light and dark) | Proposal |
| [Pilot design direction, 12 Dec 2026](reviews/2026-12-12-pilot-design-direction.md) | Proposed final look across the public journey and the draft page-by-page design review skill | Proposal |
| [Pilot gate audit, round 1, 19 Nov 2026](reviews/2026-11-19-pilot-gate-audit.md) | The pilot gate (0052) checked per track: coverage tables, ranked gaps, what remains, and what the AI-03 evaluation set must cover | Record |
| [Pilot gate audit, round 2, 19 Nov 2026](reviews/2026-11-19-pilot-gate-audit-round-2.md) | The pilot gate passed: the four conditions per track, coverage, the P2 and P3 tidy-ups fixed, and what comes next | Record |
| [Best-practice audit, 23 Oct 2026](reviews/2026-10-23-best-practice-audit.md) | Gaps found and the practices planned for each stage | Record |
| [Foundations review, 23 Oct 2026](reviews/2026-10-23-foundation-review.md) | Lessons from earlier projects, as inputs for stages 2, 4 and 6 | Record |
| [Stage 2 mutation-testing report, 23 Oct 2026](reviews/2026-10-23-stage-2-mutation-report.md) | Stryker.NET scores before and after, and how each surviving mutant was handled | Record |
| [Python mutation-testing report, 12 Nov 2026](reviews/2026-11-12-python-mutation-report.md) | mutmut scores on the Python cost engine, the tests added, and how each surviving mutant is handled (P7, BE-33) | Record |

Accepted decision records override anything in the documents that contradicts them. For process (planning, building, reviewing, merging, dependencies), `AGENTS.md` is the single current rulebook (decisions 0035, 0050). Where 02, 03, 04 and 05 overlap, each owns the area listed above; 05 gives way to 02 on scope.

**Reading order for someone new:** 02 → 03 → 04 → 05 → the decision register. Read 01 only for background.

## Naming conventions

- Lowercase words separated by hyphens; no spaces. Example: `03-prototype-and-image-direction.md`.
- Numbered prefixes where order matters: `01-` to `05-` for product documents, `0001-` upwards for decisions.
- Dates as `YYYY-MM-DD` at the start of dated files, for example reviews.
- Every image or media file is added to the [asset register](assets/README.md) before it is committed.
- Documents are referred to by number in text ("doc 03 §2") and linked by path.
