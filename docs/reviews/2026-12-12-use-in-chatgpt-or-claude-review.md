# Use in ChatGPT or Claude (`/use-in-chatgpt-or-claude`) — Design Review & Elevation Proposal

**Date:** 12 December 2026
**Status:** Approved by founder (13 December 2026) — ready for Claude Code implementation under tracker [#580](https://github.com/olaheavy-dev/vestagraph-platform/issues/580)
**Page:** 7 of 10 in the pilot frontend elevation tracker ([#580](https://github.com/olaheavy-dev/vestagraph-platform/issues/580))
**Inherits:** Locked visual system from [Pilot visual direction](2026-12-12-pilot-design-direction.md) (Forest Atlas Header, Warm Paper, Quiet Linen/Slate, shared 1200 px rail, Bricolage Grotesque + Geist + Geist Mono, clay-hearth H1 underline, transparent papercraft artwork floating directly on the surface without inner boxes, zero uppercase eyebrows, zero middots)
**Spec reference:** `HOWTO-01` to `HOWTO-40` in `docs/specs/pilot/use-in-chatgpt-or-claude.feature` (decisions 0056, 0057)

---

## 1. Diagnosis & elevated visual direction

On `main`, `/use-in-chatgpt-or-claude` is currently a draft stub (`Placeholder · Page: Page not built yet (#86)`). After iterating through essay, diagram, and single-step wizard studies, this proposal combines **Vestagraph's signature papercraft illustration craft** with an **all-steps-visible visual card grid** that fits cleanly in `1,269 px` on desktop:

1. **Forest Atlas Hero + Transparent Papercraft Illustration (`HOWTO-01`, `HOWTO-02`, `HOWTO-04`):**
   - **Left:** `← Back to Vestagraph`, single `<h1>Use in ChatGPT or Claude</h1>` with clay-hearth underline, exact 1-line intro, and 3 trust chips (`Public area data only`, `Read only`, `No account or keys`).
   - **Right:** Your approved transparent papercraft illustration (`docs/assets/reviews/2026-12-11-landing/assistant-example/speaking-street.webp` — a miniature British terraced street on a speech bubble with a sourced fact card) floating directly on the Forest Atlas surface with zero inner box.
2. **All-Steps-Visible Visual Stepboard on Warm Paper (`HOWTO-21`–`HOWTO-28`):**
   - **Control bar:** Tactile **`ChatGPT (6 steps)` | `Claude (4 steps)`** segmented tab switcher on the left paired with the **`Server address: published when live` + `Copy`** pill on the right (`HOWTO-22`).
   - **Visual Step Cards Grid (`3×2` on desktop for ChatGPT's 6 steps; `2×2` for Claude's 4 steps; 1-column on mobile):** Every single step is visible at once — no hidden steps behind Previous/Next clicks. Each card pairs a crisp numbered badge (`01`–`06` or `01`–`04`) and short title with a tactile monospace UI cue pill (`chatgpt.com/plugins`, `+ Add custom MCP server`, `Authentication → No authentication`, `Authentication → No sign-in → Add`) and 1 clear sentence.
   - **Try a question bar (`HOWTO-28`):** Clean dashed bar below the grid reserving space for the live-tested example question.
3. **Slim Quiet Linen Disclosure Row (zero visual clutter):**
   - Three compact disclosure pills (`What Vestagraph shares ⌄`, `What is kept (privacy) ⌄`, `ChatGPT setting & plan notes ⌄`) + `Read the privacy notice →` (`HOWTO-16`, `HOWTO-17`), keeping 100% of `HOWTO-03`–`HOWTO-20`, `HOWTO-24`, and `HOWTO-27` available on click without drowning the page in prose.

---

## 2. Interaction & motion spec

- **Still on arrival and scroll:** Zero entrance animations or ambient motion.
- **Tab & copy feedback:** Switching `ChatGPT` ↔ `Claude` smoothly crossfades the step grid (`150 ms` eased; instant under `prefers-reduced-motion: reduce`); `Copy` gives `150 ms` inline `Copied` confirmation once the live HTTPS URL is published.
- **Accessibility (`HOWTO-35`–`HOWTO-38`):** Proper `role="tablist"` / `role="tab"` navigation, `≥ 44 px` tap targets, single-column stacking at 390 px, and WCAG 2.2 AA contrast in both themes.

---

## 3. Before vs. Proposed visual comparison

### Above the fold (1440 × 900)

| Theme | Before (live draft stub) | Proposed (Papercraft Hero + Visual Stepboard) |
| --- | --- | --- |
| Light | ![Before desktop top light](../assets/reviews/2026-12-12-use-in-chatgpt-or-claude/before-top-desktop.webp) | ![After desktop top light](../assets/reviews/2026-12-12-use-in-chatgpt-or-claude/after-top-desktop.webp) |
| Dark | ![Before desktop top dark](../assets/reviews/2026-12-12-use-in-chatgpt-or-claude/before-top-desktop-dark.webp) | ![After desktop top dark](../assets/reviews/2026-12-12-use-in-chatgpt-or-claude/after-top-desktop-dark.webp) |

### Claude tab state (1440 px)

| Light | Dark |
| --- | --- |
| ![Proposed Claude tab light](../assets/reviews/2026-12-12-use-in-chatgpt-or-claude/after-claude-desktop.webp) | ![Proposed Claude tab dark](../assets/reviews/2026-12-12-use-in-chatgpt-or-claude/after-claude-desktop-dark.webp) |

### Full page — Light mode

| Breakpoint | Before | Proposed |
| --- | --- | --- |
| Desktop (1440 px) | ![Before desktop light](../assets/reviews/2026-12-12-use-in-chatgpt-or-claude/before-desktop.webp) | ![After desktop light](../assets/reviews/2026-12-12-use-in-chatgpt-or-claude/after-desktop.webp) |
| Tablet (768 px) | ![Before tablet light](../assets/reviews/2026-12-12-use-in-chatgpt-or-claude/before-tablet.webp) | ![After tablet light](../assets/reviews/2026-12-12-use-in-chatgpt-or-claude/after-tablet.webp) |
| Mobile (390 px) | ![Before mobile light](../assets/reviews/2026-12-12-use-in-chatgpt-or-claude/before-mobile.webp) | ![After mobile light](../assets/reviews/2026-12-12-use-in-chatgpt-or-claude/after-mobile.webp) |

### Full page — Dark mode

| Breakpoint | Before | Proposed |
| --- | --- | --- |
| Desktop (1440 px) | ![Before desktop dark](../assets/reviews/2026-12-12-use-in-chatgpt-or-claude/before-desktop-dark.webp) | ![After desktop dark](../assets/reviews/2026-12-12-use-in-chatgpt-or-claude/after-desktop-dark.webp) |
| Tablet (768 px) | ![Before tablet dark](../assets/reviews/2026-12-12-use-in-chatgpt-or-claude/before-tablet-dark.webp) | ![After tablet dark](../assets/reviews/2026-12-12-use-in-chatgpt-or-claude/after-tablet-dark.webp) |
| Mobile (390 px) | ![Before mobile dark](../assets/reviews/2026-12-12-use-in-chatgpt-or-claude/before-mobile-dark.webp) | ![After mobile dark](../assets/reviews/2026-12-12-use-in-chatgpt-or-claude/after-mobile-dark.webp) |

---

## 4. Verification checks

- **Rule 1 & Rule 2:** Zero invented URLs, zero figures quoted, and unconfirmed host details remain explicitly marked `Not known` inside the disclosures.
- **Voice guard (`HOWTO-40`, Rule 4):** Automated DOM check confirmed zero occurrences of `"safe"`, `"verified"`, or `"approved"`.
- **Responsive layout & gutters:** Zero horizontal overflow at 390 / 768 / 1440 px; verified `h1` left gutters (`20 px` / `32 px` / `160 px`); identical content across light and dark themes.
