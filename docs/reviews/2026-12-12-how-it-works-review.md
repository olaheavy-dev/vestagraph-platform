# How it works (`/how-it-works`) — Design Review & Elevation Proposal

**Date:** 12 December 2026
**Status:** Approved by founder (12 December 2026) — ready for Claude Code implementation under tracker [#580](https://github.com/olaheavy-dev/vestagraph-platform/issues/580)
**Page:** 4 of 10 in the pilot frontend elevation tracker ([#580](https://github.com/olaheavy-dev/vestagraph-platform/issues/580))
**Inherits:** Locked visual system from [Pilot visual direction](2026-12-12-pilot-design-direction.md) (Forest Atlas Header, Warm Paper, Quiet Linen/Slate, shared 1200 px rail, Bricolage Grotesque + Geist + Geist Mono, clay-hearth H1 underline, zero uppercase eyebrows, zero middots, zero captions under atmosphere photos)
**Spec reference:** `HOW-01` to `HOW-14` in `docs/specs/pilot/public-pages.feature`

---

## 1. Diagnosis of the live page

The live `/how-it-works` page (`frontend/src/app/(site)/how-it-works/page.tsx`) delivers all seven required sections with clean, exact copy, but visually reads as an unstyled single-column memo floating in the middle of a 1440 px viewport:

- **No page anchor or editorial presence:** The header opens directly onto a plain single column (`~680 px` wide) with wide empty gutters on desktop and no visual connection to the Forest Atlas Headers now established on Landing, `/area`, and `/about-the-data`.
- **Flat visual weight across very different statements:** *What it never does* — the product's core trust boundary — looks identical to every surrounding paragraph, so a scanning visitor can miss the "no verdicts, no scores, no guessed zeros" promise.
- **Abstract UI explanations without visual specimens:** *What “Not known” and the source stamp mean* and *Report a problem* describe chips, stamps, and choices in prose alone instead of showing calm, non-interactive specimens of what the visitor will actually see on an area page.
- **No jump navigation across the 7 sections:** Visitors looking specifically for *Explain this*, *Use in ChatGPT or Claude*, or *Report a problem* have to scroll through the whole document.

---

## 2. Proposed direction — Editorial Field Guide

Instead of cloning `/area`'s chapter cards or `/about-the-data`'s filterable source ledger, `/how-it-works` uses an **Editorial Field Guide** layout built specifically for reading and reference:

1. **Forest Atlas Header (`#103229` light / `#0C211C` dark) with atmosphere photo:**
   - Carries `← Back to Vestagraph` (`HOW-12`), the single `<h1>How it works</h1>` with a restrained clay-hearth underline (`HOW-01`), and the exact intro sentence (*"What Vestagraph is, where its facts come from and what it will never do."*).
   - Pairs the title on the right with the founder's registered atmosphere photo `docs/assets/imagery/06-home-viewing.jpg` (registered in `docs/assets/README.md` for *"How it works or onboarding"*), with `alt="Illustrative photo: a hand photographing an empty sunlit living room on a phone"` and **no visible caption**.
   - Uses `padding-block` only on `.how-hero-inner` so the shared `.wrap` horizontal rail keeps exact left gutters (`20 px` mobile, `32 px` tablet, `160 px` desktop).
2. **2-column Editorial Field Guide on Warm Paper (`#FAF8F2` / `#0D1117`):**
   - **Sticky left contents rail (`300 px` on desktop; compact top contents card on tablet/mobile):** A `<nav aria-label="On this page">` with numbered `01`–`07` jump links to all seven sections (using `<p class="toc-label">`, never an extra `<h2>`, so `HOW-13` keeps strictly `1` H1 and `7` H2s). Beneath it on desktop sits a quiet card linking to `Check an area →` (`/area`).
   - **Main reading column (`max-width: 720 px`, prose `≤ 62 ch`):** Preserves all **seven sections in exact `HOW-02` order** with every approved sentence from `frontend/src/app/(site)/how-it-works/page.tsx` intact:
     - **01 What Vestagraph is:** Exact copy + a quiet 2-column coverage pair contrasting `England` (*Area facts with source and date, no account needed*) against `Wales, Scotland & Northern Ireland` (`Not yet covered` chip).
     - **02 Where the facts come from:** Exact copy + stand-alone `About the data →` arrow link (`≥ 44 px`). Names no specific source or date (`HOW-04`).
     - **03 What it never does:** Elevated into an amber-tinted **Trust Boundary callout** (`--status-warn-bg` / `--status-warn-border`, 4 px left rule) preserving both `<p data-never-statement>` paragraphs verbatim, plus three concise boundary pills (*No verdicts*, *No scores or rankings*, *No guessed zeros*).
     - **04 What “Not known” and the source stamp mean:** Exact four paragraphs + a **Quiet Linen Specimen Key** showing the dashed `Not known right now` chip, `Not yet covered` chip, and a generic `Named source ↗` stamp (no real source or date named per `HOW-04`).
     - **05 Explain this:** Exact two paragraphs + three quiet pills (*Written in advance*, *Reviewed by a person*, *Not live AI*).
     - **06 Use in ChatGPT or Claude:** Exact paragraph (naming no host setting or plan per `HOW-08`) + stand-alone `Use in ChatGPT or Claude →` arrow link (`≥ 44 px`).
     - **07 Report a problem:** Exact two paragraphs + a calm visual specimen of the three choices (`Wrong`, `Out of date`, `Missing something`) and the stand-alone `Privacy notice →` arrow link (`≥ 44 px`).

---

## 3. Interaction & motion spec

- **Still on arrival and scroll:** No entrance fades, slide-ins, or scroll-reveal animations.
- **Contents rail navigation:** Clicking any item in *On this page* scrolls smoothly to that section (`scroll-behavior: smooth`, `scroll-margin-top: 24px`; instant under `prefers-reduced-motion: reduce`), and an `IntersectionObserver` highlights the active section in the sticky rail with a `150 ms` border/background transition.
- **Hover & focus states:** `150 ms` subtle link and button transitions; crisp visible focus rings across all interactive elements (`≥ 44 px` tap height on every standalone link and button).

---

## 4. Before vs. Proposed visual comparison

### Above the fold (1440 × 900)

| Theme | Before (live `/how-it-works`) | Proposed (Editorial Field Guide) |
| --- | --- | --- |
| Light | ![Before desktop top light](../assets/reviews/2026-12-12-how-it-works/before-top-desktop.webp) | ![After desktop top light](../assets/reviews/2026-12-12-how-it-works/after-top-desktop.webp) |
| Dark | ![Before desktop top dark](../assets/reviews/2026-12-12-how-it-works/before-top-desktop-dark.webp) | ![After desktop top dark](../assets/reviews/2026-12-12-how-it-works/after-top-desktop-dark.webp) |

### Full page — Light mode

| Breakpoint | Before | Proposed |
| --- | --- | --- |
| Desktop (1440 px) | ![Before desktop light](../assets/reviews/2026-12-12-how-it-works/before-desktop.webp) | ![After desktop light](../assets/reviews/2026-12-12-how-it-works/after-desktop.webp) |
| Tablet (768 px) | ![Before tablet light](../assets/reviews/2026-12-12-how-it-works/before-tablet.webp) | ![After tablet light](../assets/reviews/2026-12-12-how-it-works/after-tablet.webp) |
| Mobile (390 px) | ![Before mobile light](../assets/reviews/2026-12-12-how-it-works/before-mobile.webp) | ![After mobile light](../assets/reviews/2026-12-12-how-it-works/after-mobile.webp) |

### Full page — Dark mode

| Breakpoint | Before | Proposed |
| --- | --- | --- |
| Desktop (1440 px) | ![Before desktop dark](../assets/reviews/2026-12-12-how-it-works/before-desktop-dark.webp) | ![After desktop dark](../assets/reviews/2026-12-12-how-it-works/after-desktop-dark.webp) |
| Tablet (768 px) | ![Before tablet dark](../assets/reviews/2026-12-12-how-it-works/before-tablet-dark.webp) | ![After tablet dark](../assets/reviews/2026-12-12-how-it-works/after-tablet-dark.webp) |
| Mobile (390 px) | ![Before mobile dark](../assets/reviews/2026-12-12-how-it-works/before-mobile-dark.webp) | ![After mobile dark](../assets/reviews/2026-12-12-how-it-works/after-mobile-dark.webp) |

---

## 5. Spec & rule verification (`HOW-01` to `HOW-14`)

- **HOW-01 & HOW-02:** Single `<h1>How it works</h1>`, exact intro, and strictly the 7 required `<h2>` sections in the exact spec order (`h1Count: 1`, `h2Count: 7`).
- **HOW-03 to HOW-09:** All existing sentences from `frontend/src/app/(site)/how-it-works/page.tsx` preserved verbatim; no specific source, date, host setting, or plan is named; zero figures quoted.
- **HOW-10 & Rule 4:** Automated DOM check confirmed zero occurrences of `"verified"` or `"approved"`, and `"safe"` appears only inside `<p data-never-statement>`.
- **HOW-11:** Uses one registered atmosphere photo (`06-home-viewing.jpg`, recorded in `docs/assets/README.md`) with `"Illustrative photo:"` alt text and no visible caption; zero extra illustrations added.
- **HOW-12, HOW-13 & HOW-14:** `← Back to Vestagraph` present; `≥ 44 px` tap targets on all standalone links/buttons; zero horizontal overflow at 390 / 768 / 1440 px; verified `h1` left gutters (`20 px` / `32 px` / `160 px`); identical content in light and dark themes.
