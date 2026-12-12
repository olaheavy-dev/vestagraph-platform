# Ask about an area in the chat (`/chat`) — Design Review & Elevation Proposal

**Date:** 12 December 2026
**Status:** Approved by founder (12 December 2026) — ready for Claude Code implementation under tracker [#580](https://github.com/olaheavy-dev/vestagraph-platform/issues/580)
**Page:** 6 of 10 in the pilot frontend elevation tracker ([#580](https://github.com/olaheavy-dev/vestagraph-platform/issues/580))
**Inherits:** Locked visual system from [Pilot visual direction](2026-12-12-pilot-design-direction.md) (Forest Atlas Header, Warm Paper, Quiet Linen/Slate, Bricolage Grotesque + Geist + Geist Mono, clay-hearth H1/postcode underline, zero uppercase eyebrows, zero middots)
**Spec reference:** `WCHAT-01` to `WCHAT-164` in `docs/specs/pilot/chat.feature` and `docs/superpowers/specs/2026-11-21-anonymous-chat-design.md` (decisions 0063, 0064)
**Fixture source:** Synthetic postcode `NB1 4XY` read directly from `packages/fixtures/generated/area-result.json` and `packages/fixtures/data/postcode-area.json` (zero hand-typed figures per `AGENTS.md` Rule 2)

---

## 1. Diagnosis of the live page

On `main`, `/chat` is currently a draft stub (`Placeholder · Page: Page not built yet (#86)`). Because the anonymous chat is the pilot's primary showcase of sourced AI + tool-driven widgets (decisions 0063 and 0064), this review defines both the **first-visit consent state** (`WCHAT-06`, `WCHAT-112`) and the **active split-pane chat workspace** (`WCHAT-01`–`WCHAT-08`, `WCHAT-12`–`WCHAT-13`, `WCHAT-86`–`WCHAT-89`) across desktop, tablet, and phone in both light and dark mode.

---

## 2. Proposed direction — Sourced Split-Pane AI Workspace

Rather than a generic full-screen chatbot or a cluttered multi-sidebar dashboard, `/chat` uses a focused **Split-Pane Workspace** with **no left sidebar** (decisions 0063, `WCHAT-01`, `WCHAT-03`):

1. **Forest Atlas Workspace Topbar + 14-Day Disclaimer Strip (`WCHAT-08`, `WCHAT-03`):**
   - Topbar (`#103229` light / `#0C211C` dark): `vestagraph` wordmark, mint **`AI` badge** + *"Answers are written by AI from the sources below"*, `← Back to area result` (desktop/tablet), `Display`, and **`New chat`** (`≥ 44 px` targets, zero menu drawer on mobile).
   - Slim Forest Atlas Foot strip directly underneath: *"Messages are kept 14 days to fix problems. Please don’t share personal or health details. Privacy notice ↗"* (`WCHAT-08`, `WCHAT-164`).
2. **First-Visit Consent Gate (`after-consent-desktop.webp`, `WCHAT-06`, `WCHAT-112`–`WCHAT-114`):**
   - Renders the exact founder-approved `WCHAT-112` wording verbatim inside a crisp spruce-topped card (*Ask about NB1 4XY*, Vestagraph + Anthropic's Claude, 30-day / 2-year / 14-day keeping periods, withdraw via `privacy@vestagraph.co.uk`, `Privacy notice ↗`, *"15 messages a day. A comparison uses up to 3."*).
   - Primary CTA button reads **`Agree and start chat`** (switches to `Checking…` with no spinner while invisible ALTCHA runs; double-tap safe per `WCHAT-114`).
   - Suggested starts and composer remain visibly disabled below until the visitor taps the consent button.
3. **Active Split-Pane Workspace (`after-desktop.webp`, `WCHAT-01`–`WCHAT-05`):**
   - **Left/Centre Chat Thread + Pinned Composer on Warm Paper (`#FAF8F2` / `#0D1117`):**
     - Sourced AI replies quote exact `NB1 4XY` figures from tool results and embed the **Live Nearby Widget** (`WCHAT-12`, `WCHAT-13`) with proportional distance bars, walking minutes, `Sample data` badge, source stamps, and `≥ 44 px` action buttons (**`Compare with…`**, **`Open full result`**, **`Print`**).
     - Pinned bottom composer dock with suggested follow-up chips, input + `Send` button, and a quiet status line (*"14 of 15 messages left today. A comparison uses up to 3."* / *"No history stored"*).
   - **Right Side Panel Region on Quiet Linen (`#F1EDE3` / `#121922`, desktop `1024 px+`, `WCHAT-01`, `WCHAT-02`):**
     - Labelled `<aside aria-label="Area result for NB1 4XY">` with **`NB1 4XY`** (clay-hearth underline), factual `16 of 16 covered` plaque, compact At-a-glance topic cards pulled from `area-result.json` + `postcode-area.json`, and `Open full area page ↗`.
     - On **phone (390 px)** and **tablet (768 px)**, the chat fills full width (`WCHAT-03`) with a compact `NB1 4XY` context bar at the top whose **`Open full result`** button opens the area result as a focus-trapped modal sheet (`WCHAT-04`, `WCHAT-05`).

---

## 3. Interaction, streaming & edge-state spec

- **Sentence-by-sentence streaming & guard (`WCHAT-09`–`WCHAT-11`):** Sentences appear only after passing the output guard (never half-sentences); guard-stopped sentences never appear and end with `"Couldn't answer that one · Try asking another way"`.
- **No spinners (`WCHAT-90`, `WCHAT-109`):** Tool widgets show structural skeletons while loading; button labels change in place (`Checking…`, `Comparing…`, `Stop`); skeleton shimmer pauses under `prefers-reduced-motion: reduce`.
- **Comparison progress (`WCHAT-148`, `WCHAT-149`):** Multi-agent comparisons show a calm vertical step checklist with a `Stop` control in the composer.
- **Caps & pauses (`WCHAT-23`–`WCHAT-29`, `WCHAT-123`–`WCHAT-142`):** Respect exact priority order (`unavailable` → `monthly cap` → `daily cap` → `visitor's 15` → `rate limit` → `turn limit`); arriving while paused replaces the consent card with the pause panel and a link back to `/area`.
- **Motion:** Still on arrival and scroll; `150–250 ms` modal sheet open/close and hover/focus transitions only; all disabled under `prefers-reduced-motion: reduce`.

---

## 4. Before vs. Proposed visual comparison

### Above the fold (1440 × 900)

| Theme | Before (live draft stub) | Proposed (Active split-pane workspace) |
| --- | --- | --- |
| Light | ![Before desktop top light](../assets/reviews/2026-12-12-chat/before-top-desktop.webp) | ![After desktop top light](../assets/reviews/2026-12-12-chat/after-top-desktop.webp) |
| Dark | ![Before desktop top dark](../assets/reviews/2026-12-12-chat/before-top-desktop-dark.webp) | ![After desktop top dark](../assets/reviews/2026-12-12-chat/after-top-desktop-dark.webp) |

### First-visit consent state (`WCHAT-112`, 1440 px)

| Light | Dark |
| --- | --- |
| ![Proposed consent desktop light](../assets/reviews/2026-12-12-chat/after-consent-desktop.webp) | ![Proposed consent desktop dark](../assets/reviews/2026-12-12-chat/after-consent-desktop-dark.webp) |

### Full page — Light mode

| Breakpoint | Before | Proposed |
| --- | --- | --- |
| Desktop (1440 px) | ![Before desktop light](../assets/reviews/2026-12-12-chat/before-desktop.webp) | ![After desktop light](../assets/reviews/2026-12-12-chat/after-desktop.webp) |
| Tablet (768 px) | ![Before tablet light](../assets/reviews/2026-12-12-chat/before-tablet.webp) | ![After tablet light](../assets/reviews/2026-12-12-chat/after-tablet.webp) |
| Mobile (390 px) | ![Before mobile light](../assets/reviews/2026-12-12-chat/before-mobile.webp) | ![After mobile light](../assets/reviews/2026-12-12-chat/after-mobile.webp) |

### Full page — Dark mode

| Breakpoint | Before | Proposed |
| --- | --- | --- |
| Desktop (1440 px) | ![Before desktop dark](../assets/reviews/2026-12-12-chat/before-desktop-dark.webp) | ![After desktop dark](../assets/reviews/2026-12-12-chat/after-desktop-dark.webp) |
| Tablet (768 px) | ![Before tablet dark](../assets/reviews/2026-12-12-chat/before-tablet-dark.webp) | ![After tablet dark](../assets/reviews/2026-12-12-chat/after-tablet-dark.webp) |
| Mobile (390 px) | ![Before mobile dark](../assets/reviews/2026-12-12-chat/before-mobile-dark.webp) | ![After mobile dark](../assets/reviews/2026-12-12-chat/after-mobile-dark.webp) |

---

## 5. Verification checks

- **Fixture integrity (Rule 2):** All `NB1 4XY` places, distances, walking minutes, and topic counts are read directly from `packages/fixtures/generated/area-result.json` and `packages/fixtures/data/postcode-area.json`.
- **Voice & consent guards (`WCHAT-67`, `WCHAT-112`, Rule 4):** Automated DOM check confirmed zero occurrences of `"good"`, `"bad"`, `"safe"`, `"verified"`, `"approved"`, or `"recommended"`, and exact `WCHAT-112` consent text on the consent view.
- **Responsive layout:** Zero horizontal overflow at 390 / 768 / 1440 px, `≥ 44 px` tap targets on every control, no sidebar or phone menu drawer (`WCHAT-01`, `WCHAT-03`), and full light/dark parity.
