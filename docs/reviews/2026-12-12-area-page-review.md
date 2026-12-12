# Check an area (`/area`) design review

**12 December 2026 · Baseline `main` (post-#582) · Approved v3 direction — ready for implementation · Part of #580**

This is page 2 in the founder's approved frontend review order, inheriting the **Locked-in visual decisions** from Landing v2 ([pilot design direction](2026-12-12-pilot-design-direction.md#locked-in-visual-decisions-carried-forward-from-approved-pages)). Application code stays unchanged while the design is under review.

## Current critique (live `/area#postcode=NB1%204XY` and `#postcode=NB7%201RR`)

| Priority | Finding | Proposed fix |
| --- | --- | --- |
| **P1** | **Double back-links and double H1s misaligned at the top of the page.** `InnerPage` renders an indented `← Back to Vestagraph` + `Check an area` H1 directly above `ResultHeader`'s flush-left `← Check another postcode` + `NB1 4XY` H1 (`ResultHeader.tsx` intended to hide `Check an area`, but both appear). | Use a single compact **Forest Atlas Result Header** carrying one clean navigation row (`← Check another postcode` · `Back to Vestagraph`) and a single `Bricolage Grotesque` H1 for the postcode (`NB1 4XY`). |
| **P1** | **6-line device-history privacy wall blocks `At a glance`.** "Remember postcodes on this device" sits directly between the postcode header and `At a glance`, pushing the actual area facts down the first screen on both desktop and mobile. | Move the opt-in device-history control into a compact, honest utility card below the right-hand Places ledger (or below the dossier on mobile) so `At a glance` starts immediately below the postcode header. |
| **P2** | **Broken visual continuity from Landing v2.** Leaving Landing's forest-and-paper atlas cover drops visitors onto a plain white/slate page with nested boxes inside boxes (`At a glance` puts 4 bordered cards inside an outer shadow card) and an `8,218 px` desktop vertical scroll. | Carry Landing v2's **three deliberate surfaces** directly into `/area`: Forest Atlas Header (`#103229` / `#0C211C`), Warm Paper reading canvas (`#FAF8F2` / `#0D1117`) with hairline-divided ledgers, and Quiet Linen/Slate (`#F1EDE3` / `#121922`) for the sticky Places panel and Coming next showcase. Desktop height tightens from `8,218 px` to `3,901 px` with all 17 topics and 14 places preserved. |
| **P2** | **Middots and raw `(synthetic)` developer wording.** `Northbridge (synthetic) · England`, `Bus stop · 120 m · 2 min walk`, and `Coming next · not available yet` repeat middot metadata patterns removed on Landing v2. | Use clean natural phrasing (`Northbridge, England` with the existing `Sample data: a made-up town` pill), tabular distance alignment in the Places ledger, and `Coming next — not available yet`. |
| **P2** | **Missing data (`NB7 1RR`) lacks visual distinction.** In `before-sparse-desktop.webp`, `Not known` slots use the same solid card box as found figures, creating blank white voids. | Give `Not known` slots a **dashed gap border** (`1.5 px dashed`) on the Quiet Linen/Slate tint with muted typography and an explicit reason ("No station within the search radius — not recorded as zero"), plus an amber highlight on `Not known: 3 topics →` in the counts bar. |

## Matched before and after comparisons

All `Before` captures are local Chromium captures of the live Next.js app (`main` post-#582) with the dev indicator hidden. All `After` captures quote the exact synthetic sample values from `packages/fixtures/generated/area-result.json`.

### Above-the-fold desktop comparisons (1440 × 900)

| State | Before (live app) | Proposed v2 |
| --- | --- | --- |
| **Normal (`NB1 4XY`) · Light** | [Before](../assets/reviews/2026-12-12-area/before-top-desktop.webp) | [Proposed](../assets/reviews/2026-12-12-area/after-top-desktop.webp) |
| **Normal (`NB1 4XY`) · Dark** | [Before](../assets/reviews/2026-12-12-area/before-top-desktop-dark.webp) | [Proposed](../assets/reviews/2026-12-12-area/after-top-desktop-dark.webp) |
| **Sparse / Not known (`NB7 1RR`) · Light** | [Before](../assets/reviews/2026-12-12-area/before-sparse-desktop.webp) | [Proposed](../assets/reviews/2026-12-12-area/after-sparse-desktop.webp) |

### Full-page comparisons (`NB1 4XY`)

| View | Light | Dark |
| --- | --- | --- |
| **Mobile · 390 px** | [Before](../assets/reviews/2026-12-12-area/before-mobile.webp) · [Proposed](../assets/reviews/2026-12-12-area/after-mobile.webp) | [Before](../assets/reviews/2026-12-12-area/before-mobile-dark.webp) · [Proposed](../assets/reviews/2026-12-12-area/after-mobile-dark.webp) |
| **Tablet · 768 px** | [Before](../assets/reviews/2026-12-12-area/before-tablet.webp) · [Proposed](../assets/reviews/2026-12-12-area/after-tablet.webp) | [Before](../assets/reviews/2026-12-12-area/before-tablet-dark.webp) · [Proposed](../assets/reviews/2026-12-12-area/after-tablet-dark.webp) |
| **Desktop · 1440 px** | [Before](../assets/reviews/2026-12-12-area/before-desktop.webp) · [Proposed](../assets/reviews/2026-12-12-area/after-desktop.webp) | [Before](../assets/reviews/2026-12-12-area/before-desktop-dark.webp) · [Proposed](../assets/reviews/2026-12-12-area/after-desktop-dark.webp) |

## Inherited visual system & v3 elevations
- **Atlas Dossier Header with Coverage Plaque:** Forest Atlas Header (`#103229` / `#0C211C`) pairs the single postcode H1 (with clay-hearth underline `#E49A74` / `#E8A07A`) beside a translucent coverage plaque showing `16 of 16 topics` (or `12 of 15` on `NB7 1RR`) with a segmented factual coverage bar (mint for found, amber for not known — never a score or verdict), held place count, questions count, and the mint `Share` action.
- **Category-pinned At a glance:** Adds Landing's colour-coded category pin badges and quoted walking times (`2 min walk`, `12 min walk`, `9 min walk`, `7 min walk`) into the 4-column hairline ledger, with dashed Quiet Linen/Slate cards for `Not known` slots on `NB7 1RR`.
- **4 Atlas Chapters + Factual Right-Aligned Metrics:** Organises the 17 topics into four scannable chapters (*Daily life & getting around*, *Safety, flood & environment*, *Homes, costs & broadband*, *Wider neighbourhood context*) with right-aligned tabular figures (`£184,000`, `£1,440–£4,320`, `8.44×`), proportional coverage bars (`94%`, `86%`), 10-segment factual decile rulers (`8/10`, `3/10`), amber gap cues, and slate `Check this` callouts.
- **Proportional Distance Bars in Places:** Adds a quiet category-tinted distance bar under each nearby place so visitors immediately feel a 2-minute stroll vs. a 16-minute walk.
- **Zero uppercase eyebrows, zero middot pills, zero inner boxes behind transparent art** (`viewing-notebook.webp` sits directly on the Coming next linen/slate band).
- **Verified checks:** `0` horizontal overflow and `0` broken images across all 6 width × theme views; WCAG 2.2 AA contrast preserved from Landing v2's verified token pairs (`≥ 5.43:1` muted light, `≥ 6.82:1` muted dark, `≥ 10.12:1` mint primary button).

## Interaction & motion specification
- **Still on arrival and scroll:** Figures, decile rulers, coverage bars, and distance bars never animate on load or scroll.
- **Chapter jump navigation:** Clicking any chapter in the `Chapters` bar smoothly scrolls to that chapter heading (`scrollIntoView({ block: "start", behavior: "smooth" })`) and moves focus to the heading (`tabIndex={-1}`). Under `prefers-reduced-motion: reduce`, scrolling is instant (`behavior: "auto"`).
- **Topic detail panel / mobile bottom sheet:** `200–250 ms` eased `opacity` + `transform` (`≤ 16 px`, no bounce) when opening or closing a topic's details.
- **At-a-glance disclosure (`GlanceList`):** `150–200 ms` open/close when toggling `Found`, `Not known`, `Questions to ask`, or `Things to check in person`.
- **Row hover & `Share` confirmation:** `150 ms` row hover tint and immediate visual confirmation when `Share` copies the postcode link.
- **Loading state only:** Quiet skeleton pulse only while a live postcode request is in flight, removed immediately once facts load.
- **Reduced motion:** Every transition and smooth scroll respects `prefers-reduced-motion: reduce`.

## Scope for approval
Approving this proposal authorises opening the next Claude Code implementation issue (under tracker #580) scoped to `frontend/src/components/area/` (`ResultHeader.tsx`, `AtAGlance.tsx`, `AreaResult.tsx`, `TopicRow.tsx`, `RightColumn.tsx`, `JumpRow.tsx`, `ComingNextPanel.tsx`, and hiding the duplicate `InnerPage` heading while a result is shown). Shared header, footer, API contracts, and topic detail/sheet interactions remain unchanged.
