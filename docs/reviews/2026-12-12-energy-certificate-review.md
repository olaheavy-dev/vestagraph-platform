# Check an energy certificate (`/energy-certificate`) — Design Review & Elevation Proposal

**Date:** 12 December 2026
**Status:** Approved by founder (12 December 2026) — ready for Claude Code implementation under tracker [#580](https://github.com/olaheavy-dev/vestagraph-platform/issues/580)
**Page:** 5 of 10 in the pilot frontend elevation tracker ([#580](https://github.com/olaheavy-dev/vestagraph-platform/issues/580))
**Inherits:** Locked visual system from [Pilot visual direction](2026-12-12-pilot-design-direction.md) (Forest Atlas Header, Warm Paper, Quiet Linen/Slate, shared 1200 px rail, Bricolage Grotesque + Geist + Geist Mono, clay-hearth H1 underline, zero uppercase eyebrows, zero middots)
**Spec reference:** `ENERGY-01` to `ENERGY-60` in `docs/specs/pilot/energy-certificate.feature`
**Fixture source:** `packages/fixtures/generated/energy-certificate-result.json` (synthetic sample `0000-0000-0000-0000-0001`; zero hand-typed figures per `AGENTS.md` Rule 2)

---

## 1. Diagnosis of the live page

On `main`, `/energy-certificate` is currently a draft stub (`Placeholder · Page: Page not built yet (#86)`). Because the landing page and area results link directly here, this review defines the full target design for both the **empty lookup state** (`ENERGY-02`, `ENERGY-03`) and the **shown certificate dossier** (`ENERGY-10`–`ENERGY-19`, `ENERGY-43`, `ENERGY-45`), while documenting every required notice and privacy guard (`ENERGY-20`–`ENERGY-60`).

---

## 2. Proposed direction — Certificate Lookup & Building Performance Dossier

Rather than repeating `/area`'s chapter list or `/how-it-works`'s text guide, `/energy-certificate` uses a dedicated **Certificate Lookup & Building Performance Dossier** layout built around the official UK EPC structure:

1. **Forest Atlas Lookup Header (`#103229` light / `#0C211C` dark):**
   - Carries `← Back to Vestagraph`, the single `<h1>Check an energy certificate</h1>` with clay-hearth underline (`ENERGY-02`, `ENERGY-57`), and a unified `POST` lookup bar (`autocomplete="off"`, `inputmode="numeric"`, `Geist Mono` input + high-contrast mint `Search` button, `≥ 48 px` tall).
   - Helper line directly underneath: *"The number is on the certificate. If you don’t have it, you can find it on GOV.UK."* + `Find an energy certificate (gov.uk) ↗` (`ENERGY-03`).
   - Subtle privacy chips (`No address shown or stored`, `Sent only to the GOV.UK register`) matching `ENERGY-37`, `ENERGY-41`, and `ENERGY-60`.
   - Uses `padding-block` only on `.epc-hero-inner` so the shared `.wrap` rail keeps exact left gutters (`20 px` mobile, `32 px` tablet, `160 px` desktop).
2. **Empty state (`after-empty-desktop.webp`):**
   - Shows zero ratings, costs, addresses, or postcodes (`ENERGY-02`), and places three calm Quiet Linen orientation cards below the lookup header explaining *What a lookup shows*, *How old it is*, and *Nothing stored* (carrying the exact `ENERGY-60` line).
3. **Shown Certificate Dossier (sample `0000-0000-0000-0000-0001` from `energy-certificate-result.json`):**
   - **Metadata strip (`ENERGY-12`, `ENERGY-13`, `ENERGY-45`):** `Sample data` badge + made-up example note, clean property & date pills (`Flat (Mid-Terrace)`, `55 m²`, `Inspected 4 April 2025`, `Valid until 4 April 2035` — zero address or postcode), paired with `Print or save as PDF` and `EPC register ↗` (linking to the GOV.UK search page with no certificate number per `ENERGY-39`).
   - **Top 2-column grid (stacked on mobile/tablet):**
     - **Energy rating (`ENERGY-11`):** Headline `Current E 50 → Potential C 72` above a clean UK A–G horizontal EPC band scale (`A 92+` through `G 1–20`) with `Current` (`50`) and `Potential` (`72`) pinned on bands `E` and `C`. Zero verdict words of our own (`ENERGY-42`).
     - **Running costs (`ENERGY-14`, `ENERGY-15`):** Exact heading *"Running costs (the certificate’s estimates, not your bills)"*, 3-row tabular ledger (`Heating`, `Hot water`, `Lighting` — `Current → Potential` a year), strictly **no total row** and **no comparison** with an average home or area.
   - **The home, part by part (`ENERGY-16`):** 2-column desktop / 1-column mobile card grid of all six parts (`Walls`, `Windows`, `Main heating`, `Heating controls`, `Hot water`, `Lighting`), each pairing its exact description with visual 5-star icons **and** explicit text (`1 of 5 stars`, `3 of 5 stars`, `4 of 5 stars`).
   - **Suggested improvements (`ENERGY-17`–`ENERGY-19`):** Exact heading *"Suggested improvements (the certificate’s, in its order)"* + *"Estimates from the certificate, not quotes and not your bills."*, numbered `1`–`3` strictly in `sequence` order with `Indicative cost` and `Typical saving` a year. No total added and no `"recommended"` / `"best"` / `"worthwhile"` labels.
   - **Quiet footer reference strip (founder decision, 12 Dec 2026: *"Remove it completely"*):** Removes the on-page *How we got this* disclosure box to avoid duplicating `/about-the-data` and `/privacy`, replacing it with a single slim line carrying the `ENERGY-60` lookup note plus direct `About the data →` and `Privacy notice →` links. **Spec follow-up for implementation:** update `ENERGY-43` (and the *How we got this* mention in `ENERGY-60`) in `docs/specs/pilot/energy-certificate.feature` to reflect this founder decision.

---

## 3. Edge states & interaction/motion spec

- **Checking state (`ENERGY-09`):** Skeleton in the shape of the dossier cards (no spinner; `FE-64`), `Search` button changes to `Checking` and disables double-submit; skeleton shimmer disabled under `prefers-reduced-motion: reduce`.
- **Format errors (`ENERGY-04`–`ENERGY-08`):** Spaces/dashes ignored; 19/21 digits or letters show inline error under the field (`"A certificate number has 20 digits. Check the number and try again."`) keeping typed value and focus, announced via `aria-live`.
- **Certificate notices (`ENERGY-20`–`ENERGY-36`):**
  - Older than 10 years (`0002`, `0008`), replaced (`0003` — no `Valid until`, GOV.UK pointer), or cancelled (`0004` — no `Valid until`, no pointer) render an amber notice banner directly above the top 2-column grid while keeping the certificate facts below.
  - Non-domestic (`0005`), Wales (`0006`), Not found (`ENERGY-32`), and Unavailable / 429 (`ENERGY-33`, `ENERGY-34`) render a single calm state panel with the GOV.UK link and zero ratings/costs/print button.
  - Missing fields on older schemas (`0007`) render `"Not on this certificate"` in dashed gap style, never blank or zero (`ENERGY-36`).
- **Motion:** Still on arrival and scroll; figures never animate; `150–200 ms` hover/focus/disclosure transitions only.

---

## 4. Before vs. Proposed visual comparison

### Above the fold (1440 × 900)

| Theme | Before (live draft stub) | Proposed (Shown certificate dossier) |
| --- | --- | --- |
| Light | ![Before desktop top light](../assets/reviews/2026-12-12-energy-certificate/before-top-desktop.webp) | ![After desktop top light](../assets/reviews/2026-12-12-energy-certificate/after-top-desktop.webp) |
| Dark | ![Before desktop top dark](../assets/reviews/2026-12-12-energy-certificate/before-top-desktop-dark.webp) | ![After desktop top dark](../assets/reviews/2026-12-12-energy-certificate/after-top-desktop-dark.webp) |

### Empty state (before search, 1440 px)

| Light | Dark |
| --- | --- |
| ![Proposed empty desktop light](../assets/reviews/2026-12-12-energy-certificate/after-empty-desktop.webp) | ![Proposed empty desktop dark](../assets/reviews/2026-12-12-energy-certificate/after-empty-desktop-dark.webp) |

### Full page — Light mode

| Breakpoint | Before | Proposed |
| --- | --- | --- |
| Desktop (1440 px) | ![Before desktop light](../assets/reviews/2026-12-12-energy-certificate/before-desktop.webp) | ![After desktop light](../assets/reviews/2026-12-12-energy-certificate/after-desktop.webp) |
| Tablet (768 px) | ![Before tablet light](../assets/reviews/2026-12-12-energy-certificate/before-tablet.webp) | ![After tablet light](../assets/reviews/2026-12-12-energy-certificate/after-tablet.webp) |
| Mobile (390 px) | ![Before mobile light](../assets/reviews/2026-12-12-energy-certificate/before-mobile.webp) | ![After mobile light](../assets/reviews/2026-12-12-energy-certificate/after-mobile.webp) |

### Full page — Dark mode

| Breakpoint | Before | Proposed |
| --- | --- | --- |
| Desktop (1440 px) | ![Before desktop dark](../assets/reviews/2026-12-12-energy-certificate/before-desktop-dark.webp) | ![After desktop dark](../assets/reviews/2026-12-12-energy-certificate/after-desktop-dark.webp) |
| Tablet (768 px) | ![Before tablet dark](../assets/reviews/2026-12-12-energy-certificate/before-tablet-dark.webp) | ![After tablet dark](../assets/reviews/2026-12-12-energy-certificate/after-tablet-dark.webp) |
| Mobile (390 px) | ![Before mobile dark](../assets/reviews/2026-12-12-energy-certificate/before-mobile-dark.webp) | ![After mobile dark](../assets/reviews/2026-12-12-energy-certificate/after-mobile-dark.webp) |

---

## 5. Verification checks

- **Fixture integrity (Rule 2):** All figures, ratings, dates, parts, and improvements are read directly from `packages/fixtures/generated/energy-certificate-result.json` (`0000-0000-0000-0000-0001`).
- **Voice guard (`ENERGY-42`, Rule 4):** Automated DOM check confirmed zero occurrences of `"good"`, `"bad"`, `"safe"`, `"verified"`, `"approved"`, or `"recommended"` across all 8 proposed views.
- **Responsive layout & gutters:** Zero horizontal overflow at 390 / 768 / 1440 px; verified `h1` left gutters (`20 px` / `32 px` / `160 px`); identical content across light and dark themes.
