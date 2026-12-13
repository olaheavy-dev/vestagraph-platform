# Recovery & Loading states (`not-found`, `error`, `loading`) — Design Review & Elevation Proposal

**Date:** 13 December 2026
**Status:** Approved by founder (13 December 2026) — ready for Claude Code implementation under tracker [#580](https://github.com/olaheavy-dev/vestagraph-platform/issues/580)
**Page:** 10 of 10 in the pilot frontend elevation tracker ([#580](https://github.com/olaheavy-dev/vestagraph-platform/issues/580))
**Inherits:** Locked visual system from [Pilot visual direction](2026-12-12-pilot-design-direction.md) (Forest Atlas Header, Warm Paper, Quiet Linen/Slate, shared 1200 px rail, Bricolage Grotesque + Geist + Geist Mono, clay-hearth H1 underline, zero uppercase eyebrows, zero middots)
**Files covered:** `frontend/src/app/not-found.tsx`, `frontend/src/app/error.tsx`, `frontend/src/app/global-error.tsx`, `frontend/src/app/error-message.tsx`, `frontend/src/app/(site)/loading.tsx` (new), `frontend/src/components/VestagraphLoader.tsx` (new)

---

## 1. Diagnosis & Bespoke Papercraft + Engineered Loading direction

The live recovery pages (`not-found.tsx` and `error-message.tsx`) leave visitors on bare, unframed text blocks, and there is no unified loading state across route transitions, postcode/EPC lookups, or chat thinking.

Following founder feedback (13 Dec 2026: *"i want well thought out illustrations for these pages, including a loading component too. high class well thought and properly engineered"*), this proposal introduces **two bespoke cut-paper architectural illustrations** matching Vestagraph's papercraft identity (started with `speaking-street.webp` on Page 7) plus a **zero-CLS engineered loading system**:

### Screen 1 — `404` Page not found (`not-found.tsx`)
1. **Forest Atlas Hero with floating papercraft diorama (`not-found-street.webp`):**
   - Left column: monospace `404` pill, single `<h1>Page not found</h1>` with clay-hearth underline, exact intro (`"There is nothing at this address. It may have moved, or the link may be wrong."`), and high-contrast cream primary CTA **`Go to the home page →`** (`href="/"`, `48 px` target height).
   - Right column: bespoke transparent cut-paper illustration `not-found-street.webp` (two Georgian terracotta-and-pine townhouses flanking an empty dashed plot with a folded paper map and brass compass) floating directly on the Forest Atlas Hero with zero inner box.
2. **Warm Paper 3-column wayfinding band (`Or jump straight to`):**
   - Three crisp destination cards (**Check an area** `/area`, **Energy certificate** `/energy-certificate`, **How it works** `/how-it-works`) so a lost visitor is one click from a useful tool.
   - Preserves all `not-found.test.tsx` assertions (`banner`, `main`, `contentinfo`, `Skip to main content`, `Go to the home page`).

### Screen 2 — Unexpected error (`error.tsx`, `global-error.tsx`, `error-message.tsx`)
1. **Self-contained standalone layout** — minimal Forest Atlas brand bar (`vestagraph` link to `/`), zero dependency on `SiteShell` or client providers so `global-error.tsx` works even if the root layout throws.
2. **Centered 2-column Recovery Stage (`max-width: 960 px`):**
   - **Left column:** Calm clay-hearth top accent rule, `Unexpected error` pill, `<h1>Something went wrong</h1>` with clay-hearth underline, exact copy, monospace `Reference: <digest>` ticket box with `44 px` `Copy reference` button (only shown when a server `digest` exists; never exposes `error.message`), and `Try again` (`48 px` primary button) + `Go to the home page →` escape link.
   - **Right column:** Quiet Linen/Slate showcase recess holding bespoke transparent cut-paper illustration `error-blueprint.webp` (a miniature English terrace calmly paused mid-assembly with its terracotta roof lifted slightly beside a rolled blueprint and brass ruler).

### Screen 3 — Engineered Loading System (`loading.tsx` + `<VestagraphLoader />`)
1. **Architectural roofline-trace SVG (`<VestagraphLoader />`):**
   - A lightweight inline SVG tracing an English terraced roofline (`stroke-dashoffset` CSS keyframe loop in mint `#9EE0BE` / forest pine `#153F35` with a warm terracotta window accent `#E49A74` / `#C76D45`).
   - **Motion accessibility:** Automatically falls back to a calm static emblem under `@media (prefers-reduced-motion: reduce)`.
   - **Screen-reader semantics:** Uses `role="status" aria-live="polite"` with concise, factual copy (`"Checking official records…"`).
2. **Route-level `loading.tsx` (zero-CLS App Router suspense boundary):**
   - Anchored Forest Atlas Header with the roofline loader + hairline progress bar along its bottom edge.
   - Below on Warm Paper: structure-matched metric strip + asymmetric 2-column dossier skeletons with warm directional shimmer (`#ECE7DC → #F6F3EB` light / `#1A232E → #243140` dark) so content lands in place with zero layout shift.
3. **Three reusable variants:**
   - `loading.tsx` (Route transition)
   - `<VestagraphLoader size="sm" label="Looking up NB1 4XY…" />` (Inline Area / EPC lookup)
   - `<VestagraphLoader size="xs" label="Checking sources for this area…" />` (Chat thinking indicator)

---

## 2. Matched Before vs. Proposed Visuals

### 404 — Desktop Light & Dark (1440 px)

| Before (current `main`) | Proposed (Papercraft 404 Hero + Wayfinding) |
| --- | --- |
| ![Before 404 desktop light](../assets/reviews/2026-12-13-recovery-screens/before-404-desktop.webp) | ![Proposed 404 desktop light](../assets/reviews/2026-12-13-recovery-screens/after-404-desktop.webp) |
| ![Before 404 desktop dark](../assets/reviews/2026-12-13-recovery-screens/before-404-desktop-dark.webp) | ![Proposed 404 desktop dark](../assets/reviews/2026-12-13-recovery-screens/after-404-desktop-dark.webp) |

### Error — Desktop Light & Dark (1440 px)

| Before (current `ErrorMessage`) | Proposed (Illustrated Standalone Error Stage) |
| --- | --- |
| ![Before error desktop light](../assets/reviews/2026-12-13-recovery-screens/before-error-desktop.webp) | ![Proposed error desktop light](../assets/reviews/2026-12-13-recovery-screens/after-error-desktop.webp) |
| ![Before error desktop dark](../assets/reviews/2026-12-13-recovery-screens/before-error-desktop-dark.webp) | ![Proposed error desktop dark](../assets/reviews/2026-12-13-recovery-screens/after-error-desktop-dark.webp) |

### Loading System — Desktop Light & Dark (1440 px)

| Proposed Loading Light (1440 px) | Proposed Loading Dark (1440 px) |
| --- | --- |
| ![Proposed loading desktop light](../assets/reviews/2026-12-13-recovery-screens/after-loading-desktop.webp) | ![Proposed loading desktop dark](../assets/reviews/2026-12-13-recovery-screens/after-loading-desktop-dark.webp) |

---

## 3. Implementation notes for Claude Code

- **Bespoke assets to bundle into `frontend/public/images/`:**
  - `docs/assets/reviews/2026-12-13-recovery-screens/not-found-street.webp` → `frontend/public/images/not-found-street.webp` (`alt=""` decorative beside the `Page not found` heading).
  - `docs/assets/reviews/2026-12-13-recovery-screens/error-blueprint.webp` → `frontend/public/images/error-blueprint.webp` (`alt=""` decorative beside `Something went wrong`).
- **Test invariants to preserve:**
  - `not-found.test.tsx`: `banner`, `main` containing `h1` `"Page not found"`, `contentinfo`, `"Skip to main content"`, link `"Go to the home page"` (`href="/"`), text matching `/There is nothing at this address/`.
  - `error-message.test.tsx`: `h1` `"Something went wrong"`, shows `digest` when present and hides `Reference:` when absent, never renders `error.message`, `"Try again"` button invokes `retry()`.
- **Global error safety:** Keep `ErrorMessage` self-contained without importing `SiteShell` or client context hooks so `global-error.tsx` works even if the root layout throws.
- **Loading engineering:** Implement `<VestagraphLoader />` as a zero-dependency Server/Client-safe SVG + CSS-keyframe component (`prefers-reduced-motion: reduce` disables trace and shimmer animations) and wire `frontend/src/app/(site)/loading.tsx` plus inline lookup/chat states.
