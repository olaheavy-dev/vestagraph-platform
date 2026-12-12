# About the data (`/about-the-data`) design review

**12 December 2026 · Baseline `main` (post-#587) · Approved Option 1 (Data Transparency Hub) — ready for implementation · Part of #580**

This is page 3 in the founder's approved frontend review order, inheriting the **Locked-in visual decisions** from Landing v2 and Check an area v3 ([pilot design direction](2026-12-12-pilot-design-direction.md#locked-in-visual-decisions-carried-forward-from-approved-pages)). Application code stays unchanged while the design is under review.

## Current critique (live `/about-the-data`)

| Priority | Finding | Proposed fix (Option 1 — Data Transparency Hub) |
| --- | --- | --- |
| **P2** | **Narrow 720 px phone column stranded on desktop.** `about-the-data/page.tsx` reuses the phone layout inside `InnerPage` on 1440 px screens, leaving huge empty margins and breaking visual continuity with Landing v2 and Check an area v3. | Use the shared **Forest Atlas Header** (`#103229` / `#0C211C`) at 1200 px max width with the founder's registered `07-about-the-data-banner.jpg` framed beside the headline (no visible caption, `Illustrative photo:` alt text). |
| **P2** | **No visual explanation of how data is checked and prepared.** Visitors arrive to check whether they can trust Vestagraph's numbers, but currently meet a flat text accordion immediately. | Add an interactive 3-stage **How a fact reaches your screen** provenance flow on the Quiet Linen/Slate band (*1. Published records → 2. Checked editions → 3. Shown with limits*), using neutral ABOUT-06-compliant wording ("Checked, dated & tested", "licence is checked before use"), with tactile `150–200 ms` active-stage selection (never an endlessly looping animation; respects `prefers-reduced-motion: reduce`), followed by the honest Sample data notice. |
| **P2** | **Flat 17-topic list repeats `/area`'s vertical list with no icons, filters, or caveat hierarchy.** Opening a topic dumps `Sources`, `not recorded yet`, `What it can't tell you`, `Coverage`, and `Method` in one monochrome column. | Turn the register into a **filterable 2-column Source register** on Warm Paper (`All 17`, `Daily life 7`, `Safety & flood 5`, `Homes & costs 4`, `Wider context 1`), with matching category icons, chapter tags, and a full-width expanded topic view placing structured `Sources` + `Coverage`/`Method` beside a distinct amber **What it can’t tell you** caveat panel. |

## Matched before and after comparisons

All `Before` captures are local Chromium captures of the live Next.js `/about-the-data` page (`main` post-#587) with `Getting around` expanded so both open and closed states can be compared fairly. All `After` captures quote 100% of the live topic data verbatim from `about-data.ts`.

### Above-the-fold desktop comparisons (1440 × 900)

| Theme | Before (live app) | Proposed |
| --- | --- | --- |
| **Light** | [Before](../assets/reviews/2026-12-12-about-the-data/before-top-desktop.webp) | [Proposed](../assets/reviews/2026-12-12-about-the-data/after-top-desktop.webp) |
| **Dark** | [Before](../assets/reviews/2026-12-12-about-the-data/before-top-desktop-dark.webp) | [Proposed](../assets/reviews/2026-12-12-about-the-data/after-top-desktop-dark.webp) |

### Full-page comparisons

| View | Light | Dark |
| --- | --- | --- |
| **Mobile · 390 px** | [Before](../assets/reviews/2026-12-12-about-the-data/before-mobile.webp) · [Proposed](../assets/reviews/2026-12-12-about-the-data/after-mobile.webp) | [Before](../assets/reviews/2026-12-12-about-the-data/before-mobile-dark.webp) · [Proposed](../assets/reviews/2026-12-12-about-the-data/after-mobile-dark.webp) |
| **Tablet · 768 px** | [Before](../assets/reviews/2026-12-12-about-the-data/before-tablet.webp) · [Proposed](../assets/reviews/2026-12-12-about-the-data/after-tablet.webp) | [Before](../assets/reviews/2026-12-12-about-the-data/before-tablet-dark.webp) · [Proposed](../assets/reviews/2026-12-12-about-the-data/after-tablet-dark.webp) |
| **Desktop · 1440 px** | [Before](../assets/reviews/2026-12-12-about-the-data/before-desktop.webp) · [Proposed](../assets/reviews/2026-12-12-about-the-data/after-desktop.webp) | [Before](../assets/reviews/2026-12-12-about-the-data/before-desktop-dark.webp) · [Proposed](../assets/reviews/2026-12-12-about-the-data/after-desktop-dark.webp) |

## Interaction, motion & verification checks
- **Shared container rail verified:** `h1LeftGutter` measured at `20 px` (mobile), `32 px` (tablet), and `160 px` (desktop, centered 1200 px container) — flush with the header wordmark and page body.
- **Smooth chapter scrolling & purposeful motion:** Clicking any chapter link smoothly scrolls to that chapter heading and moves focus (`behavior: "auto"` under `prefers-reduced-motion: reduce`); accordion chevron rotation is `180 ms` eased; page is still on arrival and scroll.
- **Zero overflow, zero broken images, WCAG 2.2 AA contrast preserved** across all 6 width × theme views.

## Scope for approval
Approving this proposal authorises opening the Claude Code implementation issue (under #580) scoped to `frontend/src/app/(site)/about-the-data/page.tsx`, adding web-resized copies of `07-about-the-data-banner.jpg` via `make resize-images`, and registering those product copies in `docs/assets/README.md`. `about-data.ts` data rules (`ABOUT-01` to `ABOUT-09`) remain unchanged.
