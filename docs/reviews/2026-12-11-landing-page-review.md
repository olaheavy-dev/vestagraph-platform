# Landing page design review

**11 December 2026 · Baseline `9028b3e` · Artwork-led proposal revised on 12 December 2026 and awaiting approval.**

The founder approved the frontend review order (“I approve the review order”). The landing page goes first, followed by Check an area. The founder asked to keep the review in a branch “so we can track it”. This record covers the landing page and the links out of it. The application stays unchanged while the design is under review. In the artwork review, the founder said the illustrations and images are the project's own creative work that “defines the ui” and asked for “adding more not removing”. The artwork-led proposal replaces the earlier reduction. The founder then confirmed “make the street photo full width again and put the park by the step about what’s nearby”. The street establishes the broader neighbourhood. The park sits with the step that explains what a postcode search can show.

## Recommendation

See the [proposed pilot look](2026-12-12-pilot-design-direction.md) for how the landing hands off to the rest of the application.

Treat the first screen like the cover of a neighbourhood atlas. The first proposal mostly improved spacing and order, so the founder could not see the elevation. The revised mock-ups make a stronger visual choice. A full-width forest surface frames the search and a warm-paper sample panel. Fine lines pick up the angles of the map. A solid mint Search button and a larger headline create a clear focal point. Dark mode uses a deeper forest surface and a darker sample panel. Carry those colour roles through the existing theme tokens if approved.

Make the landing page feel like the first step in checking an area. Put the England scope and search near the top. Let the sample map and its list show the kind of answer someone can expect. Put the evidence example next, before the complete source list. A person should be able to answer three questions quickly. Can I check my area? What will I see? Where do the facts come from?

Keep the headline, wordmark, Bricolage Grotesque and Geist, forest ink, warm paper, and slate dark mode. The illustrated neighbourhood is the part of the page you could recognise with the logo covered. Give the illustration more room by taking the distance list off the map. The existing map, place values and distances in the mock-ups come from the site's synthetic sample.

## Why each design element is there

Keep Vestagraph's body of illustrations and photography as part of its visual identity. The map is the first example visitors meet. The steps, evidence artwork, assistant and Coming next scenes, and editorial photography give the rest of the page its own character. Lay out text and artwork together so both have room.

| Element | Recommendation and reason | Check before shipping |
| --- | --- | --- |
| Forest background, fine grid and large headline | Keep the forest and paper contrast and the larger heading. They frame the search and make the map feel part of the same page. The fine grid is optional decoration. Drop it if it competes with the copy or makes the dark version busy. | Read the intro, label and links in both themes and at larger text sizes. Measure foreground and focus contrast against their actual backgrounds. |
| Mint Search button and the quieter secondary links | Use mint for Search so visitors can tell where to start. Keep sample and chat alongside it for people who are exploring or have a question. Separate the certificate and assistant setup as different tasks. | The search field and action are easy to find on a phone and at tablet width. Keyboard order follows the visible order, and unfinished actions have clear status. |
| Illustrated sample map and distance list | Keep the map. It shows what “nearby” looks like around a postcode centre and gives the product a distinctive example. Place the list next to or below the map so the pins and the distances can both be read. Use the full illustration at each width. | The example is clearly labelled as a sample. The visible list carries the key information without requiring hover, colour or map use. Pin names and focus remain usable. |
| Map and interface icons | Keep recognisable map categories, the school and document icons inside the evidence example, and useful control cues such as Menu, Display and the FAQ’s open/close marks. Pair meaningful icons with text or an accessible name. Keep the chat glyph, source-list tiles and assistant setup chevron alongside their text labels. | Keep decorative icons out of assistive technology's reading order. Keep visible pin labels or accessible names and make the control state clear through more than colour. |
| School evidence example and numbered markers | Keep the example. It demonstrates how a date, distance and source change what a person can infer. Move it ahead of the source list. Keep the numbered markers beside the detail they explain. Keep the large school pin and the desktop connecting lines as part of the illustration. Keep the numbered explanations readable in sequence on mobile. | A reader can explain what the distance represents and locate the source and date. Each marker has a matching explanation, including when the columns stack. |
| Other illustrations and photos | Keep the three drawings in How it works. They give the steps distinct visual cues. Restore the assistant and Coming next scenes and the kitchen photograph. Show the kitchen photograph beside Questions on wider screens and above the questions on phones. Restore the terraced street as a full-width band below How it works. Place the founder's existing park-bench photograph within “See what’s around”, beside that step at desktop width and below its text on tablet and mobile. They illustrate everyday life away from any specific postcode result. | Check the phone and desktop views for a clear sequence and make sure each section still makes sense from its text. Keep the sample map as the most memorable illustration. |
| Animation and feedback | Keep the landing still on arrival and when scrolling. Use visible focus and brief pressed or open/closed feedback for controls. For any request that takes time, show a clear status message where the wait occurs. A looping hero, moving map background and animated figures add distraction to a reading and search task. | Use the page with reduced motion on. The visitor can still tell when a search was accepted, when a panel is open and how to recover from an error. |
| Section order and responsive layout | Put search and scope first, the sample and evidence next, then sources and guidance. This matches the questions a first-time visitor asks. Change the arrangement of the map and list where space allows, with a readable column at narrow widths. Keep the complete source list and give it one clear link. | At each width visitors can find search, identify the sample and reach About the data. At narrow widths and larger text sizes, check that tabbing never jumps between visually distant controls. |

The mock-ups restore the existing artwork and icon set and add the park-bench photo to How it works as a proposed use of an existing Vestagraph asset. The pictures are still. Motion remains limited to interaction feedback in the proposal. The new photo placement has the founder's agreement. The rendered proposal is for approval before application work. [Approved board decisions](../superpowers/specs/2026-12-01-board-parity-design.md) · [W3C text alternatives for visuals](https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html) · [W3C guidance on motion](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)

## Before and after

The before images are local Chromium captures with the development indicator hidden. The after images show a design proposal and draft wording. Each pair shows the same sample at the same viewport width and in the same theme. The short hero pairs include the energy certificate link even though it moves below the sample in the proposal.

**Preview correction, 12 December 2026.** The full captures are tall and can become hard to read when a viewer fits the entire image to the window. The paired previews below show the same sections at the same widths, including all four rows of the mobile sample. The revised images also give the hero headline more space between letters and words.

| View | Search and complete sample | How to read a result |
| --- | --- | --- |
| Mobile · 390 px | [Before](../assets/reviews/2026-12-11-landing/before-hero-mobile.webp) · [Proposed](../assets/reviews/2026-12-11-landing/hero-mobile.webp) | [Before](../assets/reviews/2026-12-11-landing/before-evidence-mobile.webp) · [Proposed](../assets/reviews/2026-12-11-landing/evidence-mobile.webp) |
| Tablet · 768 px | [Before](../assets/reviews/2026-12-11-landing/before-hero-tablet.webp) · [Proposed](../assets/reviews/2026-12-11-landing/hero-tablet.webp) | [Before](../assets/reviews/2026-12-11-landing/before-evidence-tablet.webp) · [Proposed](../assets/reviews/2026-12-11-landing/evidence-tablet.webp) |
| Desktop · 1440 px | [Before](../assets/reviews/2026-12-11-landing/before-hero-desktop.webp) · [Proposed](../assets/reviews/2026-12-11-landing/hero-desktop.webp) | [Before](../assets/reviews/2026-12-11-landing/before-evidence-desktop.webp) · [Proposed](../assets/reviews/2026-12-11-landing/evidence-desktop.webp) |

**Source layout correction, 12 December 2026.** The earlier source previews incorrectly applied icon sizing to text. The revised proposal gives the icon and the text their own columns. Source labels wrap within the text column. I inspected the source section and checked that all 13 names and descriptions fit their own rows at each of the three widths, in both light and dark.

[Corrected mobile source list, light](../assets/reviews/2026-12-11-landing/sources-mobile.webp) · [Corrected mobile source list, dark](../assets/reviews/2026-12-11-landing/sources-mobile-dark.webp)

[Park photo within the nearby step](../assets/reviews/2026-12-11-landing/how-it-works-desktop.webp) · [Full-width street photo](../assets/reviews/2026-12-11-landing/street-band-desktop.webp) · [Questions with the restored kitchen photo in dark mode](../assets/reviews/2026-12-11-landing/questions-mobile-dark.webp)

### Full-page comparisons

| View | Light | Dark |
| --- | --- | --- |
| Mobile · 390 px | [Before](../assets/reviews/2026-12-11-landing/before-mobile.webp) · [Proposed](../assets/reviews/2026-12-11-landing/after-mobile.webp) | [Before](../assets/reviews/2026-12-11-landing/before-mobile-dark.webp) · [Proposed](../assets/reviews/2026-12-11-landing/after-mobile-dark.webp) |
| Tablet · 768 px | [Before](../assets/reviews/2026-12-11-landing/before-tablet.webp) · [Proposed](../assets/reviews/2026-12-11-landing/after-tablet.webp) | [Before](../assets/reviews/2026-12-11-landing/before-tablet-dark.webp) · [Proposed](../assets/reviews/2026-12-11-landing/after-tablet-dark.webp) |
| Desktop · 1440 px | [Before](../assets/reviews/2026-12-11-landing/before-desktop.webp) · [Proposed](../assets/reviews/2026-12-11-landing/after-desktop.webp) | [Before](../assets/reviews/2026-12-11-landing/before-desktop-dark.webp) · [Proposed](../assets/reviews/2026-12-11-landing/after-desktop-dark.webp) |

### Short dark-mode comparisons

| View | Before | Proposed |
| --- | --- | --- |
| Mobile · 390 px | [Before](../assets/reviews/2026-12-11-landing/before-hero-mobile-dark.webp) | [Proposed](../assets/reviews/2026-12-11-landing/hero-mobile-dark.webp) |
| Tablet · 768 px | [Before](../assets/reviews/2026-12-11-landing/before-hero-tablet-dark.webp) | [Proposed](../assets/reviews/2026-12-11-landing/hero-tablet-dark.webp) |
| Desktop · 1440 px | [Before](../assets/reviews/2026-12-11-landing/before-hero-desktop-dark.webp) | [Proposed](../assets/reviews/2026-12-11-landing/hero-desktop-dark.webp) |

[Proposed empty-search feedback on mobile](../assets/reviews/2026-12-11-landing/after-mobile-empty-search.webp)

The terraced-street, park-bench and kitchen photos are existing illustrative images by Sunkanmi Olawuwo, generated with ChatGPT (OpenAI). The park photo is a proposed addition to the landing page. See the [asset register](../assets/README.md).

- **Mobile.** The forest surface carries the headline, search and a sample panel the width of the content. Search follows a short introduction, with scope visible before anyone types. The sample and chat links sit together beneath the form. Inside the sample panel, the map comes first and the readable list sits directly beneath it. Energy appears on a separate line after the panel.
- **Tablet.** The heading and search stay above a full-width sample panel. The map and list sit side by side within the panel. This gives each enough room and brings all four sample rows into the first screen at the review height.
- **Desktop.** Oversized type and mint search sit alongside a warm-paper panel within the forest band. The distance list sits below the map in two columns with aligned figures. The energy link sits on its own line, and “How to read a result” begins in the first screen.

## Optional assistant illustration refinement

**Proposed replacement artwork.** The founder asked for a more creative direction after the line-drawing study. This version uses a miniature terraced street on a speech-bubble base. The street connects the scene to the rest of Vestagraph, the bubble represents conversation, and the paper slip represents a sourced fact. The artwork uses the original space without increasing the section height or changing the copy.

[Open the new artwork](../assets/reviews/2026-12-11-landing/assistant-example/speaking-street.webp). This original review concept was made with the built-in OpenAI image generation tool. It is a transparent asset for the two existing theme surfaces and stays outside the application while under review.

| Width | Light | Dark |
| --- | --- | --- |
| Mobile · 390 px | [Before](../assets/reviews/2026-12-11-landing/assistant-example/before-mobile-light.webp) · [Proposed](../assets/reviews/2026-12-11-landing/assistant-example/after-mobile-light.webp) | [Before](../assets/reviews/2026-12-11-landing/assistant-example/before-mobile-dark.webp) · [Proposed](../assets/reviews/2026-12-11-landing/assistant-example/after-mobile-dark.webp) |
| Tablet · 768 px | [Before](../assets/reviews/2026-12-11-landing/assistant-example/before-tablet-light.webp) · [Proposed](../assets/reviews/2026-12-11-landing/assistant-example/after-tablet-light.webp) | [Before](../assets/reviews/2026-12-11-landing/assistant-example/before-tablet-dark.webp) · [Proposed](../assets/reviews/2026-12-11-landing/assistant-example/after-tablet-dark.webp) |
| Desktop · 1440 px | [Before](../assets/reviews/2026-12-11-landing/assistant-example/before-desktop-light.webp) · [Proposed](../assets/reviews/2026-12-11-landing/assistant-example/after-desktop-light.webp) | [Before](../assets/reviews/2026-12-11-landing/assistant-example/before-desktop-dark.webp) · [Proposed](../assets/reviews/2026-12-11-landing/assistant-example/after-desktop-dark.webp) |

These are matching section captures of the earlier landing proposal and the new miniature streetscape. The full-page mock-ups above still show the earlier illustration treatment. [Assistant setup specification](../specs/pilot/use-in-chatgpt-or-claude.feature)

<details>
<summary>Image generation prompt</summary>

Create an original compact editorial illustration for the Vestagraph website. The illustration will appear at about 260 × 143 CSS pixels in a section about asking one's own ChatGPT or Claude for sourced neighbourhood facts. One sculptural idea, not a collection of icons: a tiny British terraced neighbourhood stands on a die-cut, isometric paper terrain slab, and the slab itself has the unmistakable outline of a single speech bubble, including a pronounced tail that is part of the ground. A small cream index-card slip emerges diagonally from a slot in the front edge of the slab, with two short abstract engraved rules and a tiny rusty-red punched dot to suggest a source record. No other floating symbols. Think a tactile architectural model crossed with a printed field guide. Three simple attached homes with pointed dark forest roofs, one dusty brick and two cream facades, a narrow street and one sculpted sage tree. Keep the features broad and legible at thumbnail size. Matte paper and painted wood, crisp isometric planes, quietly handcrafted. Use Vestagraph's forest green #153F35, warm paper #F4F1E7, desaturated sage #B8CEBC, muted slate blue and a tiny earthy rust accent. The composition is wide, roughly 1.8:1, centered, snug framing with small even transparent margins, visually stable from left to right. All parts of the silhouette are inside the image. True transparent background (alpha) so it can sit on both a light and a dark panel. A subtle internal contact shadow is fine. No rectangular background, no long external cast shadow, no decorative sparkles, no arrows, no map pins, no question-mark glyph, no logos, no letters, no readable text, no numbers, no captions, no UI chrome, no generic floating cards. The speech-bubble-shaped street must be the first thing you see, not a rectangular map with a bubble floating above it.

</details>

## Coming next illustration proposal

After seeing the assistant concept, the founder said “this is exactly the level we should be playing at” and authorised a mock-up of the “Coming next” illustration on the review branch, at the same size and in both themes at all three widths. This authorises the design review only.

**Before.** The current illustration uses a model street with a lit home and a dotted path to a cost slip, comparison cards and an open question. The glow picks out the home. The dotted connections and smaller objects make the relationship easier to read on desktop than on a phone.

**Proposed.** Keep the lit home and make it rise out of a fold-out viewing notebook. The slip suggests costs, two floor plans suggest comparison, and the tab and ruled paper suggest questions to bring to a viewing. The physical folds bring those ideas together in one object. The paper and lit window give the artwork a clear shape in both themes. The image stays within the original artwork box and the section copy and layout are identical across each pair.

[Open the viewing notebook artwork](../assets/reviews/2026-12-11-landing/coming-next/viewing-notebook.webp). The transparent image was made with the built-in OpenAI image generation tool and is stored as review material.

| Width | Light | Dark |
| --- | --- | --- |
| Mobile · 390 px | [Before](../assets/reviews/2026-12-11-landing/coming-next/before-mobile-light.webp) · [Proposed](../assets/reviews/2026-12-11-landing/coming-next/after-mobile-light.webp) | [Before](../assets/reviews/2026-12-11-landing/coming-next/before-mobile-dark.webp) · [Proposed](../assets/reviews/2026-12-11-landing/coming-next/after-mobile-dark.webp) |
| Tablet · 768 px | [Before](../assets/reviews/2026-12-11-landing/coming-next/before-tablet-light.webp) · [Proposed](../assets/reviews/2026-12-11-landing/coming-next/after-tablet-light.webp) | [Before](../assets/reviews/2026-12-11-landing/coming-next/before-tablet-dark.webp) · [Proposed](../assets/reviews/2026-12-11-landing/coming-next/after-tablet-dark.webp) |
| Desktop · 1440 px | [Before](../assets/reviews/2026-12-11-landing/coming-next/before-desktop-light.webp) · [Proposed](../assets/reviews/2026-12-11-landing/coming-next/after-desktop-light.webp) | [Before](../assets/reviews/2026-12-11-landing/coming-next/before-desktop-dark.webp) · [Proposed](../assets/reviews/2026-12-11-landing/coming-next/after-desktop-dark.webp) |

These section comparisons use the current application layout so the artwork can be judged on its own. The full-page landing mock-ups still show the current “Coming next” artwork. If approved as part of the landing, the new image would replace the illustration in `ComingNext.tsx` and keep its frame and give the new artwork a matching accessible description. The copy and the availability of the planned features would stay the same.

<details>
<summary>Image generation prompt</summary>

Use case: stylized-concept. Asset: a single wide transparent cutout editorial illustration for the “Coming next” panel of Vestagraph, a home decision workspace for England. Create a small hand-built viewing notebook in three-quarter isometric view, front side pointing toward the viewer. Its forest-green cloth cover forms the base and its thick warm-ivory accordion pages open diagonally towards the viewer. A single charming English brick terraced home with a glowing amber front window and slate roof rises physically from the back fold as a paper pop-up. On the open paper in front of it, cost is suggested by a small attached receipt with a few wide rules and no writing, comparison by two very simple adjoining architectural floor-plan line drawings printed into the cream paper, and questions by one muted rust page tab and three short pencil rules on the front page. Everything is connected to or cut from the notebook. Make the silhouette of the upright home emerging from the open fold immediately recognisable. Show edges and folds with subtle shadows within the object and a lightly tactile matte paper grain. Editorial paper craft and painted card in forest green #153F35, warm ivory #F4F1E7, desaturated sage, soft brick and muted slate blue. This is an elegant physical artefact crafted for a design-led property guide. Wide landscape object near 1.7:1, centred, tight and even padding all around, entire silhouette visible, subtle amber accent to the window and quiet daylight on the material so the art also reads on a dark slate website. Big simple shapes so the home and notebook are readable at 300 pixels wide. Transparent background with alpha, no external backdrop or floor, no external cast shadow, no extra buildings or foliage, no loose papers, no floating interface cards, no arrows, no sparkles, no icons, no text, no letters, no symbols or numeric figures, no logos, no people.

</details>

## Current critique

| Priority | Finding and example | Proposed change |
| --- | --- | --- |
| **P1 before launch** | Search accepts a complete postcode and passes it to `/area`, which repeats it without returning a result. “Try a sample” also stops at the unfinished page. Empty input, `S1` and “Sheffield” all get the same developer placeholder. The chat, energy and assistant links lead to draft pages. [SearchBox.tsx](../../frontend/src/components/landing/SearchBox.tsx#L15) · [Area page](../../frontend/src/app/%28site%29/area/page.tsx) · [Hero links](../../frontend/src/components/landing/HeroLinks.tsx) | Label unfinished destinations and distinguish an empty field from unavailable place search. Keep the existing paths. Treat a complete report as a launch dependency, to be reviewed on its own page. |
| **P1 before launch** | “Print or save it” reads as an available third step while the FAQ says a printable summary and a share link are planned. The founder approved the step as launch wording with a check that printing exists first. [HowItWorks.tsx](../../frontend/src/components/landing/HowItWorks.tsx#L20) · [Questions.tsx](../../frontend/src/components/landing/Questions.tsx#L27) · [Board decision W4-2](../superpowers/specs/2026-12-01-board-parity-design.md) | Mark the step “Coming next” while the print feature is pending. Check both statements against the behaviour before launch. |
| **P2** | The hero above the map combines a long inventory of topics, search, links and a separate coverage line. At 768 px, the desktop navigation is visible but the large sample sits below the stacked hero. On mobile, the list begins around 774 px down the page, with the last row below a 900 px screen. At tablet width the list begins around 992 px down, compared with 654 px in the revised proposal. [Hero.tsx](../../frontend/src/components/landing/Hero.tsx#L18) | Use a shorter introduction and surface England coverage earlier. Give tablet a deliberate map-and-list composition. Keep topic detail in “How it works”. |
| **P2** | At 390 px, keyboard users pass 11 individually named map pin links to the same sample URL. The map is attractive, but names such as “Millbrook Primary School” can imply place-specific navigation. The summary card also overlaps some of the map. [HeroMap.tsx](../../frontend/src/components/landing/HeroMap.tsx#L70) | Move the list outside the artwork and keep the place labels and distance details. In this slice keep the existing pin links and clarify their destination for people using assistive tools. Review any consolidation of pin actions separately against the map specification. |
| **P2** | All 13 source cards open the same About the data page. Their card styling implies individual destinations and repeats the same jump in the tab order. A phone user scrolls through the full wall before seeing how a sample fact is explained. [SourceWall.tsx](../../frontend/src/components/landing/SourceWall.tsx#L47) | Move the evidence example up. Show all source names, coverage lines and the caveat in a compact list with one clearly labelled link. The About the data review can consider direct links to each source there. |
| **P2 · Visual judgement** | Strong artwork and typography carry the identity. Repeated tinted cards, long gaps and the two glowing actions give several sections similar visual weight. The school example contains the page's most distinctive trust detail, but takes a back seat to a wall of cards. [Landing assembly](../../frontend/src/app/%28site%29/page.tsx) · [Assistant section](../../frontend/src/components/landing/UseInChatGptOrClaude.tsx#L27) | Keep the sample illustration as the visual centre. Give the search button the highest emphasis and use a quiet outline for “How to connect”. Keep the illustrated map, full step drawings, original assistant and Coming next treatments, and the kitchen photo by Questions. Give the terraced street its full-width band and put the park-bench photograph beside the nearby step. |

The current page gets several interaction details right. It has a visible field label, a skip link, a keyboard-operable FAQ, a phone menu that keeps Tab inside it while open, and map details that can appear on keyboard focus and close with Escape. The browser omitted the current page-entrance animation when reduced motion was set. Preserve the interaction behaviours and apply the motion recommendations above to the landing page.

For service feedback, use the GOV.UK pattern of explaining a field error next to the field and giving a distinct response when the service cannot act. For evidence design, the project's competitor review makes two good tests. Bring the useful summary forward and give caveats enough prominence to affect a decision. [GOV.UK errors](https://design-system.service.gov.uk/components/error-message/) · [W3C on link purpose](https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html) · [W3C on hover and focus](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html) · [Competitor review](2026-11-13-competitor-report-comparison.md)

## Search and link states

| State | Landing proposal |
| --- | --- |
| Ready | Keep the field label “Postcode, town or city”, “Search” as the primary action, and the sample and chat links near the box. Show current availability beside the relevant actions. |
| Empty submission | Show draft text “Enter a postcode, town or city.” next to the field. Associate it with the input, return focus to the input, and allow the visitor to correct it. |
| Non-empty input that is not a complete postcode | Keep the text and explain that town and city search is still in development. An input such as `S1` follows the same path as other non-postcode text under LAND-14. When place search is built it can distinguish a match, a choice of matches, no match and unsupported coverage. |
| Complete postcode or sample | Keep the existing destinations and the postcode after `#`. The current build has no result request here. Loading, success, no result, missing data, unsupported coverage and retry belong to the Check an area review once the destination can handle them. |
| Chat, certificate, setup, print | Make development status visible. Preserve the existing links, including the prominent chat entry. Keep the print step informational while printing is pending. |

The [landing specification](../specs/screens/01-landing.feature) and [approved board decisions](../superpowers/specs/2026-12-01-board-parity-design.md) own the current behaviour and wording. Approval of this proposal would approve specified changes to visual hierarchy and placement. Draft additions and revised copy are for founder review. This includes the forest hero, the proposed set of artwork and icons for the landing, the shorter intro and availability labels, energy placement, the compact source list, the movement of “How to read a result”, the print cue and the quieter assistant action.

## Implementation and impact

| Area | Proposed files and effects |
| --- | --- |
| Hero | `Hero.tsx`, `HeroLinks.tsx`, `HeroMap.tsx`, `HeroCard.tsx`. Reuse the current art and sample data. Add a landing-only forest surface, quiet grid and light/dark panel styling. Keep the map/list in document order and the existing pin link destinations. Make the list readable without the map or tooltips. Define the responsive layout with the current tokens and use landing-scoped classes. |
| Search | `SearchBox.tsx` and its tests. Add separate empty and unavailable feedback and accessible field associations. Keep postcode normalisation, destinations and the privacy boundary. No lookup, storage or backend change is proposed. |
| Rest of page | Landing `page.tsx`, `SourceWall.tsx`, `HowItWorks.tsx`, `HowToReadAResult.tsx`, `UseInChatGptOrClaude.tsx`, `ComingNext.tsx` and `Questions.tsx`. Reorder existing sections and give sources a compact layout, and keep the illustrations and icon set. Add the registered park-bench photo within the nearby step if the mock-ups are approved. Keep the source names and descriptions, sections and all existing destination routes. Individual source rows stop duplicating the section-wide link. |
| Shared styles and tests | Use `tokens.css` values and existing typography, layout and interaction patterns. If `globals.css` needs rules, scope them to the landing. Keep the header, footer, Display preferences and inner-page layout as they are. Update the landing specifications and visual checks for approved changes, alongside the status handover. |

The current frontend serves its own fonts, sizes photos for different screens and keeps the generated map artwork out of the browser's JavaScript bundle. Both versions of the sample art still appear in the page markup, even when only one version is visible. Measure the production build on a throttled phone profile before changing how the artwork is delivered. Compare loading speed, layout stability and input responsiveness to the baseline. No map library, font, dependency or new illustration is needed for this proposal. [Client bundle test](../../frontend/src/components/landing/client-bundle.test.ts) · [Web Vitals](https://web.dev/articles/vitals)

## Verification and approval

On 12 December I reran the [page-by-page review skill](skills/product-design-review/SKILL.md) against the landing using the [pilot context](2026-12-12-pilot-design-direction.md). I checked that the field preserves what the visitor types and confirmed that empty input, a partial postcode and a town receive the same placeholder feedback today. A complete postcode and the sample link still reach the unfinished area page. About the data, chat, the certificate and assistant setup also still lead to unfinished pages. The artwork-led proposal keeps the forest search and shows the complete sample illustration. The new captures show the energy link in both halves of every short comparison so placement can be assessed fairly.

**Scope for approval.** The landing layout and artwork choices, revised landing copy, and the proposed empty and unavailable search feedback. The shared header and footer remain as they are. Check an area and the other unfinished routes stay in their own review slots. The matched images are the proposal to approve before application work starts. The pilot board's area-result excerpt is context for this review.


I inspected the current page and the revised proposal in local Chromium at 390, 768 and 1440 px in both themes. At those sizes the renders had no page-wide horizontal overflow. The source rows were checked separately for local clipping and overlap after the layout correction. Automated accessibility scans across all six width and theme combinations flagged no issues in the default state of either the current page or the revised mock-up. Keyboard checks exercised the FAQ, menu and a map tooltip. These mock-ups are visual proposals. Production performance, screen-reader behaviour, real touch devices, Safari, Firefox, and end-to-end loading and recovery remain to be checked as the feature work lands.

After design approval, verify the approved layouts at 320, 390, 768, 1024 and 1440 px, including light/dark, larger text and browser zoom. Verify focus, empty and unavailable feedback, sample and postcode navigation, existing FAQ and menu operation, reduced motion, and the shared shell on an inner page. Re-run the landing's existing browser checks against the production build and compare the visual baseline. Present the implemented result for founder review before starting Check an area.
