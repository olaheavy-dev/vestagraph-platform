# Board parity for the web app shell (#86, second PR): design

Date: 1 Dec 2026. Size: a project. Status: approved (founder, 30 Nov 2026, prompt window: "Approve, start wave 1 now (Recommended)"; answers in "Founder answers" at the end). Issues: #86; #441 (hero places, map, brand mark; this PR closes the hero part). Builds on PR #438 (`feat/web-app-shell`), which merges first. Input: the board review `.superpowers/sdd/2026-11-30-web-app-shell/board-review.md`, with 64 look findings (21 P1, 36 P2, 5 P3), 45 word rows, board-only words and 5 asset groups. Register lines: FE-92 to FE-97 (and FE-98 for the footer order).

## Intent and why

PR #438 built the shell, the landing and the three public pages from the specifications. Back then the design canvas could not be reached. Now it can. The founder's rule is that the canvas is the minimum, and #438 misses whole board elements:
- the "soft gloss" surfaces;
- the brand mark;
- the two-column hero with its map and summary card;
- every illustration and photo;
- the How to read a result showcase;
- the Display sheet.

It also differs visibly in layout, type and colour.

This PR brings every page of this slice up to its boards. Deploying stays blocked until it merges.

## Founder decisions this design follows (binding)

- "the canvas is the blueprint"; "we follow the design on the board at the minimum, we can enhance as we go or later" (FE-92). Every board element is required. Build extras (the skip link, the Display button on the landing, the "Sample" chip, cards as links) may stay.
- "Board for look, spec for words (Recommended)" (FE-92). The look follows the board. The wording follows the specifications and the register. Every word difference between board and build goes to the founder before the task that changes those words is built.
- Scope: "This slice's boards (Recommended)". Assets: "Yes, record each first (Recommended)". Each file gets its `docs/assets/README.md` entry before it is committed. The hero map is pure vector, but its labels and distances come from the fixture (rule 2).
- "Second PR, before any deploy (Recommended)": this PR. Deploy waits for it.
- Brand mark: "Build it in, clear before launch (Recommended)" (FE-93). Trade-mark clearance (0009) is a launch blocker.
- Photos: "we dont need a line for ai generated photos please", then "No line now, recheck before launch (Recommended)" (FE-94). No AI-generated footer line. Re-checking OpenAI's publication policy is a launch blocker.
- Hero places: "Nearest of each Nearby kind (Recommended)" (FE-95). The card shows, for the Nearby kinds (shops, parks, health, transport, schools), the nearest record of each kind, for the 4 kinds that are closest. "+N more nearby" counts the other Nearby records within 800 m (corrected 30 Nov 2026; see the founder answers at the end and FE-95, FE-97). This is computed in `vestagraph_area`, test-first, as a new generated field in `area-result.json`, and unlocks LAND-06, LAND-07 and LAND-11. Both details were settled on 30 Nov 2026 (W1-1, W1-2; see the founder answers at the end).
- Parallel builds: "Yes, when files don't overlap (Recommended)" (WW-29). Tasks in parallel git worktrees. Risky tasks get their own review; small ones are reviewed in a batch.
- Controller ruling R25: the selected segment in the Display panel gets a visible border (WCAG 1.4.11). As drawn on the board it is about 1.07:1.
- Never copied from a board:
  - the Neon region "Frankfurt" (decision 0067: London; PRW-13);
  - the old Maps text (FE-75, changed 29 Nov 2026; PRW-10);
  - the board's Google Fonts links and `/_blob` photo URLs (0014, no outside hosts);
  - figures from the board's SVG `<text>` and `aria-label`s (rule 2).

## Goals

1. **Site-wide look.** Every page of the slice matches its boards at 390 and 1440 px (the landing also at 1280, where its board is drawn), in light and dark:
   - surfaces, type scale, colour, spacing and layout (S-1 to S-7);
   - header and footer (H-1 to H-6, F-1 to F-3).
2. **Landing.** It has every board section: two-column hero with map and summary card, Data from with icons and footnote, three illustrated steps, photo band, How to read showcase, assistant panel with illustration, Coming next panel with illustration, Questions with photo and five questions. The bands follow the board's order (L-1 to L-27).
3. **Inner pages.** How it works, Privacy notice and Accessibility use the board's centred 720 px column, dividers, stand-alone arrow links and placeholder box (HW, PR, AC rows). The stubs and the 404 page take on the shell and the column.
4. **Display.** On phones the panel is the board's bottom sheet, with a track-style segmented control (with the R25 border), a hint, a preview and a note (D-1 to D-4).
5. **Hero places.** They come from a tested `vestagraph_area` rule through `area-result.json`. LAND-06, LAND-07 and LAND-11 join the in-scope scenarios and pass.
6. **Records.** Every asset is recorded in `docs/assets/README.md` before it is committed.
7. **Parity check.** A repeatable check proves parity:
   - per-task computed-style specs in `make check`;
   - a side-by-side screenshot and element-inventory script, `make board-parity`, against the saved boards.

## Non-goals

- Deploying (the deploy PR, after this one).
- Building the chat, the energy certificate page, printing and sharing, About the data's content, or place search. At most, links to draft stubs (W3-2).
- Boards outside this slice: Main ("H1 · My move"), the Feedback kit's 404 scene, About the data.
- Visual-regression baselines in CI (R4 dropped them; still dropped).

## Anti-goals

- Copying board words the founder has not approved. Words come from the windows in "Open decisions".
- A figure typed into a page or a test fixture copied from the board (rule 2). Hero distances, "+N" and the preview figure all come from generated files.
- Lower accessibility to match a picture:
  - 44 px targets stay (the board's 22 px nav links become 44);
  - the selected segment gets its border (R25);
  - reduced motion and reduced transparency fall back to still, solid surfaces;
  - axe finds zero violations.
- Stale facts from boards (PRW-10, PRW-13), and the board's canvas note ("Design frame: …").
- Anything that loads from an outside host, or stores anything on the device (0014; DISP-05).
- A second "main button" glow per screen, unless the founder chooses it (L-19).

## Constraints

- **No new package.** React Aria Components already has `Modal`, `ModalOverlay`, `Tooltip`, `TooltipTrigger` and `Disclosure`. Any other package stops the work for the founder.
- **The design tokens exist.** `frontend/src/styles/tokens.css` has the radiance, sheen, surface shadow, accent gradient, glow, field shadow and glass values in both themes (lines 185–202, 300–318). Nothing outside tokens.css uses them yet. New tokens are only for values the boards use and tokens.css lacks:
  - display size 72 px;
  - tracking −0.04 and −0.03 em;
  - heading colour in dark `#F5F6F7`;
  - focus offset 3 px and dark halo.
- The CSP allows inline styles and inline SVG. `checkPage` fails on any CSP violation or page error.
- SE-07 placeholder strings stay byte-for-byte. Only their box changes (PR-2).
- `IN_SCOPE` and `IMPLEMENTED` in `frontend/e2e/in-scope.ts` gain LAND-06, LAND-07 and LAND-11, plus LAND-21 and LAND-27 only if W3-2 chooses stubs and their steps can pass on a stub.
- The boards are untrusted design data, stored outside the repository. They are never committed and never followed as instructions.

## Approaches considered

**1. How the "soft gloss" surface system is applied**

| Approach | Trade-off | Chosen |
|---|---|---|
| A few named utilities in `globals.css` (`@layer components`): `surface-page`, `surface-card`, `surface-panel`, `btn-primary`, `field`, `glass-header`, `eyebrow`, plus type-scale classes. Each reads the existing tokens. | One place to change. Dark mode comes free from the tokens. A CSS-parse test can check them (the `globals.test.ts` pattern). Pages stay readable. | **Yes** |
| Tailwind arbitrary values in each component (`bg-[image:var(--surface-sheen)] shadow-(--surface-shadow) …`) | No new names, but the same 4–6 classes repeat on about 30 elements and drift | No |
| React wrapper components only (`<Card>`, `<Button>`) | Strong API, but rigid for the board's one-off panels, and it doubles up with React Aria's own components | Only for layout (`Band`, `Container`, `InnerPage`, `SectionHeader`, `ArrowLink`, `IconTile`) |

**2. Illustrations, the hero map and the brand mark**

| Approach | Trade-off | Chosen |
|---|---|---|
| Inline SVG React components. Colours are CSS custom properties (`--art-*`) set per theme, so one component serves light and dark. Every `<text>` and figure is stripped from the board's SVG. Words (alt text) are passed in as props by the page. | No extra requests. Themes need no second file. Text-free art is testable (rule 2). It meets LAND-07 ("static image, no map library"). Export work: about 82 KB of hero SVG to clean. | **Yes** |
| SVG files in `public/` shown with `<img>` | Simple export, but light and dark need two files each, the art cannot read tokens, and the requests add up | No |
| Raster exports | Blurry when zoomed, heavy, no theming | No |

**3. Hero pins.** The art is static. The interactive pins are a React Aria `TooltipTrigger` overlay placed at the art's exported slot positions (**chosen**). The other option, `<a>` inside the SVG, makes focus rings and tooltips harder to get right and to dismiss (WCAG 1.4.13).

**4. Proving parity**

| Approach | Trade-off | Chosen |
|---|---|---|
| Each task adds a computed-style spec (`frontend/e2e/parity/<area>.spec.ts`) that checks the board values for its review IDs in the four projects, inside `make check`. One script outside CI renders boards and build side by side and checks an element inventory. | Repeatable. CI covers the code side. The board side runs wherever the boards are saved. | **Yes** |
| Pixel diff of board screenshots against the build | Needs a package or hand-rolled diffing. Word differences make it noise. The boards cannot be in CI. | No |
| Manual visual review only | Not repeatable | No (the `visual-reviewer` still reads the script's output) |

**5. The Display panel on phones.** Below `md`, React Aria `ModalOverlay` plus `Modal` styled as the board's bottom sheet. The existing popover stays from `md` up as a build extra (**chosen**). A sheet at every width would contradict the desktop's lighter popover, which the board does not draw.

**6. Landing and inner header variants.** A small client island reads `usePathname()` and sets `data-variant="landing" | "inner"` on the header; CSS does the rest (**chosen**). Moving the pages into route groups would rename every page file just before the parallel wave.

## How it is built

**Order.** Founder windows first (T0). Then data and assets in parallel (Wave 1). Then the shared foundation (Wave 2). Then the pages in parallel by file ownership (Wave 3), the parity run (Wave 4) and the handover (Wave 5).

**1. Hero places in `vestagraph_area` (backend, test-first).**
- A new module `hero_places.py`:
  - a kind map from record topic and subtype to the five Nearby kinds;
  - the hero ring constant;
  - `nearby_places(records)`, which returns the chosen places and the "+N" count.
- Eligible records: status `recorded` or `stale`, with a `distanceMetres`, and a kind in the map.
- Ties break on metres, then record id. "Within" includes the ring itself, as in FE-40.
- Nothing eligible gives no places and N = 0. The page then says "Not known" and never shows an empty card as a clean result (rule 7).
- `postcode_result` adds `nearbyPlaces: { ringMetres, ringDisplay, places: [{recordId, kind, metres, display}], moreNearby }` for every England postcode. The schema gains the required property. `formatVersion` stays 1 (the change only adds a field for readers).
- `make generate` refreshes `area-result.json`, the API's `contract_schemas.json` and `openapi.json`, and the web app's copy and types.
- Hand-worked cases go in `packages/fixtures/test-cases/hero-places.json`, using the `area-test-case` schema and showing their working.

**2. Assets (records first).**
- Each record goes into `docs/assets/README.md` before its file is committed:
  - the compact brand mark;
  - the hero map art (desktop 560 × 520 and phone 358 × 400);
  - the three step drawings, the Coming next scene, the assistant scene and the school pin;
  - one icon-set entry;
  - web copies of `01-terraced-street.jpg` and `02-kitchen-table.jpg`, whose status changes to public web use under FE-94.
- The art lives in `frontend/src/components/art/` as text-free inline SVG with an `--art-*` palette (`frontend/src/styles/art-palette.css`).
- The hero art exports pin slots keyed by fixture record IDs, never by names or distances.

**3. Shared foundation.**
- **Surface and type utilities and the layout components** (approach 1). Container: the landing is 1152 px centred with 64 px gutters from `lg` and 16 on phones, and stays 1152 above 1280 px (agent's call). Inner pages use a centred 720 px column with padding 48, or 16 on phones.
- **Type scale** (S-3) and secondary text (S-4).
- **Headings** use the weight and colour tokens (S-5).
- **Motion:** a rise on entry, off under reduced motion; figures never animate (S-6).
- **Focus:** a 3 px offset, plus the dark halo (S-7).
- **Glass header** with a solid fallback (H-6). It holds the mark and the wordmark at the board's sizes (H-1, H-2), the landing nav with 44 px links (H-3) and, per W2-3, the phone Menu (H-4).
- **Footer** with the board's styling, order and small print (F-1 to F-3, per W2).
- **Splitting shared files.** The foundation splits two shared test files by section so the Wave 3 owners do not overlap: `landing.steps.ts` into section step files, and `Sections.test.tsx` into one file per component.

**4. Pages (parallel).**
- Hero (T4).
- Landing: sources, steps, photo band, Questions and band order (T5).
- Landing: showcase, assistant and Coming next (T6).
- Inner pages, the placeholder box, the stubs and the 404 page (T7).
- The Display panel (T8).

Each task owns its files and its parity spec.

**5. Parity check (T9).**
- `make board-parity BOARDS_DIR=…` builds the app and runs the standalone server.
- It renders each board with Playwright's Chromium: network blocked except `file:` and localhost, the project's fonts injected, and JavaScript off unless a board needs it.
- It renders the matching page at the board's width and at 390 and 1440, light and dark.
- It writes side-by-side images and an `index.html` to `.artifacts/board-parity/`, plus `inventory.json`. The inventory counts illustrations and images, headings, links, buttons and fields per board and per page.
- It exits non-zero when a page has fewer illustrations, images or sections than its board.
- It stops its server (WW-27).

**Tests across the work.** Every Wave 3 task keeps all of these green:
- `checkPage` (axe WCAG 2.2 A and AA, 44 px targets, skip link, 320 px and Larger text reflow, CSP and page errors) on every page in the four projects;
- the verdict-words check;
- the no-outside-request checks.

## Open decisions for the founder (prompt windows, asked in T0 before any build)

Each question below is phrased for `AskUserQuestion`, with the recommended option first. "Gates" names the tasks that wait for the answer.

### Window 1: hero data and assets (gates T1, T2)

**W1-1. Which four places does the hero card show?** FE-95's title says "nearest of each Nearby kind", but its text says "the 4 nearest records across the Nearby kinds". These give different cards. Kinds as proposed: shops = supermarket, shop; parks = park; health = pharmacy, GP surgery, hospital, clinic, dentist; transport = bus stops and stations; schools = school. Police, places of worship and childcare are left out. Sample worked by hand from `postcode-area.json`, for illustration only:
- **(a) One per kind, the closest 4 kinds (Recommended):** bus stop 120 m, pharmacy 250 m, supermarket 400 m, primary school 450 m. The park drops out. There are no repeats, which matches the decision's name.
- **(b) The 4 nearest records:** bus stop 120, pharmacy 250, a second bus stop 350, supermarket 400. Two rows of the same kind.
- **(c) The board's fixed kinds (transport, shops, schools, parks):** 120, 400, 450, 550. Matches the drawing, but health never shows.

**W1-2. What is "the area's walking ring" for "+N more nearby"?** Nothing defines it yet. N for the sample under (a):
- **(a) The hero's own 400 m ring (FE-42: "the landing hero keeps its own 400 m ring") (Recommended):** the number matches what the picture shows. N = 1.
- **(b) The 500 m ring of the result maps:** N = 1.
- **(c) The 1 mile ring:** N = 6.

**W1-3. How do the two photos get to web size?** sharp was dropped (BE-47). The originals are 1.6 MB and 0.9 MB.
- **(a) A one-off resize with the Chromium the tests already use (Recommended):** a small script, no new package. Two widths per photo as WebP, recorded in the assets register.
- **(b) Ship the originals:** no work, but slow on phones.
- **(c) Allow sharp as a build-only tool:** a package approval, and the LGPL libvips question again.

**W1-4. Where did the hero map's street layout and the icons come from?** The board review could not tell.
- **(a) "The canvas drew them; nothing was traced or taken from a library":** record them as our own artwork. No map attribution is needed for the drawing.
- **(b) "Traced from OpenStreetMap", or "from an icon library":** record the source. Add the ODbL attribution beside the map, or the icon licence.
- **(c) "Not sure" (Recommended if unknown):** record them as our own artwork with "provenance to confirm", and add it to the launch blockers.

### Window 2: shell (gates T3)

**W2-1. Shell words** (B rows: brand link, Display button, footer order).
- **(a) The board's (Recommended):**
  - the brand link's name is "Vestagraph home";
  - the Display button reads "Display" and its name is "Display: theme and text size";
  - the footer order is How it works, About the data, Privacy notice, Accessibility, Use in ChatGPT or Claude. This amends the IA's order (HOWTO-31) and is recorded in the register.
- **(b)** The board's names, but keep the built footer order.
- **(c)** Keep all as built.

**W2-2. Footer small print (F-1, a P1).**
- **(a) Every page says "Vestagraph is in early development. Covers England only for now." (Recommended).** Left out:
  - "Map data © OpenStreetMap contributors", until a page shows OSM-derived data (rule 1; the hero is a drawing);
  - the AI-photo sentence (FE-94);
  - "Design frame: …" (a note about the canvas).
- **(b)** As (a), plus the OSM line on the landing now.
- **(c)** No small print. F-1 stays open.

**W2-3. What does the landing's phone Menu hold? (H-4)** The board draws a round "Menu" button but not what is in it.
- **(a) "How it works", "About the data" and the Display choices, in one sheet (Recommended):** one button on the phone header, as drawn. Inner pages keep the Display button.
- **(b)** The two links only, with the Display button beside it. Two buttons risk the 320 px Larger-text overflow that R12 fixed.
- **(c)** No Menu, keep the Display button. P1 H-4 stays open.

**W2-4. Focus ring colour (S-7).** The 3 px offset and the dark halo come from the board either way.
- **(a) Keep the recorded token `#2F7A5F` (Recommended):** it is the design system's checked value.
- **(b)** The board's `#153F35`.

### Window 3: landing hero (gates T4)

**W3-1. Hero headline (LW-1).** The built heading is "Vestagraph", a stand-in.
- **(a) "Know what’s around a home, then decide." (Recommended; the board's proposal).**
- **(b) "See what’s around a home while you’re still deciding."**
- **(c) "The area around a home, with a source for every fact."** Or keep "Vestagraph".

**W3-2. The chat link and the energy-certificate link under the search box (L-4, a P1; LAND-27 and LAND-21 words are approved).** Neither page exists.
- **(a) Show both, pointing to draft stubs `/chat` and `/energy-certificate` (Recommended):** they carry the guard-listed "Page not built yet" marker like `/about-the-data`. The board is met, and a release stays impossible until they are built.
- **(b)** Leave both out until the pages exist. P1 stays open.
- **(c)** Show the words without links.

**W3-3. Hero card labels (LW-13, LW-14).**
- **(a) Eyebrow "AROUND NB1 4XY · SAMPLE AREA" and the "Postcode centre" pill (LAND-06's words in the board's place) (Recommended).** Place names stay as the data writes them, with "(synthetic)". Source stamps use the short source names the Data from wall uses.
- **(b)** The board's "SAMPLE", and names with "(synthetic)" removed where a Sample label is in view.
- **(c)** As (a), but the stamps use each record's full source label.

**W3-4. Hero card and map words (C-3).**
- **(a) The board's words (Recommended):**
  - row categories ("Bus stop", "Supermarket", "Primary school", "Park", "Pharmacy" …);
  - tooltips "<name> / <category> · <distance> from the postcode centre";
  - "+N more nearby →" opening the sample result (`/area#sample`);
  - the board's alt text for the map.
- **(b)** As (a), but "+N more nearby" is plain text, not a link.
- **(c)** Founder edits.

### Window 4: landing sections, part 1 (gates T5)

**W4-1. Data from (LW-3, LW-4, C-4, C-5, L-10).**
- **(a) The board's words, with "position" for "rank" (Recommended):**
  - eyebrow "DATA FROM";
  - heading "Official and open sources, named on every fact";
  - link "About the data: dates, coverage and limits →";
  - the 8 "covers" words;
  - the footnote;
  - the MHCLG card reads "Neighbourhood deprivation position (English Indices of Deprivation 2025)", which avoids "rank" next to "never ranks" (progress note; the fixture says "position").
- **(b)** The board's words verbatim, including "rank".
- **(c)** Keep as built.

**W4-2. How it works step 3, and the arrow link (C-6, LW-5).** Printing and saving are not built.
- **(a) Title "Print or save it", text "Coming next: a tidy summary with a map and every source." (Recommended):** true today, and consistent with the FAQ answer in W4-3.
- **(b)** As drawn ("A tidy summary with a map and every source."), plus a launch check that printing exists.
- **(c)** Leave step 3 out (P1 L-11 stays partly open).

"More on how it works →" gains the arrow in every option.

**W4-3. Answers to the board's questions (C-8, L-25).** The board has answer text for only two of them. Proposed answers use only recorded facts (HOW-03, HOW-04, doc 02 "England first", area-share and area-printout not built):
- "Is it free?": "Yes. Checking an area is free and needs no account."
- "Where does the data come from?": "From named official and open sources, such as HM Land Registry, the Department for Education, Ofsted, NaPTAN and OpenStreetMap. Each fact shows where it came from and its date, and About the data lists every source."
- "Why England only?": "Several of the sources we use cover England only, so England is where our facts are strongest. Wales, Scotland and Northern Ireland aren’t covered yet."
- "Can I save or share the results?": "Not yet. A printable summary and a link to share a result are planned, but they aren’t built yet."

Options:
- **(a) Approve these four (Recommended).**
- **(b)** The founder writes them.
- **(c)** Ship only the two answered questions.

### Window 5: landing sections, part 2 (gates T6)

**W5-1. How to read a result (LW-6 to LW-11, C-7).**
- **(a) The board's words (Recommended):**
  - eyebrow "HOW TO READ A RESULT" and heading "Every fact comes with its context";
  - card header "Schools" / "Around NB1 4XY · sample", and the "Sample" chip stays as an extra;
  - "Quality of education" and "Good" come from the inspection record;
  - call-outs 1 to 3 as drawn;
  - call-out 3's stamp names the inspection's source ("Ofsted");
  - curly apostrophes throughout.
- **(b)** As (a), but the stamp shows the record's full source label.
- **(c)** Keep as built. The call-outs stay values only.

The school name keeps "(synthetic)" (data).

**W5-2. Coming next words (LW-12).**
- **(a) Eyebrow "COMING NEXT · NOT AVAILABLE YET", heading "Found a home you like?", and the board's paragraph without "free" (Recommended):** "With an account you’ll be able to build a monthly cost estimate with every assumption shown, compare homes side by side, and keep track of your questions to agents until you decide."
- **(b)** The board's layout with the built words.
- **(c)** Keep as built.

**W5-3. Coming next border (L-21).** The board's code asks for slate, but the board shows a light border.
- **(a) A 1 px slate outline plus the sheen (Recommended):** the IA and the `--color-border-complement` token mark "coming next" in slate.
- **(b)** The light border, as the board shows it.

**W5-4. The assistant panel's "How to connect" button (L-19).** Craft says "one main button per screen".
- **(a) A quieter button without the glow (Recommended):** Search keeps the landing's one glow.
- **(b)** The gradient and glow, as drawn.

### Window 6: inner pages (gates T7)

**W6-1. How it works sentences (HWW-1 to 5).** You approved the built sentences (copy review 4, item 18) before the boards were readable. The board puts three links on their own lines, which makes the built sentence tails ("See About the data.") say the same thing twice.
- **(a) The board's sentences where a link moves onto its own line (HWW-2, 4, 5); keep the approved ones for HWW-1 and 3 (Recommended).**
- **(b)** The board's sentences for all five.
- **(c)** All as built, with the links staying inside sentences (HW-5 look gap stays).

The paragraph split (HW-6) is look only.

**W6-2. Privacy notice (PR-4 to PR-6, PRW-6, PRW-7).** All built sentences were approved in copy review 3.
- **(a) Keep them, and add the board's (Recommended):**
  - the run-in leads ("Who handles your messages.", "What we keep.", "Your IP address.", "Why, and on what basis.") where they fit the built paragraphs;
  - the three Remembering choices as a list;
  - placeholder boxes labelled "PLACEHOLDER · <what it covers>", using the built topics;
  - arrow links "About the data →" and "Use in ChatGPT or Claude →".
- **(b)** Look changes only, with no new words.

In every option, Frankfurt and the old Maps text are never used.

**W6-3. Accessibility (AC-1 is a P1; ACW-1 to 3).**
- **(a) The board's (Recommended):**
  - the intro "What we aim for, where we are, and how to tell us about a problem.";
  - the aim sentence and the link "W3C: WCAG 2.2 (opens w3.org) ↗";
  - heading "Where we are", which matches the intro;
  - placeholder labels "TEST RESULTS AND KNOWN ISSUES" and "CONTACT".
- **(b)** The intro and the link, but keep the approved "Status" and aim sentence.
- **(c)** Keep as built (AC-1 stays open).

### Window 7: Display panel (gates T8)

**W7-1. Display panel words (DW-1, DW-2, D-3).**
- **(a) Visible title "Display", the hint "Device follows your phone or computer’s setting.", "Preview:" plus a sample from the data (the sample school's distance), and a corrected note (Recommended).** The note reads "For now these choices last only while this page is open. Remembering them needs a privacy check first." The board's "until you close the page" overstates it, because the choices also reset when you move to another page (DISP-05). *(Superseded by FE-102, 1 Dec 2026: the choices carry across pages and clear only on reload or closing the tab.)*
- **(b)** The board's note verbatim.
- **(c)** Title only.

**W7-2. Text sizes (D-4).**
- **(a) The board's 118.75% and 137.5% (Recommended):** board for look. Browser zoom still gives 200% (WCAG 1.4.4).
- **(b)** Keep 125% and 150%, approved in copy review 4 before the boards were readable. Bigger steps help some readers.

### Settled without a question (listed for the founder to overrule)

- **S-8 peach wash:** not used. tokens.css records "the canvas boards dropped the peach wash", and the Landing board has none.
- **L-17 stale signal:** FE-33 already decides it. The row shows "Inspected March 2019" and no stale word.
- **L-18:** the phone board's "How we got this" row contradicts LAND-13. The spec wins, and the phone board needs fixing.
- **LW-2:** the England line stays on phones (LAND-02).
- **D-2:** border on the selected segment (R25).
- **Wide screens:** the landing stays 1152 px wide and centred above 1280 px.
- **LW-12 and PRW-15** were applied in #438 (334f16e).

## Left to the builder

- Utility and component names within the interfaces in the plan.
- The exact pixel offsets of the hero overlay.
- How the leader lines of the How to read showcase are drawn (an SVG overlay or CSS).
- Icon file layout.
- How the parity script splits long pages into slices.

## What the founder does

- Answer Windows 1 to 7 before the tasks they gate.
- Merge #438 first.
- Merge this PR (founder merge: it changes register lines, assets and the API contract file).
- Launch blockers that stay open:
  - trade-mark clearance (FE-93, 0009);
  - the OpenAI policy re-check (FE-94);
  - "provenance to confirm" if W1-4 is (c);
  - printing, if W4-2 is (b).

## Founder answers, 30 Nov 2026 (prompt windows; these settle the matching open questions above)

- Hero headline: "Use the board's (Recommended)": "Know what’s around a home, then decide."
- Section headings (Data from, How to read a result, Coming next): "Use the board's, minus 'free' (Recommended)".
- Sample names: "Hide the suffix, keep 'Sample'" (names shown without "(synthetic)"; the synthetic source label and the Sample labels stay).
- Sample labels: "Spec's form" ("Sample area" on the hero, "Sample" on the card; "Postcode centre" pill per LAND-06).
- MHCLG card: "\"Official deprivation measures\" (Recommended)": "Official deprivation measures (English Indices of Deprivation 2025)".
- Call-outs 1-3: "Use the board's (Recommended)"; the stamp shows the synthetic source label, not "Ofsted".
- How it works step 3: "Include, it's launch wording (Recommended)".
- FAQs: "Is it free?" as drawn; three answers drafted from the records and approved as drafted (see the ledger / register line).
- Phone Menu (H-4): "Nav links + Display (Recommended)".
- Hero links (L-4): "Show, link to draft stubs (Recommended)" (/chat and /energy-certificate stubs).
- Text sizes (D-4): "Board's 118.75% / 137.5% (Recommended)".
- Footer: "Board order + early-dev line (Recommended)": board order; "Vestagraph is in early development. Covers England only for now." on every page; OpenStreetMap credit only where OSM data is shown (none today); no "Design frame" sentence; no AI-photo line (FE-94).
- Hero card rule (W1-1): "Nearest one of each kind (Recommended)"; FE-95's wording is corrected to match.
- "+N more nearby" ring (W1-2): "800 m, about a 10-minute walk (Recommended)", straight-line from the postcode centre.
- Photo sizing (W1-3): "Allow sharp as a build-only tool" (a devDependency used by a make step; never in the shipped app; named dev-only licence exception).
- Artwork provenance (W1-4): "Not sure": T2 compares the icons with common icon sets and checks the hero drawing is not traced from OpenStreetMap before use.
- Still open (asked while wave 1 builds): W2-1 shell accessible names, W2-4 focus ring colour, W3-4 hero row words/tooltip/alt, W4-1 the 8 "covers" words and footnote, W5-3 Coming next border, W5-4 assistant button glow, W6-1 How it works sentences, W6-2 Privacy layout words, W6-3 Accessibility words, W7-1 Display panel words. S-8 (no peach wash, per tokens.css) is the agent's call unless the founder overrules.

## Founder answers, 30 Nov 2026, continued (the remaining open questions; all wording is now decided)

- Shell names and footer (W2-1): "Use the board's (Recommended)": brand link named "Vestagraph home"; Display button visible "Display", named "Display: theme and text size"; footer in the board's order (How it works, About the data, Privacy notice, Accessibility, Use in ChatGPT or Claude), amending the IA's order (HOWTO-31).
- Focus ring (W2-4): "Keep the token #2F7A5F (Recommended)"; the 3 px offset and halo follow the board.
- Hero card and map words (W3-4): "Use the board's (Recommended)": row categories ("Bus stop", "Supermarket", "Primary school", "Park", …), tooltips "<name> / <category> · <distance> from the postcode centre", "+N more nearby →" opening /area#sample, the board's map alt text; names and distances from the data.
- Data from (W4-1): "Use the board's (Recommended)": the 8 "covers" words (police.uk "Recorded crime"; HM Land Registry "Sold prices"; Department for Education "Schools"; Ofsted "School inspections"; NaPTAN "Transport stops"; OpenStreetMap "Shops, parks, health and places of worship"; Ofcom "Broadband"; Planning Data "Planning applications"), the footnote "Names only, with no logos, so nothing here suggests an endorsement. These are the planned sources; each one’s licence is checked before use.", the link "About the data: dates, coverage and limits →"; the MHCLG card keeps "Official deprivation measures (English Indices of Deprivation 2025)".
- Coming next border (W5-3): "Light border as drawn".
- Assistant "How to connect" button (W5-4): "Glow as drawn" (the founder accepts two glowing buttons on the landing, overriding the craft note's one-main-button rule for this section).
- How it works sentences (W6-1): "Board's where links move (Recommended)": the board's sentences for HWW-2, 4 and 5 (links on their own lines); the approved built sentences for HWW-1 and 3.
- Privacy notice (W6-2): "Keep sentences, add board's touches (Recommended)": all 48 approved sentences, plus the run-in leads ("Who handles your messages.", "What we keep.", "Your IP address.", "Why, and on what basis."), the three Remembering choices as a list, "PLACEHOLDER · <what it covers>" labels, and arrow links. "Frankfurt" and the old Maps text are never copied.
- Accessibility (W6-3): "Use the board's (Recommended)": intro "What we aim for, where we are, and how to tell us about a problem.", the link "W3C: WCAG 2.2 (opens w3.org) ↗", heading "Where we are", placeholder labels "TEST RESULTS AND KNOWN ISSUES" and "CONTACT".
- Display panel (W7-1): "Corrected note (Recommended)": visible title "Display", hint "Device follows your phone or computer’s setting.", "Preview:" with a sample from the data, and the note "For now these choices last only while this page is open. Remembering them needs a privacy check first."
  - Amended 1 Dec 2026: the note reads "For now these choices last until you close or reload the page. Remembering them needs a privacy check first." because the choices carry across pages and clear only on reload or closing the tab; nothing is stored (FE-102).
- These answers override the planner's proposed alternatives where they differ (FAQ answers, "position" wording, step 3 text, sample-name suffix, sample labels).
