# Chat Widgets & Edge States (`/chat` addendum) — Design Review & Elevation Proposal

**Date:** 13 December 2026
**Status:** Approved by founder (13 December 2026) — addendum to [Chat design review](2026-12-12-chat-review.md), tracker [#580](https://github.com/olaheavy-dev/vestagraph-platform/issues/580) / issue [#600](https://github.com/olaheavy-dev/vestagraph-platform/issues/600)
**Inherits:** Locked visual system from [Pilot visual direction](2026-12-12-pilot-design-direction.md), Lit doorway D1 brand mark (`BrandMark.tsx`), and `<VestagraphLoader />` roofline-trace motif from [Recovery & Loading review](2026-12-13-recovery-screens-review.md)
**Spec reference:** `WCHAT-24`, `WCHAT-27`, `WCHAT-28`, `WCHAT-31`, `WCHAT-54`, `WCHAT-86`, `WCHAT-87`, `WCHAT-89`, `WCHAT-145`–`WCHAT-149`, `WCHAT-153` in `docs/specs/pilot/chat.feature`
**Fixture source:** Real synthetic fixtures read directly from `packages/fixtures/data/postcode-area.json` (`NB1 4XY`, `NB7 1RR`) and `packages/fixtures/generated/council-result.json` (`E06999001`) — zero hand-typed figures (`AGENTS.md` Rule 2)

---

## 1. Scope — Completing the full chat widget & state system

Page 6 ([Chat design review](2026-12-12-chat-review.md)) defined the split-pane `/chat` workspace, first-visit consent card (`WCHAT-112`), and the Nearby widget. This addendum completes the remaining tool-driven widgets and fail-closed edge states so Claude Code has pixel-exact light and dark specs for every interactive state in `#600`:

1. **Multi-agent Comparison Progress Widget (`WCHAT-148`, `WCHAT-149`):**
   - Forest-pine left-accented card using the `<VestagraphLoader size="xs" />` architectural roofline motif + `Stop` button (`≥ 44 px`), vertical 4-step checklist (`Looked up NB1 4XY`, `Looked up NB7 1RR`, `Writing the comparison…`, `Checking the figures`) with polite live-region announcements.
2. **Side-by-Side Compare Table Widget & `"Compare another area"` flow (`WCHAT-54`, `WCHAT-86`, `WCHAT-145`, `WCHAT-146`):**
   - 3-column comparison table (`Topic | NB1 4XY | NB7 1RR`) reading exact fixture values (`£2,160.00` vs `£2,084.40`, `86%` vs `Not known from our sources`, `Decile 3` vs `Decile 6`, flood counts vs `Not known right now`).
   - Clickable named source stamps, `Compare another area` + `Print` actions (`≥ 44 px`), low-balance action note (`Uses up to 3 · 2 left today` when `≤ 3` left), and pinned composer low-balance bar (`2 left today · a comparison uses up to 3`).
   - `"Compare another area"` side-replacement picker (`Replace NB1 4XY` / `Replace NB7 1RR`).
3. **Council Summary Widget (`WCHAT-87`, `WCHAT-153`):**
   - `Northbridge (E06999001)` Band A / Band D (reference, highlighted) / Band H strip (`£1,440` / `£2,160` / `£4,320`), named source stamp, and `Compare with…`, `Open council page`, `Print` actions.
4. **Embedded ChatGPT / Claude MCP Widget Card (Pilot 5):**
   - Self-contained compact card with Lit doorway D1 header, `Sample data: a made-up town` bar, 4-metric grid for `NB1 4XY`, and `Open on Vestagraph ↗` CTA.
5. **Partial / Tool-Failed Widget State (`WCHAT-31`) & Fail-Closed Pause/Budget Banners (`WCHAT-24`, `WCHAT-27`, `WCHAT-28`, `WCHAT-147`):**
   - Row-isolated `Not known from our sources` and amber `Unavailable` pills (never zero or blank, Rule 7).
   - Exact founder-approved pause/budget copy with zero provider error details, zero reopening date on monthly cap, and Area Result panel preserved.
6. **Places Around (Nearby), Schools & Transport Widgets (`NB1 4XY`):**
   - **Places around `NB1 4XY`:** Concentric `400 m` / `800 m` radial mini-map with colour-coded category pins, filter chips (`All`, `Transport`, `Health`, `Shops`, `Schools`, `Parks`), proportional distance bars with walking minutes, named source stamps (`OpenStreetMap`, `NaPTAN`, `DfE GIAS`), and `Compare with…` / `Open full result` / `Print`.
   - **Schools near `NB1 4XY`:** Phase, distance, Ofsted inspection date & framework badges (`DfE GIAS`, `Ofsted`).
   - **Transport & buses:** Nearest stops + live `08:00` route-frequency pills (`12`, `14`, `31` read from `busesPerHour`, `NaPTAN`, `DfT BODS`).

---

## 2. Visual Specimens (Light & Dark)

### Board 1 — Compare Table & Multi-Agent Progress (1440 px)

| Light mode | Dark mode |
| --- | --- |
| ![Compare widgets desktop light](../assets/reviews/2026-12-13-chat-widgets/after-compare-desktop.webp) | ![Compare widgets desktop dark](../assets/reviews/2026-12-13-chat-widgets/after-compare-desktop-dark.webp) |

### Board 2 — Council, MCP Embed, Partial Failure & Pause States (1440 px)

| Light mode | Dark mode |
| --- | --- |
| ![Chat states desktop light](../assets/reviews/2026-12-13-chat-widgets/after-states-desktop.webp) | ![Chat states desktop dark](../assets/reviews/2026-12-13-chat-widgets/after-states-desktop-dark.webp) |

### Board 3 — Places Around (Nearby), Schools & Transport Widgets (1440 px)

| Light mode | Dark mode |
| --- | --- |
| ![Places widgets desktop light](../assets/reviews/2026-12-13-chat-widgets/after-places-desktop.webp) | ![Places widgets desktop dark](../assets/reviews/2026-12-13-chat-widgets/after-places-desktop-dark.webp) |

### Mobile (390 px)

| Compare Mobile Light | States Mobile Light | Places Mobile Light |
| --- | --- | --- |
| ![Compare mobile light](../assets/reviews/2026-12-13-chat-widgets/after-compare-mobile.webp) | ![States mobile light](../assets/reviews/2026-12-13-chat-widgets/after-states-mobile.webp) | ![Places mobile light](../assets/reviews/2026-12-13-chat-widgets/after-places-mobile.webp) |
