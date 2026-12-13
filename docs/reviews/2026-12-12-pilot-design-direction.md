# Vestagraph pilot design direction

**12 December 2026 · Reference for the page-by-page review · Proposal awaiting approval**

**Quality for Vestagraph:** A person can check a place on their phone, see what the evidence can tell them and know what to do next.

[Open the proposed pilot look](../assets/reviews/2026-12-12-pilot/final-look.webp). The board puts the proposed landing and its school example beside a concept excerpt of Check an area. The example uses synthetic records and the project's generated distances. The result excerpt illustrates the visual system and leaves that page's flow, content and states for its own review.

## Application context

Vestagraph helps buyers and renters in England understand a home before committing. The public pilot starts with checking an area and reading sourced evidence. A visitor can enter a postcode or try the synthetic sample. City exploration, the energy certificate and anonymous chat have separate product decisions and designs. Accounts, saved homes and the wider decision workspace come later. [Product direction](../product/02-research-and-direction.md) · [Pilot scope](../decisions/0052-pilot-only-gate.md) · [Anonymous chat decision](../decisions/0063-pilot-privacy-and-anonymous-chat-first.md) · [Application map](../../.design/prototype/INFORMATION_ARCHITECTURE.md)

The current landing accepts a complete postcode and opens the area route, which is still a placeholder. The next review needs to show what a useful result, a missing result and a failed request look like, with accurate labels for available features. Keep that boundary visible in the landing review. [Current area page](../../frontend/src/app/%28site%29/area/page.tsx) · [Area design and states](../specs/pilot/area-glance.feature)

### Review order and baseline

| Review, in the founder's agreed order | Current shape |
| --- | --- |
| Landing `/` | Built entry with postcode and sample hand-offs. The revised landing is the current proposal. |
| Check an area `/area` | Shows the selected postcode or sample and an unfinished result. |
| About the data `/about-the-data`, then How it works `/how-it-works` | Source page placeholder, then built guidance. Review these as two pages. |
| Energy certificate `/energy-certificate`, chat `/chat`, then assistant setup `/use-in-chatgpt-or-claude` | Destination placeholders with separate specifications. Review each on its own turn. |
| Privacy `/privacy`, then Accessibility `/accessibility` | Both have content and unfinished sections. The project's approval rules apply to published wording. |
| Recovery screens | Page-not-found and app error states have shared handling. |

Postcode comparison and City Explorer have pilot specifications and wait for their relevant review slot. The signed-in workspace is a later design scope. [Application map](../../.design/prototype/INFORMATION_ARCHITECTURE.md) · [Public page specifications](../specs/pilot/public-pages.feature)

## How the visual system carries across pages

| Surface | Proposed direction | Why |
| --- | --- | --- |
| Entry and search | A forest field, a mint primary action, Bricolage Grotesque headings, and one illustrated sample neighbourhood. | Makes the search clear and shows the kind of answer it leads to. |
| Results and comparison | Familiar keyboard-friendly controls, readable Geist text, compact forest headers and paper-coloured reading surfaces. Use aligned figures and keep the map and summary equally accessible. | Gives the evidence priority when people are making a decision. |
| Evidence and supporting pages | Use clear headings, compact source details and readable notes for coverage, age and limits. Keep one recognisable pattern for unavailable information. | Lets a visitor see whether a piece of evidence applies to their decision. |
| Errors and missing data | Explain the state in words, keep the visitor's input where appropriate, and give a useful recovery action. | Helps people tell the difference between missing data, a failed request and an unsupported place. |

This is a direction for the public pilot. The exact design for each screen, including the wider workspace later, belongs to its own review. Preserve approved route behaviour, wording and data rules until a change is agreed. Use the existing theme tokens as the integration point and verify each proposed treatment in light and dark.

### Locked-in visual decisions (carried forward from approved pages)

Every subsequent page review inherits these decisions by default unless a page has an explicit, documented reason to deviate:

- **From Landing `/` (v2 approved 12 December 2026, #581):**
  - **Three deliberate surfaces only:** Forest Atlas Cover (`#103229` light / `#0C211C` dark) for primary entry/header framing, Warm Paper (`#FAF8F2` light / `#0D1117` dark) for main reading and evidence, and Quiet Linen/Slate (`#F1EDE3` light / `#121922` dark) for supporting showcase or inset bands. Avoid alternating stripes across every section.
  - **No uppercase eyebrows or middot metadata:** Let `Bricolage Grotesque` headings and plain first sentences carry context directly. No `UPPERCASE` eyebrows above headings and no `·` / `•` middot pill clusters.
  - **One restrained brand highlight:** Warm clay-hearth underline (`#E49A74` light hero / `#E8A07A` dark, echoed from Vestagraph's hearth dot) used sparingly on at most one anchor phrase per page.
  - **Ledgers over repetitive cards:** Multi-item lists of facts, distances or sources use crisp hairline ledger rows with tabular numerals (`font-variant-numeric: tabular-nums`) rather than identical rounded card boxes.
  - **Transparent editorial art sits directly on the surface:** Custom transparent illustrations (`speaking-street`, `viewing-notebook`, and future scenes) float directly on the page or linen/slate band with no artificial inner background box. Atmosphere photos carry no visible captions (`alt` text begins `"Illustrative photo:"`).
  - **Unified controls & honest status cues:** Primary actions use high-contrast mint (`10:1+` contrast) with `≥ 44 × 44 px` tap targets; unfinished features or destinations carry a quiet pill/inline note (`In development`, `Coming next`).
  - **Verified contrast floor:** Every text pair is calculated against WCAG 2.2 AA (`≥ 4.5:1` body, `≥ 3:1` large/UI/focus) in both light and dark modes before requesting approval.
- **From Check an area `/area` (v3 approved 12 December 2026):**
  - **Compact Forest Atlas inner-page header:** Result and evidence pages continue Landing's forest header with one clean breadcrumb row, one `Bricolage Grotesque` H1 (with clay-hearth underline), and a translucent factual coverage plaque (segmented mint/amber bar — never a score or verdict).
  - **Chaptered ledgers with factual micro-visuals:** Long topic lists group into plain-language chapters with smooth-scroll jump links, right-aligned tabular headline figures, 10-segment factual decile rulers, and proportional coverage/distance bars.
  - **Dashed gap cards for missing data:** `Not known` slots use a `1.5 px dashed` border on Quiet Linen/Slate with an explicit reason so missing data is never confused with zero or a clean result.
  - **Purposeful interaction-only motion:** Still on arrival and scroll; figures never animate. Motion is limited to `150–250 ms` eased drawer/sheet opens, disclosure toggles, hover/copy feedback, smooth chapter jumps, and in-flight loading skeletons — all disabled under `prefers-reduced-motion: reduce`.
- **From About the data `/about-the-data` (Option 1 approved 12 December 2026):**
  - **Distinct layout per page job:** Share the 3-surface palette, fonts, icons and container rail (`20 px` mobile / `32 px` tablet / `40 px` desktop) without cloning `/area`'s vertical list onto reference or explainer pages.
  - **Interactive provenance / process stages:** Multi-step visual flows use tactile `150–200 ms` click-to-inspect stage highlights (never ambient looping animations).
  - **Filterable reference directories & amber caveat panels:** Reference registers use accessible chapter filter tabs, 2-column scannable tiles, and side-by-side amber **What it can’t tell you** callouts when expanded.
- **From How it works `/how-it-works` (Editorial Field Guide approved 12 December 2026):**
  - **Editorial Field Guide for long-form reference/explainer pages:** Sticky numbered *On this page* contents rail (`<nav>` label, never an extra `<h2>` so spec heading counts stay exact) alongside a comfortable `≤ 62 ch` reading column on Warm Paper.
  - **Distinct trust-boundary callouts & non-interactive UI specimens:** Elevate core product boundaries (such as *What it never does*) into an amber-tinted callout, and pair prose explanations of UI elements (gap chips, source stamps, report choices) with calm, non-interactive specimens rather than abstract prose alone.
- **From Check an energy certificate `/energy-certificate` (approved 12 December 2026):**
  - **Lookup header + domain-native dossier:** Put the single lookup input directly inside the Forest Atlas Header (echoing Landing's unified search bar), pair it with a domain-native visual scale (UK A–G EPC bands) and non-aggregated tabular estimates, and avoid duplicating `/about-the-data` on tool pages (link out via a slim footer reference strip instead of repeating a *How we got this* box).
- **From Ask about an area in the chat `/chat` (approved 12 December 2026):**
  - **Sourced split-pane AI workspace:** Compact Forest Atlas workspace topbar with mint `AI` badge + 14-day disclaimer strip, zero left sidebar or phone menu drawer, explicit first-visit consent card (`WCHAT-112`) blocking the composer until tapped, Warm Paper chat thread with live tool-driven widgets (`Compare with…`, `Open full result`, `Print`), and Quiet Linen labelled Area Result side panel on desktop (modal sheet on mobile).
- **From Use in ChatGPT or Claude `/use-in-chatgpt-or-claude` (approved 13 December 2026):**
  - **Papercraft hero + all-steps-visible card grid:** Reuse Vestagraph's transparent papercraft artwork floating directly on the hero surface without inner boxes, keep every setup step visible at once in a scannable card grid with monospace UI action cues behind an app switcher (`ChatGPT` | `Claude`), and tuck lengthy legal/privacy/host caveats into compact disclosure chips below.
- **From Privacy notice `/privacy` (approved 13 December 2026):**
  - **ICO-style layered legal notices:** Keep core identity, data-minimisation summary, user rights, and contact/placeholders always open, and group detailed UK GDPR Article 13 processing sections into scannable `<details>` rows surfaced with lawful-basis and retention pills on the closed summary bar.
- **From Recovery & Loading states (`not-found`, `error`, `loading`; approved 13 December 2026; `/accessibility` skipped per founder decision, follow-up #606):**
  - **Bespoke papercraft recovery & architectural roofline loader:** Pair `404` (`not-found-street.webp`) and standalone `Error` (`error-blueprint.webp`) with custom transparent cut-paper dioramas matching the `speaking-street.webp` identity, and unify all loading moments behind one inline SVG architectural terraced-roofline trace (`<VestagraphLoader />`, static under `prefers-reduced-motion: reduce`) plus zero-CLS route skeletons (`loading.tsx`).

## Applying the design kit to the landing

Koladele Olaitan’s *Two prompts I design with* offers two useful ideas for this review. *Unvibe* tests whether choices serve the task and the brand. *Flyer Carousel* separates a visual proposal from permission to finish. The [draft product-design-review skill](skills/product-design-review/SKILL.md) adapts those ideas to the agreed order, whole-app context and matched before-and-after views. It is available as a review draft on this branch.

| Kit check | What it means for the landing |
| --- | --- |
| One visual idea | Keep the map as an example of how a postcode result works. The forest and paper make the search and result easy to distinguish. Keep the supporting illustrations and icons as part of the founder's visual identity. Give the street its full-width band and put the park photograph beside the nearby step in How it works. |
| Copy and layout do a job | Bring coverage and search forward. The availability line remains important because the next routes are unfinished. Keep the ordered steps and evidence callout numbers because they express a real sequence or relationship. |
| Interface and destinations agree | The current placeholder feedback is a real break in the search journey. The proposal shows an empty-input response and keeps the pending result states with their later page review. Keep the sample accessible as a labelled map and a text list. |
| Inspect the expected finish | Use the current matched mobile, tablet and desktop section views alongside the full page. Check keyboard order, contrast, input states and readability on the implementation after approval. The board is a proposed visual, not a test result. |

The guide's absolute preferences against warm backgrounds, certain font families and all gradients are taste choices. Vestagraph's existing Bricolage Grotesque and Geist and its forest-and-paper treatment serve the proposed direction. The subtle hero grid remains a visual judgement. The landing keeps a still first screen and visible feedback for interaction.

For this board, the solid swatches tested were cream text on brighter forest (8.79:1), secondary hero text on brighter forest (6.54:1), ink on mint (10.24:1), ink on paper (13.32:1) and muted text on paper (6.51:1). These checks cover the chosen colour pairs. Check actual backgrounds, focus and dark mode on the eventual implementation.

## Approval sequence

1. Review the [proposed landing and matching before views](2026-12-11-landing-page-review.md#before-and-after) in the context of the direction above.
2. Agree the final landing proposal and scope before application changes.
3. Present the implemented landing with fresh captures and test evidence, then get acceptance.
4. Review Check an area next. Continue through the founder's approved sequence one page at a time.

The recommended approach is to review every section of the current page and check the destination of its main action. After approval, implement the current page if that scope can be tested independently. For the landing, that means preserving the postcode and sample hand-offs and explaining what is still in development. A complete launch journey still needs a working area result. The [dependency check](skills/product-design-review/SKILL.md#check-dependencies-before-implementing) and [distinctiveness pass](skills/product-design-review/references/review-checklist.md#distinctiveness-pass) capture these review decisions.

The skill remains a project-branch draft. Adoption in the shared agent-workflows kit is a separate process change.
