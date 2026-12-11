# Landing page design review

**11 December 2026 · Baseline `9028b3e` · Revised proposal awaiting approval.**

The founder approved the frontend review order (“I approve the review order”). The landing page goes first, followed by Check an area. The founder asked to keep the review in a branch “so we can track it”. This record covers the landing page and the links out of it. The application stays unchanged while the design is under review.

## Recommendation

Treat the first screen like the cover of a neighbourhood atlas. The first proposal mostly improved spacing and order, so the founder could not see the elevation. The revised mock-ups make a stronger visual choice. A full-width forest surface frames the search and a warm-paper sample panel. Fine lines pick up the angles of the map. A solid mint Search button and a larger headline create a clear focal point. Dark mode uses a deeper forest surface and a darker sample panel. Carry those colour roles through the existing theme tokens if approved.

Make the landing page feel like the first step in checking an area. Put the England scope and search near the top. Let the sample map and its list show the kind of answer someone can expect. Put the evidence example next, before the complete source list. A person should be able to answer three questions quickly. Can I check my area? What will I see? Where do the facts come from?

Keep the headline, wordmark, Bricolage Grotesque and Geist, forest ink, warm paper, and slate dark mode. The illustrated neighbourhood is the part of the page you could recognise with the logo covered. Give the illustration more room by taking the distance list off the map. The existing map, place values and distances in the mock-ups come from the site's synthetic sample.

## Before and after

These are full-page views. Open the mobile, tablet or desktop pair at full size to inspect the lower sections as well as the first screen. The before images are local Chromium captures with the development indicator hidden. The after images show a design proposal and draft wording.

| View | Before | Proposed |
| --- | --- | --- |
| Mobile · 390 px | [Current mobile](../assets/reviews/2026-12-11-landing/before-mobile.webp) | [Proposed mobile](../assets/reviews/2026-12-11-landing/after-mobile.webp) |
| Tablet · 768 px | [Current tablet](../assets/reviews/2026-12-11-landing/before-tablet.webp) | [Proposed tablet](../assets/reviews/2026-12-11-landing/after-tablet.webp) |
| Desktop · 1440 px | [Current desktop](../assets/reviews/2026-12-11-landing/before-desktop.webp) | [Proposed desktop](../assets/reviews/2026-12-11-landing/after-desktop.webp) |

[Proposed empty-search feedback on mobile](../assets/reviews/2026-12-11-landing/after-mobile-empty-search.webp)

[Proposed desktop in dark mode](../assets/reviews/2026-12-11-landing/after-desktop-dark.webp).

The photos further down the page are the existing illustrative images by Sunkanmi Olawuwo, generated with ChatGPT (OpenAI). See the [asset register](../assets/README.md).

- **Mobile.** The forest surface carries the headline, search and a sample panel the width of the content. Search follows a short introduction, with scope visible before anyone types. The sample and chat links sit together beneath the form. Inside the sample panel, the map comes first and the readable list sits directly beneath it. Energy appears on a separate line after the panel.
- **Tablet.** The heading and search stay above a full-width sample panel. The map and list sit side by side within the panel. This gives each enough room and brings all four sample rows into the first screen at the review height.
- **Desktop.** Oversized type and mint search sit alongside a warm-paper panel within the forest band. The distance list sits below the map in two columns with aligned figures. The energy link sits on its own line, and “How to read a result” begins in the first screen.

## Current critique

| Priority | Finding and example | Proposed change |
| --- | --- | --- |
| **P1 before launch** | Search accepts a complete postcode and passes it to `/area`, which repeats it without returning a result. “Try a sample” also stops at the unfinished page. Empty input, `S1` and “Sheffield” all get the same developer placeholder. The chat, energy and assistant links lead to draft pages. [SearchBox.tsx](../../frontend/src/components/landing/SearchBox.tsx#L15) · [Area page](../../frontend/src/app/%28site%29/area/page.tsx) · [Hero links](../../frontend/src/components/landing/HeroLinks.tsx) | Label unfinished destinations and distinguish an empty field from unavailable place search. Keep the existing paths. Treat a complete report as a launch dependency, to be reviewed on its own page. |
| **P1 before launch** | “Print or save it” reads as an available third step while the FAQ says a printable summary and a share link are planned. The founder approved the step as launch wording with a check that printing exists first. [HowItWorks.tsx](../../frontend/src/components/landing/HowItWorks.tsx#L20) · [Questions.tsx](../../frontend/src/components/landing/Questions.tsx#L27) · [Board decision W4-2](../superpowers/specs/2026-12-01-board-parity-design.md) | Mark the step “Coming next” while the print feature is pending. Check both statements against the behaviour before launch. |
| **P2** | The hero above the map combines a long inventory of topics, search, links and a separate coverage line. At 768 px, the desktop navigation is visible but the large sample sits below the stacked hero. On mobile, the list begins around 774 px down the page, with the last row below a 900 px screen. At tablet width the list begins around 992 px down, compared with 654 px in the revised proposal. [Hero.tsx](../../frontend/src/components/landing/Hero.tsx#L18) | Use a shorter introduction and surface England coverage earlier. Give tablet a deliberate map-and-list composition. Keep topic detail in “How it works”. |
| **P2** | At 390 px, keyboard users pass 11 individually named map pin links to the same sample URL. The map is attractive, but names such as “Millbrook Primary School” can imply place-specific navigation. The summary card also overlaps some of the map. [HeroMap.tsx](../../frontend/src/components/landing/HeroMap.tsx#L70) | Move the list outside the artwork and keep the place labels and distance details. In this slice keep the existing pin links and clarify their destination for people using assistive tools. Review any consolidation of pin actions separately against the map specification. |
| **P2** | All 13 source cards open the same About the data page. Their card styling implies individual destinations and repeats the same jump in the tab order. A phone user scrolls through the full wall before seeing how a sample fact is explained. [SourceWall.tsx](../../frontend/src/components/landing/SourceWall.tsx#L47) | Move the evidence example up. Show all source names, coverage lines and the caveat in a compact list with one clearly labelled link. The About the data review can consider direct links to each source there. |
| **P2 · Visual judgement** | Strong artwork and typography carry the identity. Repeated tinted cards, long gaps and the two glowing actions give several sections similar visual weight. The school example contains the page's most distinctive trust detail, but takes a back seat to a wall of cards. [Landing assembly](../../frontend/src/app/%28site%29/page.tsx) · [Assistant section](../../frontend/src/components/landing/UseInChatGptOrClaude.tsx#L27) | Keep the sample illustration as the visual centre. Give the search button the highest emphasis and use a quiet outline for “How to connect”. Keep the existing photos and illustrations. Use a shallower street photo so the learning and support sections stay close. |

The current page gets several interaction details right. It has a visible field label, a skip link, a keyboard-operable FAQ, a phone menu that keeps Tab inside it while open, and map details that can appear on keyboard focus and close with Escape. The browser omitted the page-entrance animation when reduced motion was set. Preserve these behaviours and judge motion by what it helps communicate. Use brief button press feedback and avoid animating figures.

For service feedback, use the GOV.UK pattern of explaining a field error next to the field and giving a distinct response when the service cannot act. For evidence design, the project's competitor review makes two good tests. Bring the useful summary forward and give caveats enough prominence to affect a decision. [GOV.UK errors](https://design-system.service.gov.uk/components/error-message/) · [W3C on link purpose](https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html) · [W3C on hover and focus](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html) · [Competitor review](2026-11-13-competitor-report-comparison.md)

## Search and link states

| State | Landing proposal |
| --- | --- |
| Ready | Keep the field label “Postcode, town or city”, “Search” as the primary action, and the sample and chat links near the box. Show current availability beside the relevant actions. |
| Empty submission | Show draft text “Enter a postcode, town or city.” next to the field. Associate it with the input, return focus to the input, and allow the visitor to correct it. |
| Non-empty input that is not a complete postcode | Keep the text and explain that town and city search is still in development. An input such as `S1` follows the same path as other non-postcode text under LAND-14. When place search is built it can distinguish a match, a choice of matches, no match and unsupported coverage. |
| Complete postcode or sample | Keep the existing destinations and the postcode after `#`. The current build has no result request here. Loading, success, no result, missing data, unsupported coverage and retry belong to the Check an area review once the destination can handle them. |
| Chat, certificate, setup, print | Make development status visible. Preserve the existing links, including the prominent chat entry. Keep the print step informational while printing is pending. |

The [landing specification](../specs/screens/01-landing.feature) and [approved board decisions](../superpowers/specs/2026-12-01-board-parity-design.md) own the current behaviour and wording. Approval of this proposal would approve specified changes to visual hierarchy and placement. Draft additions and revised copy are for founder review. This includes the forest hero, the shorter intro and availability labels, energy placement, the compact source list, the movement of “How to read a result”, the print cue and the quieter assistant action.

## Implementation and impact

| Area | Proposed files and effects |
| --- | --- |
| Hero | `Hero.tsx`, `HeroLinks.tsx`, `HeroMap.tsx`, `HeroCard.tsx`. Reuse the current art and sample data. Add a landing-only forest surface, quiet grid and light/dark panel styling. Keep the map/list in document order and the existing pin link destinations. Make the list readable without the map or tooltips. Define the responsive layout with the current tokens and use landing-scoped classes. |
| Search | `SearchBox.tsx` and its tests. Add separate empty and unavailable feedback and accessible field associations. Keep postcode normalisation, destinations and the privacy boundary. No lookup, storage or backend change is proposed. |
| Rest of page | Landing `page.tsx`, `SourceWall.tsx`, `HowItWorks.tsx` and `UseInChatGptOrClaude.tsx`. Reorder existing sections, soften cards to list rows, and give the utility actions lower visual emphasis. Keep the source names and descriptions, approved sections, illustrations and all existing destination routes. Individual source rows stop duplicating the section-wide link. |
| Shared styles and tests | Use `tokens.css` values and existing typography, layout and interaction patterns. If `globals.css` needs rules, scope them to the landing. Keep the header, footer, Display preferences and inner-page layout as they are. Update the landing specifications and visual checks for approved changes, alongside the status handover. |

The current frontend serves its own fonts, sizes photos for different screens and keeps the generated map artwork out of the browser's JavaScript bundle. Both versions of the sample art still appear in the page markup, even when only one version is visible. Measure the production build on a throttled phone profile before changing how the artwork is delivered. Compare loading speed, layout stability and input responsiveness to the baseline. No map library, font, dependency or new illustration is needed for this proposal. [Client bundle test](../../frontend/src/components/landing/client-bundle.test.ts) · [Web Vitals](https://web.dev/articles/vitals)

## Verification and approval

I inspected the current page and the revised proposal in local Chromium at 390, 768 and 1440 px in both themes. At those sizes the renders had no page-wide horizontal overflow. Automated accessibility scans across all six width and theme combinations flagged no issues in the default state of either the current page or the revised mock-up. Keyboard checks exercised the FAQ, menu and a map tooltip. These mock-ups are visual proposals. Production performance, screen-reader behaviour, real touch devices, Safari, Firefox, and end-to-end loading and recovery remain to be checked as the feature work lands.

After design approval, verify the approved layouts at 320, 390, 768, 1024 and 1440 px, including light/dark, larger text and browser zoom. Verify focus, empty and unavailable feedback, sample and postcode navigation, existing FAQ and menu operation, reduced motion, and the shared shell on an inner page. Re-run the landing's existing browser checks against the production build and compare the visual baseline. Present the implemented result for founder review before starting Check an area.
