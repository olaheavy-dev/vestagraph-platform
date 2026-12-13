# Privacy notice (`/privacy`) — Design Review & Elevation Proposal

**Date:** 13 December 2026
**Status:** Approved by founder (13 December 2026) — ready for Claude Code implementation under tracker [#580](https://github.com/olaheavy-dev/vestagraph-platform/issues/580)
**Page:** 8 of 10 in the pilot frontend elevation tracker ([#580](https://github.com/olaheavy-dev/vestagraph-platform/issues/580))
**Inherits:** Locked visual system from [Pilot visual direction](2026-12-12-pilot-design-direction.md) (Forest Atlas Header, Warm Paper, Quiet Linen/Slate, shared 1200 px rail, Bricolage Grotesque + Geist + Geist Mono, clay-hearth H1 underline, zero uppercase eyebrows, zero middots)
**Spec reference:** `PRIV-01` to `PRIV-25` in `docs/specs/pilot/public-pages.feature` (decisions 0065, 0069; `SE-07`, `SE-13`)

---

## 1. Diagnosis & ICO-style Layered Privacy direction

The live `/privacy` page (`frontend/src/app/(site)/privacy/page.tsx`) is legally rigorous — already trimmed to only what is live today (`SE-13`) — but rendering all 11 UK GDPR Article 13 sections fully expanded creates a **5,600 px** wall of text.

Following founder approval (13 Dec 2026: *"go for it"*), this proposal applies the **ICO's layered privacy notice** pattern — shrinking the initial desktop height from **5,600 px to 1,858 px** while keeping **100% of every legally required sentence verbatim** in the implementation:

1. **Forest Atlas Header (`#103229` light / `#0C211C` dark):**
   - `← Back to Vestagraph`, single `<h1>Privacy notice</h1>` with clay-hearth underline, exact unfinished-notice intro, and 3 factual chips (`No accounts or cookies`, `Postcodes never logged`, `Private individual controller`; the built page carries the controller's name per decision 0065, omitted from review files and screenshots).
   - Verified `20 / 32 / 160 px` left gutters.
2. **Band 1 (Warm Paper) — Essentials Open (`01 Who we are` & `02 What we collect and what we never collect`):**
   - Two clean side-by-side cards so every visitor sees who runs Vestagraph and what is never collected immediately.
3. **Band 2 (Quiet Linen) — Layered Processing Disclosures (`03`–`09`):**
   - All 7 processing sections (`Checking an area`, `Remembering things on your device`, `Report a problem counts`, `The bot check`, `Rate limits`, `Links to other sites`, `Hosting and security`) sit in clean collapsible `<details>` rows (closed by default).
   - Each closed bar surfaces its **lawful basis pill** (`Legitimate interests`, `Consent (PECR)`) and **retention summary** (`Dropped immediately`, `Off by default; max 12 months`, `Memory now; 90 days in DB`, etc.), while expanding any row reveals the **full verbatim Article 13 copy** from `frontend/src/app/(site)/privacy/page.tsx`.
4. **Band 3 (Warm Paper) — Rights & Contact Open (`10 Your rights` & `11 Contact`):**
   - Side-by-side cards keeping `Your rights` (including the right to object and ICO complaint link) and `Contact` (`privacy@vestagraph.co.uk`, legal obligation basis, and the exact hatched `SE-07` `Placeholder` box for the mail service) always visible.

---

## 2. Interaction & motion spec

- **Still on arrival and scroll:** Zero entrance animations or ambient motion.
- **Disclosure toggles:** Native `<details>` / `<summary>` rows with `150 ms` hover/chevron feedback (instant under `prefers-reduced-motion: reduce`), `≥ 44 px` tap targets, and keyboard-accessible focus rings.
- **Heading & test compatibility (`PRIV-16`, `PRIV-17`):** Preserves strictly `1` H1 and all `11` live H2 headings in exact order, zero overflow at 390 / 768 / 1440 px, and WCAG 2.2 AA contrast in both themes. (Note for Claude Code: in `frontend/src/app/(site)/privacy/page.tsx`, preserve every sentence verbatim inside the `<details>` bodies and confirm whether any Playwright `PRIV-*` test expects a section to be opened first before asserting its body text.)

---

## 3. Before vs. Proposed visual comparison

### Above the fold (1440 × 900)

| Theme | Before (live `/privacy`) | Proposed (Layered Privacy Notice) |
| --- | --- | --- |
| Light | ![Before desktop top light](../assets/reviews/2026-12-13-privacy/before-top-desktop.webp) | ![After desktop top light](../assets/reviews/2026-12-13-privacy/after-top-desktop.webp) |
| Dark | ![Before desktop top dark](../assets/reviews/2026-12-13-privacy/before-top-desktop-dark.webp) | ![After desktop top dark](../assets/reviews/2026-12-13-privacy/after-top-desktop-dark.webp) |

### Full page — Light mode

| Breakpoint | Before | Proposed |
| --- | --- | --- |
| Desktop (1440 px) | ![Before desktop light](../assets/reviews/2026-12-13-privacy/before-desktop.webp) | ![After desktop light](../assets/reviews/2026-12-13-privacy/after-desktop.webp) |
| Tablet (768 px) | ![Before tablet light](../assets/reviews/2026-12-13-privacy/before-tablet.webp) | ![After tablet light](../assets/reviews/2026-12-13-privacy/after-tablet.webp) |
| Mobile (390 px) | ![Before mobile light](../assets/reviews/2026-12-13-privacy/before-mobile.webp) | ![After mobile light](../assets/reviews/2026-12-13-privacy/after-mobile.webp) |

### Full page — Dark mode

| Breakpoint | Before | Proposed |
| --- | --- | --- |
| Desktop (1440 px) | ![Before desktop dark](../assets/reviews/2026-12-13-privacy/before-desktop-dark.webp) | ![After desktop dark](../assets/reviews/2026-12-13-privacy/after-desktop-dark.webp) |
| Tablet (768 px) | ![Before tablet dark](../assets/reviews/2026-12-13-privacy/before-tablet-dark.webp) | ![After tablet dark](../assets/reviews/2026-12-13-privacy/after-tablet-dark.webp) |
| Mobile (390 px) | ![Before mobile dark](../assets/reviews/2026-12-13-privacy/before-mobile-dark.webp) | ![After mobile dark](../assets/reviews/2026-12-13-privacy/after-mobile-dark.webp) |

---

## 4. Verification checks

- **Legal & copy integrity (`Rule 1`, `SE-07`, `SE-13`, `0065`, `0069`):** All 11 live `<h2>` headings and the `SE-02` hatched placeholder preserved; zero legal positions invented.
- **Responsive layout & gutters:** `h1Count: 1`, `h2Count: 11`, zero horizontal overflow at 390 / 768 / 1440 px, verified `h1` left gutters (`20 px` / `32 px` / `160 px`), and full light/dark parity.
