# Image and asset register

Every image, map tile, font or other media file in this repository is listed here with where it came from, the terms it is used under and any attribution it needs (doc 04 §3, rule 9). Add an entry **before** a new asset is committed.

## Concept images (`docs/assets/concepts/`)

Renamed from their original export names on 23 October 2026; the original names are kept below for provenance.

| File | What it is | Source / how made | Terms and attribution | Status |
|---|---|---|---|---|
| `01-public-homepage.png` (originally `HomeScout Copilot Property Intelligence-1.png`) | Homepage concept | Created by the founder with an AI image tool (confirmed 23 October 2026). Embedded C2PA content credentials mark it as generated; the review reported OpenAI image generation. | Made with **ChatGPT (OpenAI)**, per the founder. Under [OpenAI's Terms of Use](https://openai.com/policies/terms-of-use/), checked 23 October 2026: as between the user and OpenAI, the user owns the output, and OpenAI assigns any rights it has in it; use for any purpose, including publication, is allowed if the terms are followed. Those terms also require following OpenAI's [Sharing & publication policy](https://openai.com/policies/sharing-publication-policy), which says shared generations must be **credited to the creator** and **clearly labelled as AI-generated** in a way no one could miss, after being reviewed by a person. Met here by the notices in `README.md` and doc 03 §2 (see rules below). Caveats: the ownership is contractual, and copyright protection for AI-generated images is not guaranteed; similar output may be given to other users | Concept only |
| `02-property-passport.png` (originally `HomeScout Property Intelligence Dashboard-2.png`) | Property passport concept | As above | As above. Depicts imitation logos of HM Land Registry, GOV.UK, Environment Agency, Ofcom, DfT, Department for Education and Ordnance Survey | Concept only. Logos must not be reused |
| `03-copilot-investigation.png` (originally `HomeScout Property Intelligence Dashboard-3.png`) | Copilot investigation concept | As above | As above | Concept only |
| `04-neighbourhood-explorer.png` (originally `HomeScout Neighborhood Dashboard-4.png`) | Neighbourhood concept | As above | As above. The map is a generated image, not OpenStreetMap or other map data, though its data note names OpenStreetMap | Concept only |
| `05-comparison-and-costs.png` (originally `HomeScout Property Comparison Dashboard-5.png`) | Comparison concept | As above | As above | Concept only. Figures are wrong (doc 03 §2) |
| `06-document-review.png` (originally `HomeScout Lease Review Dashboard-6.png`) | Document review concept | As above | As above. The lease text is generated, not a real lease | Concept only |
| `07-workspace.png` (originally `HomeScout Property Dashboard-7.png`) | Workspace concept | As above | As above | Concept only |
| `08-alternative-workspace.png` (originally `HomeScout Property Insights Dashboard-8.png`) | Alternative workspace concept | As above | As above | Concept only |
| `contact-sheet.jpeg` (originally `abode_copilot.jpeg`) | Contact sheet of images 1–6 and 8 | Created by the founder with an AI image tool (confirmed 23 October 2026). No embedded provenance metadata | As above | Concept only |

## Rules for these images

- They are **design concepts for discussion**, not product assets. They must not be used in the prototype, the product or marketing.
- Their depictions of official bodies' logos, maps, addresses, prices and documents are generated imitations, not real data or endorsements. Doc 03 §2 and §7 already require that none of this carries into the product.
- The all-rights-reserved notice in `LICENSE` covers the project's own work. It doesn't claim rights in third-party names or marks depicted in the images.
- **Terms status (23 October 2026):** checked. Publishing these images is allowed if the publication policy's conditions are met: credit the creator, label them clearly as AI-generated, and review them before sharing. They are credited to Sunkanmi Olawuwo and labelled as AI-generated with ChatGPT in `README.md` and in doc 03 §2, next to the image list. Any page, demo or post that shows these images must carry the same label.
- Recheck OpenAI's terms before any commercial use of these images. If the terms change in a way that conflicts with publishing them, remove the images from the repository.
- Copyright in AI-generated images may not be protectable, so the all-rights-reserved notice can't be relied on to stop others copying these concept images.

## Product assets

### Fonts (`frontend/src/fonts/`)

Served with the web app by `next/font/local` (`frontend/src/fonts/fonts.ts`), never from Google or another host at run time, and not as npm dependencies. The files were taken on 30 November 2026 from the npm tarballs `npm pack @fontsource-variable/bricolage-grotesque@5.3.0` and `npm pack geist@1.9.2`, unpacked in a scratch folder (ruling R8, #86). Latin subset only for Bricolage Grotesque; Geist and Geist Mono are the full variable files.

| File | What it is | Source | Terms | Status |
|---|---|---|---|---|
| `BricolageGrotesque-latin-opsz.woff2` (77 KB) | Bricolage Grotesque, variable (weight 200 to 800, optical size axis), latin subset. Headlines and the wordmark (FE-07) | npm `@fontsource-variable/bricolage-grotesque` 5.3.0, file `files/bricolage-grotesque-latin-opsz-normal.woff2`; upstream [ateliertriay/bricolage](https://github.com/ateliertriay/bricolage), packaged by [fontsource/font-files](https://github.com/fontsource/font-files) | SIL Open Font License 1.1; licence text in `OFL-BricolageGrotesque.txt` (copyright 2022 The Bricolage Grotesque Project Authors) | In use |
| `Geist-Variable.woff2` (69 KB) | Geist, variable (weight 100 to 900). UI text and figures (FE-07) | npm `geist` 1.9.2, file `dist/fonts/geist-sans/Geist-Variable.woff2`; upstream [vercel/geist-font](https://github.com/vercel/geist-font) | SIL Open Font License 1.1; licence text in `OFL-Geist.txt` (copyright 2023 Vercel, in collaboration with basement.studio) | In use |
| `GeistMono-Variable.woff2` (71 KB) | Geist Mono, variable (weight 100 to 900). Code and reference text | npm `geist` 1.9.2, file `dist/fonts/geist-mono/GeistMono-Variable.woff2`; upstream [vercel/geist-font](https://github.com/vercel/geist-font) | As Geist: SIL Open Font License 1.1, `OFL-Geist.txt` | Loaded, not yet used by a page |

### Atmosphere photos (`docs/assets/imagery/`)

Generated by the founder with **ChatGPT (OpenAI)** on 11 November 2026 from prompts on the design canvas's Imagery board (07 and 08 from the follow-up prompts for the About the data header and a quiet park scene), and reviewed by a person before use (Claude Code checked each against the rules below on 11 November 2026). Files are the JPEGs as supplied by the founder (2400 × 1600 unless stated). They carry **no embedded provenance metadata** (only a JFIF header: no EXIF, XMP or C2PA content credentials), so the AI-generated label lives in this register and in the notice in `README.md`. Web-sized copies of 01 and 02 are made by hand with `make resize-images` (register line BE-48) and recorded below.

| File | What it shows | Planned use | Terms and attribution | Status |
|---|---|---|---|---|
| `01-terraced-street.jpg` | An English terraced street of brick houses in early evening light, one window lit, a bicycle by the railings | Landing photo band | As for the concept images above: the user owns the output under OpenAI's Terms of Use, on the condition that OpenAI's Sharing & publication policy is followed: **credit the creator** and **label clearly as AI-generated**, after human review. Terms as recorded on 23 October 2026; re-checking on 11 November 2026 failed (the pages refused automated requests), so recheck by hand before the public launch (stage 5b). | Approved for the private prototype and design canvas. **Approved for the public web app (founder, 30 Nov 2026, FE-94); launch blocker: re-check OpenAI's Sharing & publication policy by hand before the public launch.** Web-sized copies: see "Web copies of the photos" below |
| `02-kitchen-table.jpg` | A kitchen table by a window with tea, a notebook (illegible), house keys and a folded map without place names | Landing, beside the FAQ | As above | As 01 above: approved for the public web app (FE-94), same launch blocker. Web-sized copies: see "Web copies of the photos" below |
| `03-neighbourhood-high-street.jpg` | A small high street: greengrocer, bakery, a pharmacy cross without lettering, a bus shelter; people only distant and blurred | About the data header (superseded 13 Dec 2026: photo 07 is the About the data header; this one is unused) | As above | As above |
| `04-neighbourhood-park.jpg` | A park path between mature trees, a bench, a playground behind | How it works or onboarding (never a home's Nearby tab) | As above | As above |
| `05-moving-day.jpg` | Unlabelled moving boxes in an empty sunlit room | 404 page or onboarding (later) | As above | As above |
| `06-home-viewing.jpg` | A hand photographing an empty living room on a phone; the screen shows only the room | How it works or onboarding (never inside a home) | As above | As above |
| `07-about-the-data-banner.jpg` | A wide high street in morning light: tree-lined pavement, a greengrocer's awning, a bakery, a pharmacy cross without lettering, a bus shelter, a distant church tower; people only as blurred distant shapes; open sky on the left for a headline (2800 × 1200) | About the data page header | As above | As above. In use on About the data since 13 Dec 2026 (batch 4, #590; the founder approved the Option 1 design). Web-sized copies: see "Web copies of the photos" below |
| `08-park-bench.jpg` | A park bench under a tree beside a curving path, a playground and terraced rooftops far behind (1600 × 1200) | How it works or onboarding (never a home's Nearby tab) | As above | As above. In use on the landing since 12 Dec 2026 (batch 4, #581; the founder agreed the placement in the landing review). Web-sized copies: see "Web copies of the photos" below |

**Rules for these photos:**
- **Labelling (founder decision, 11 November 2026, overriding the visible-label rule recorded on 23 October 2026):** atmosphere photos carry **no visible caption**. Instead, the alt text starts “Illustrative photo:” and the site footer says “Some photos on this site are AI-generated illustrations.” **Risk:** the 23 October record of OpenAI's Sharing & publication policy says shared generations must be clearly labelled as AI-generated in a way no one could miss. **Before the public launch (stage 5b), re-check the policy by hand; if it still requires a visible label, restore one** (a small caption under each photo). Until then the photos are already public in this repository, where the notice in `README.md` labels them as AI-generated; the design canvas is shared by link (decision 0045's exception) and its footer note says some photos are AI-generated.
- **Amended 30 November 2026 (founder; register line FE-94):** the founder typed "we dont need a line for ai generated photos please" [sic] and chose "No line now, recheck before launch (Recommended)". For now the site footer carries no AI-generated line. **Launch blocker:** before the public launch, re-check OpenAI's Sharing & publication policy by hand; if it still requires a label, restore one. The 11 November 2026 text above stays as the record.
- Credit: Sunkanmi Olawuwo, generated with ChatGPT (OpenAI).
- They set atmosphere only. None is placed next to a specific home, postcode or result, including a home's own tabs (Nearby, Viewings, Questions) and their empty states, so no picture implies a real place.
- None shows house numbers, readable signs, estate-agent boards, brand logos or identifiable faces (checked 11 November 2026).
- Copyright in AI-generated images may not be protectable, so the all-rights-reserved notice can't be relied on to stop others copying them.
- If OpenAI's terms change in a way that conflicts with this use, remove the photos from the prototype and the repository.
- **Terms check (founder, 13 November 2026):** the founder closed the carried-over to-do to check OpenAI's image terms before stage 5b: "OpenAI has no issues with images , i generated them it is my responsibility". This is the founder's view; OpenAI's terms were not re-read on that date. The founder generated these images and takes responsibility for their use. The labelling rules above, including the separate re-check of the publication policy's labelling conditions before the public area check (stage 5b), still apply.

### Web copies of the photos (`frontend/public/images/`)

Made on 1 December 2026 by `frontend/scripts/resize-images.mjs` (`make resize-images`, sharp 0.35.5, a dev-only tool, register line BE-48) from `docs/assets/imagery/01-terraced-street.jpg`, `02-kitchen-table.jpg` and (from 13 December 2026, #593) `06-home-viewing.jpg`. The sizes are the landing board's display sizes at 1x and 2x: the street band is up to 1312 px wide on desktop and 358 px on a phone, the kitchen photo is 360 px wide on desktop and 358 px on a phone, and the How it works header photo is about 430 px wide on desktop and 350 px on a phone. Each size is a WebP with a JPEG fallback (quality 78). sharp drops metadata, and the sources carry none. The terms, labelling rules and launch blocker are those of the photos above (FE-94): alt text starts "Illustrative photo:", no visible caption, no AI-generated line in the footer for now. **Launch blocker:** re-check OpenAI's Sharing & publication policy by hand before the public launch.

| File | What it is | Source | Terms | Status |
|---|---|---|---|---|
| `01-terraced-street-800.webp`, `01-terraced-street-800.jpg` | The terraced street, 800 px wide (1x desktop is wider, so this is the phone 2x copy and the small-screen copy) | `docs/assets/imagery/01-terraced-street.jpg` | As photo 01 above | Approved for the public web app (FE-94); launch blocker as above |
| `01-terraced-street-1600.webp`, `01-terraced-street-1600.jpg` | The terraced street, 1600 px wide (desktop band) | As above | As above | As above |
| `02-kitchen-table-400.webp`, `02-kitchen-table-400.jpg` | The kitchen table, 400 px wide (1x) | `docs/assets/imagery/02-kitchen-table.jpg` | As photo 02 above | As above |
| `02-kitchen-table-800.webp`, `02-kitchen-table-800.jpg` | The kitchen table, 800 px wide (2x) | As above | As above | As above |
| `06-home-viewing-480.webp`, `06-home-viewing-480.jpg` | A hand photographing an empty living room on a phone, 480 px wide (1x; the How it works header photo, #593) | `docs/assets/imagery/06-home-viewing.jpg` | As photo 06 above | As above |
| `06-home-viewing-960.webp`, `06-home-viewing-960.jpg` | The same photo, 960 px wide (2x) | As above | As above | As above |
| `08-park-bench-600.webp`, `08-park-bench-600.jpg` | The park bench, 600 px wide (WebP 55 KB, JPEG 52 KB) (1x: 470 px beside the steps on desktop, up to 600 px inside step 2 on tablet and phone). Made on 12 Dec 2026 (batch 4, #581) by `make resize-images`, same settings | `docs/assets/imagery/08-park-bench.jpg` | As photo 08 above | Approved for the public web app (FE-94, same terms and launch blocker as photos 01 and 02); alt text starts "Illustrative photo:", no caption |
| `08-park-bench-1200.webp`, `08-park-bench-1200.jpg` | The park bench, 1200 px wide (2x; WebP 155 KB, JPEG 166 KB) | As above | As above | As above |
| `07-about-the-data-banner-720.webp`, `07-about-the-data-banner-720.jpg` | The About the data banner, 720 px wide (1x: about 520 px beside the headline on desktop; up to 720 px full width on tablet and phone). WebP 50 KB, JPEG 47 KB. Made on 13 Dec 2026 (batch 4, #590) by `make resize-images`, same settings | `docs/assets/imagery/07-about-the-data-banner.jpg` | As photo 07 above | Approved for the public web app (FE-94, same terms and launch blocker as photos 01 and 02); alt text starts "Illustrative photo:", no caption |
| `07-about-the-data-banner-1440.webp`, `07-about-the-data-banner-1440.jpg` | The About the data banner, 1440 px wide (2x; WebP 162 KB, JPEG 162 KB) | As above | As above | As above |

### Landing v2 illustrations (`frontend/public/images/`)

Added on 12 December 2026 for the approved v2 landing design (batch 4, #581; founder decision FE-111). Both are copied unchanged (no resize, transparent WebP; sizes measured 13 Dec 2026, lazy-loaded, shown at most 416 px wide so a smaller copy could save about 100 KB if the page speed needs it) from the review material in `docs/assets/reviews/2026-12-11-landing/`, where their generation prompts are recorded. Both were made with the built-in OpenAI image generation tool for the project's design review; the founder approved them in the review ("this is exactly the level we should be playing at"; "I like it"). They carry no text, figure or logo. Terms: the output belongs to the user under OpenAI's terms, with the same publication-policy launch blocker as the photos above. Each has alt text in the page (a description, not a caption) and is decoration beyond that.

| File | What it is | Source | Terms | Status |
|---|---|---|---|---|
| `speaking-street.webp` (780 by 429, transparent, 62 KB) | A miniature terraced street on a speech-bubble-shaped base with a paper slip: the "Use Vestagraph in ChatGPT or Claude" row | `docs/assets/reviews/2026-12-11-landing/assistant-example/speaking-street.webp` | As above | In use; floats on the showcase band with no box, and on the forest atlas hero of `/use-in-chatgpt-or-claude` (13 Dec 2026, #603) with the same text alternative |
| `viewing-notebook.webp` (1320 by 795, transparent, 126 KB) | A fold-out viewing notebook with a lit terraced home, a cost slip, two floor plans and a question tab: the "Found a home you like?" row | `docs/assets/reviews/2026-12-11-landing/coming-next/viewing-notebook.webp` | As above | In use on two pages: the landing (floats on the showcase band with no box) and Check an area's Coming next band (#585; floats on the linen band with no box, empty `alt`, as the heading and sentence beside it say what is coming) |

### Recovery illustrations (`frontend/public/images/`)

Added on 14 December 2026 for the approved Recovery & Loading design (batch 4, #608; founder decision FE-111). Both are copied unchanged (no resize, transparent WebP, the same practice as the landing illustrations above; sizes measured 14 Dec 2026) from the review material in `docs/assets/reviews/2026-12-13-recovery-screens/`, where they are listed with the [design review](../reviews/2026-12-13-recovery-screens-review.md). They were made for that review (the founder asked on 13 Dec 2026 for "well thought out illustrations for these pages" and approved the review the same day). Both were made with an AI image generation tool, like the landing illustrations above (founder, 14 Dec 2026, prompt window: "AI-generated, like the landing (Recommended guess)"); unlike those, no generation prompt is recorded, and the files carry no metadata (no EXIF, XMP or C2PA). **Copying check, 14 Dec 2026:** both images were looked at in full; they show no text, figure, logo, brand or recognisable third-party work. Terms: the output belongs to the user under OpenAI's terms, with the same publication-policy launch blocker as the photos above. Both are decoration with an empty `alt`: the heading beside each says what the page is.

| File | What it is | Source | Terms | Status |
|---|---|---|---|---|
| `not-found-street.webp` (960 by 679, transparent, 80 KB) | Two Georgian terracotta-and-pine townhouses flanking an empty dashed plot with a folded paper map and a brass compass | `docs/assets/reviews/2026-12-13-recovery-screens/not-found-street.webp` | As above | In use on the 404 page; floats on the Forest Atlas header with no box, empty `alt`. Shown at most 480 px wide, so this one file is the 2x copy |
| `error-blueprint.webp` (603 by 750, transparent, 71 KB) | A miniature English house paused mid-assembly, its terracotta roof lifted, beside a rolled blueprint and a brass ruler | `docs/assets/reviews/2026-12-13-recovery-screens/error-blueprint.webp` | As above | In use on the error page (`error.tsx`, `global-error.tsx`); sits in the Quiet Linen (dark: Slate) recess, empty `alt`. Shown at most 296 px wide |

### Design canvas artwork (`frontend/public/brand/`, `frontend/src/components/art/`, `frontend/src/styles/art-palette.css`)

Exported on 1 December 2026 from the project's design canvas boards (canvas version 1796076865-a869; board files saved under the founder's `.superpowers/boards/project/`, which are not in the repository). The founder is the author of the designs, made in the design canvas with Claude's design tools. **Provenance, as the founder answered it on 30 November 2026: "Not sure".** So on 1 December 2026 each drawing was checked for signs of copying, and the result is written next to it below. Rule 2: the art carries no label, no distance and no figure; the words come from the page and the numbers from the generated files. Colours are variables (`--art-*`) with a light and a dark value, taken from the light and dark boards as drawn. Each is a React component (inline SVG, no extra request) apart from the brand mark files.

| File | What it is | Source board | How it was made and the check done | Terms | Status |
|---|---|---|---|---|---|
| `frontend/public/brand/lit-doorway-compact-light.svg`, `lit-doorway-compact-dark.svg`, `lit-doorway-primary-light.svg`, `lit-doorway-primary-dark.svg`; component `BrandMark.tsx` (compact form, 26, 30 or 34 px) | The "Lit doorway" brand mark: a rounded block with a doorway and two (compact) or three (primary) ruled lines cut out, and a hearth dot. Light: forest block `#153F35`, clay dot `#9A4A28`. Dark: mint block `#9FD3BA`, warm dot `#E8A07A` | Logo (D1) and the headers of Landing, HowItWorks | The project's own design, made in the design canvas: rectangles, a mask and a circle only. Nothing in it comes from a font or an icon set | All rights reserved, the project's own design (`LICENSE`) | **Built in, clear before launch (founder, 30 Nov 2026, FE-93: "Build it in, clear before launch (Recommended)"). Launch blocker: the mark goes through the trade-mark clearance of decision 0009 (UK IPO search) before the public launch.** The Logo board says the same: "Before use: the mark goes through the trade-mark clearance decision 0009 (public brand) still needs" |
| `HeroMapArt.tsx` (desktop 560 by 520, phone 358 by 400) | The hero's 3D sample neighbourhood: ground, water, roads, blocks, trees, the ring (400 m, FE-42) and the postcode-centre marker. **No pins, no labels, no tooltips, no distances**: the pins are a React overlay at `HERO_PIN_SLOTS` (in `hero-map-slots.ts`, keyed by fixture record ID) and the words come from the fixture | Landing, LandingDark, LandingPhone, LandingPhoneDark | A pure vector drawing: polygons, lines, ellipses and paths on a regular isometric grid. **Checked 1 Dec 2026:** the file has no `<image>`, no tile and no coordinates in latitude and longitude; every name in it belongs to the synthetic town of Northbridge (it was in labels that are now removed); the blocks and roads are even strips on one projected grid, with no sign of tracing from a real map. It shows no real street. So no OpenStreetMap data is in it and no ODbL attribution is needed **for this drawing** (OpenStreetMap's terms, https://www.openstreetmap.org/copyright, read 30 Nov 2026). If a real map is ever added, OSM credit and the ODbL statement are needed then | All rights reserved, the project's own design | In use |
| `StepArt.tsx` (three drawings, 320 by 190 each) | How it works steps 1 to 3: a postcode box on a small model map; a model neighbourhood with a ring and pins on posts; two printed summary pages | Landing, LandingDark, LandingPhone | Vector only (polygons, ellipses, lines). Checked 1 Dec 2026: no `<image>`, no text, no real place | As above | In use |
| `ComingNextArt.tsx` (440 by 260) | Removed on 12 Dec 2026 (batch 4, #581): the "Coming next" scene is now the viewing-notebook illustration (see "Landing v2 illustrations" below). It was a model street with one lit home, a dotted path to a cost slip, comparison cards and an open question | Landing, LandingDark, LandingPhone | As above | As above | Removed (replaced by `viewing-notebook.webp`) |
| `AssistantArt.tsx` (240 by 132) | Removed on 12 Dec 2026 (batch 4, #581): the assistant section's scene is now the speaking-street illustration (see "Landing v2 illustrations" below). It was an assistant app on the left joined to Vestagraph's public facts on the right | LandingAssistantSection and its dark and phone boards | As above | As above | Removed (replaced by `speaking-street.webp`) |
| `SchoolPinArt.tsx` (140 by 136) | The isometric school pin beside "How to read a result" (decorative) | Landing, LandingDark | As above; the cap inside it is the education icon below | As above | In use |
| `Icon.tsx` and `icon-glyphs.tsx`: 9 pin glyphs (bus, rail, shop, school, park, health, pharmacy, police, worship), `display`, `chat`, `menu`, `close`, `chevron`, `chevron-right`, `external`, `document`, 11 source icons (stop, map pin, education, flood, crime, sold prices, broadband, planning, deprivation, connectivity, affordability) and, from batch 5 (FE-121 (1), 14 Dec 2026), 11 more the approved renders draw: `shield`, `shield-check`, `house`, `map-folded`, `panel`, `archive`, `eye`, `plug`, `lock`, `bolt`, `speech-square`; `HeroPinGlyph` for the pin chips. *25 Dec 2026 (DA-58, #704): the green-space source icon and `sprout` (Natural England's landing row) were removed with green space.* | The icon set: one 24 point grid, 1.75 stroke, round caps and joins | Craft (One icon set), Landing, DisplaySettings, HowItWorks; from batch 5 also About the data, Use in ChatGPT or Claude and the 404 page | Drawn in the canvas (batch 5's 12: in code, see below). **Provenance check, 1 Dec 2026** (the founder was "Not sure"): every path was compared by its numbers, in sub-paths, with every icon in Lucide (`lucide-static` 1.84.0, ISC), Feather (`feather-icons` 4.29.2, MIT), Heroicons (`heroicons` 2.2.0, MIT) and Tabler Icons (`@tabler/icons` 3.54.0, MIT); The others were compared by eye with what I know of Material Symbols (Apache-2.0), which was not machine-checked. **Result: no pin glyph, no source icon (apart from one) and no UI icon matches a library icon, apart from these simple shapes that match exactly: `chevron` (`M6 9l6 6 6-6`) = the chevron-down of Lucide and Tabler, `chevron-right` = Tabler's chevron-right, `close` (two crossed diagonals) = the X of Lucide, Heroicons and Tabler, and the affordability line `M18 6L6 18` = the diagonal of Lucide's X. One real match: `source-deprivation` (three stacked diamond layers: `M12 4l8 4-8 4-8-4z` with `M4 12l8 4 8-4` and `M4 16l8 4 8-4`) is the same drawing as Tabler's `stack-2`.** A chevron and an X are plain geometry, but they are recorded as "also in" those libraries, and `source-deprivation` is credited to Tabler. Tabler Icons is MIT licensed (https://github.com/tabler/tabler-icons); its full licence text, copied from the `@tabler/icons` 3.54.0 package, is under this table and is kept with the drawing in `icon-glyphs.tsx`. The other 40 shapes from that check: the project's own design. **Batch 5's 12 icons (14 Dec 2026, FE-121 (1))** were drawn by hand in code for this set from the approved renders (landing sources, About the data, Use in ChatGPT or Claude, the 404 page), on the same grid and stroke; nothing was copied from an icon library. **Provenance check, 14 Dec 2026:** the same comparison was repeated against the same package versions (Lucide 1.84.0, Feather 4.29.2, Heroicons 2.2.0 outline and Tabler Icons 3.54.0 outline: 8,601 icons, fetched from the npm registry for a one-off script kept outside the repository). Each path was split into sub-paths and made absolute; each sub-path, rectangle and circle was compared exactly (to 0.05) and as a near match (every point within 0.75 of the grid). The same script finds the earlier results (Tabler's `stack-2`, the chevrons, the X), so the method holds. **Result: none of the 12 has an exact sub-shape match with any library icon, and none has most of its parts near one.** Two plain parts are near matches: the tick inside `shield-check` is close to the tick in Tabler's check icons, and the centred circle (radius 2.8) inside `eye` is close to centred circles in several Lucide and Tabler icons. The outlines around them (the shield, the eye) match nothing. Before the check, `map-folded`'s fold lines sat within 0.75 of Tabler's `map`; the folds were moved (to x 8.2 and 15.8) so it no longer matches. Material Symbols was not checked | The project's own design, apart from the Tabler-derived shapes above (MIT, full notice below) | In use. Open: the founder may redraw `source-deprivation` to remove the Tabler credit |

**Tabler Icons licence** (applies to `source-deprivation`, the one drawing taken from Tabler's `stack-2`), copied unchanged from the `@tabler/icons` 3.54.0 package's `LICENSE` on 1 December 2026:

> MIT License
>
> Copyright (c) 2020-2026 Paweł Kuna
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

**Colour variables.** `frontend/src/styles/art-palette.css` holds the light values on `:root` and the dark values in `[data-theme="dark"]` and in the `prefers-color-scheme: dark` block, like `tokens.css`. The hero pin chips use `--art-pin-<kind>`, `--art-pin-<kind>-ink`, `--art-pin-disc` and `--art-pin-edge`.

## Landing design review (`docs/assets/reviews/2026-12-11-landing/`)

Local Chromium captures for the [landing design review](../reviews/2026-12-11-landing-page-review.md). The before images show checkout `9028b3e`. The after images show the founder-approved v2 landing direction (12 December 2026): the three-surface forest/paper/linen system, unified search bar and anchored energy strip, editorial sources ledger, balanced How it works with the registered park-bench photo and full-width terraced street, and the speaking-street and viewing-notebook concepts floating directly on the showcase band without inner boxes. The map, step and evidence illustrations use the existing Vestagraph artwork and the sample data remains synthetic. The full-page captures include the project's illustrative photography by Sunkanmi Olawuwo, generated with ChatGPT (OpenAI), as credited under [Atmosphere photos](#atmosphere-photos-docsassetsimagery). Review material only.

| File | What it shows |
| --- | --- |
| `before-mobile.webp` | Current landing page at 390 px |
| `after-mobile.webp` | Proposed landing page at 390 px |
| `before-tablet.webp` | Current landing page at 768 px |
| `after-tablet.webp` | Proposed landing page at 768 px |
| `before-desktop.webp` | Current landing page at 1440 px |
| `after-desktop.webp` | Revised landing page at 1440 px |
| `before-mobile-dark.webp` | Current full landing page in dark mode at 390 px |
| `after-mobile-dark.webp` | Proposed full landing page in dark mode at 390 px |
| `before-hero-mobile-dark.webp` | Current search and complete sample in dark mode at 390 px |
| `hero-mobile-dark.webp` | Proposed search and complete sample in dark mode at 390 px |
| `before-tablet-dark.webp` | Current full landing page in dark mode at 768 px |
| `after-tablet-dark.webp` | Proposed full landing page in dark mode at 768 px |
| `before-hero-tablet-dark.webp` | Current search and complete sample in dark mode at 768 px |
| `hero-tablet-dark.webp` | Proposed search and complete sample in dark mode at 768 px |
| `before-desktop-dark.webp` | Current full landing page in dark mode at 1440 px |
| `after-desktop-dark.webp` | Proposed full landing page in dark mode at 1440 px |
| `before-hero-desktop-dark.webp` | Current search and complete sample in dark mode at 1440 px |
| `hero-desktop-dark.webp` | Proposed search and complete sample in dark mode at 1440 px |
| `sources-mobile.webp` | Corrected proposed source list at 390 px in light mode |
| `sources-mobile-dark.webp` | Corrected proposed source list at 390 px in dark mode |
| `after-mobile-empty-search.webp` | Proposed empty-search message at 390 px |
| `hero-mobile.webp` | Complete proposed search and sample section at 390 px |
| `hero-tablet.webp` | Complete proposed search and sample section at 768 px |
| `hero-desktop.webp` | Complete proposed search and sample section at 1440 px |
| `evidence-mobile.webp` | Proposed evidence example at 390 px |
| `evidence-tablet.webp` | Proposed evidence example at 768 px |
| `evidence-desktop.webp` | Proposed evidence example at 1440 px |
| `before-hero-mobile.webp` | Original search and complete sample at 390 px |
| `before-evidence-mobile.webp` | Original evidence example at 390 px |
| `before-hero-tablet.webp` | Original search and complete sample at 768 px |
| `before-evidence-tablet.webp` | Original evidence example at 768 px |
| `before-hero-desktop.webp` | Original search and complete sample at 1440 px |
| `before-evidence-desktop.webp` | Original evidence example at 1440 px |
| `how-it-works-desktop.webp` | Proposed How it works section with the existing park-bench image placed beside the nearby step. Photo by the founder, generated with ChatGPT (OpenAI) |
| `street-band-desktop.webp` | Proposed full-width band showing the founder's existing terraced-street photo, generated with ChatGPT (OpenAI) |
| `questions-mobile-dark.webp` | Proposed dark mobile Questions section with the founder's existing illustrative kitchen photograph, generated with ChatGPT (OpenAI) |

### Assistant illustration review (`docs/assets/reviews/2026-12-11-landing/assistant-example/`)

Local Chromium captures of the existing connection illustration and a proposed miniature streetscape. Both use the same section layout and artwork size.

| Files | What they show |
| --- | --- |
| `before-mobile-light.webp`, `after-mobile-light.webp` | Earlier and proposed assistant artwork at 390 px in light mode |
| `before-mobile-dark.webp`, `after-mobile-dark.webp` | Earlier and proposed assistant artwork at 390 px in dark mode |
| `before-tablet-light.webp`, `after-tablet-light.webp` | Earlier and proposed assistant artwork at 768 px in light mode |
| `before-tablet-dark.webp`, `after-tablet-dark.webp` | Earlier and proposed assistant artwork at 768 px in dark mode |
| `before-desktop-light.webp`, `after-desktop-light.webp` | Earlier and proposed assistant artwork at 1440 px in light mode |
| `before-desktop-dark.webp`, `after-desktop-dark.webp` | Earlier and proposed assistant artwork at 1440 px in dark mode |
| `speaking-street.webp` | Transparent miniature streetscape on a speech-bubble base, generated using the built-in OpenAI image generation tool. Proposed review artwork only |

### Coming next illustration review (`docs/assets/reviews/2026-12-11-landing/coming-next/`)

Local Chromium captures of the current “Coming next” section and the proposed viewing notebook in the original artwork frame. Review material only.

| Files | What they show |
| --- | --- |
| `before-mobile-light.webp`, `after-mobile-light.webp` | Current and proposed artwork at 390 px in light mode |
| `before-mobile-dark.webp`, `after-mobile-dark.webp` | Current and proposed artwork at 390 px in dark mode |
| `before-tablet-light.webp`, `after-tablet-light.webp` | Current and proposed artwork at 768 px in light mode |
| `before-tablet-dark.webp`, `after-tablet-dark.webp` | Current and proposed artwork at 768 px in dark mode |
| `before-desktop-light.webp`, `after-desktop-light.webp` | Current and proposed artwork at 1440 px in light mode |
| `before-desktop-dark.webp`, `after-desktop-dark.webp` | Current and proposed artwork at 1440 px in dark mode |
| `viewing-notebook.webp` | Transparent paper-craft illustration of a lit terraced house unfolding from a viewing notebook, generated using the built-in OpenAI image generation tool |

## Pilot visual direction (`docs/assets/reviews/2026-12-12-pilot/`)

| File | What it shows |
| --- | --- |
| `final-look.webp` | [Pilot visual direction](../reviews/2026-12-12-pilot-design-direction.md), captured locally in Chromium. Composes the existing landing and evidence proposals with a new, labelled area-result reference based on synthetic project records. Includes the project wordmark and map art. Review material only. |

## Check an area design review (`docs/assets/reviews/2026-12-12-area/`)

Local Chromium captures for the [Check an area design review](../reviews/2026-12-12-area-page-review.md). Before images show the live Next.js `/area` page on `main` (post-#582) for synthetic postcodes `NB1 4XY` and `NB7 1RR`. After images show the proposed v2 elevation carrying forward Landing v2's three-surface atlas system. Review material only.

| Files | What they show |
| --- | --- |
| `before-top-desktop.webp`, `after-top-desktop.webp` | Current and proposed above-the-fold `/area` (`NB1 4XY`) at 1440 × 900 in light mode |
| `before-top-desktop-dark.webp`, `after-top-desktop-dark.webp` | Current and proposed above-the-fold `/area` (`NB1 4XY`) at 1440 × 900 in dark mode |
| `before-sparse-desktop.webp`, `after-sparse-desktop.webp` | Current and proposed sparse/not-known `/area` (`NB7 1RR`) at 1440 × 900 in light mode |
| `before-mobile.webp`, `after-mobile.webp`, `before-mobile-dark.webp`, `after-mobile-dark.webp` | Current and proposed full `/area` (`NB1 4XY`) at 390 px in light and dark mode |
| `before-tablet.webp`, `after-tablet.webp`, `before-tablet-dark.webp`, `after-tablet-dark.webp` | Current and proposed full `/area` (`NB1 4XY`) at 768 px in light and dark mode |
| `before-desktop.webp`, `after-desktop.webp`, `before-desktop-dark.webp`, `after-desktop-dark.webp` | Current and proposed full `/area` (`NB1 4XY`) at 1440 px in light and dark mode |

## About the data design review (`docs/assets/reviews/2026-12-12-about-the-data/`)

Local Chromium captures for the [About the data design review](../reviews/2026-12-12-about-the-data-review.md). Before images show the live Next.js `/about-the-data` page on `main` (post-#587) with `Getting around` expanded. After images show the proposed design incorporating the founder's registered `07-about-the-data-banner.jpg` photo (generated with ChatGPT, OpenAI, credited under [Atmosphere photos](#atmosphere-photos-docsassetsimagery)). Review material only.

| Files | What they show |
| --- | --- |
| `before-top-desktop.webp`, `after-top-desktop.webp` | Current and proposed above-the-fold `/about-the-data` at 1440 × 900 in light mode |
| `before-top-desktop-dark.webp`, `after-top-desktop-dark.webp` | Current and proposed above-the-fold `/about-the-data` at 1440 × 900 in dark mode |
| `before-mobile.webp`, `after-mobile.webp`, `before-mobile-dark.webp`, `after-mobile-dark.webp` | Current and proposed full `/about-the-data` at 390 px in light and dark mode |
| `before-tablet.webp`, `after-tablet.webp`, `before-tablet-dark.webp`, `after-tablet-dark.webp` | Current and proposed full `/about-the-data` at 768 px in light and dark mode |
| `before-desktop.webp`, `after-desktop.webp`, `before-desktop-dark.webp`, `after-desktop-dark.webp` | Current and proposed full `/about-the-data` at 1440 px in light and dark mode |

## How it works design review (`docs/assets/reviews/2026-12-12-how-it-works/`)

Local Chromium captures for the [How it works design review](../reviews/2026-12-12-how-it-works-review.md). Before images show the live Next.js `/how-it-works` page on `main` (post-#589). After images show the proposed Editorial Field Guide incorporating the founder's registered `06-home-viewing.jpg` photo (generated with ChatGPT, OpenAI, credited under [Atmosphere photos](#atmosphere-photos-docsassetsimagery)). Review material only.

| Files | What they show |
| --- | --- |
| `before-top-desktop.webp`, `after-top-desktop.webp` | Current and proposed above-the-fold `/how-it-works` at 1440 × 900 in light mode |
| `before-top-desktop-dark.webp`, `after-top-desktop-dark.webp` | Current and proposed above-the-fold `/how-it-works` at 1440 × 900 in dark mode |
| `before-mobile.webp`, `after-mobile.webp`, `before-mobile-dark.webp`, `after-mobile-dark.webp` | Current and proposed full `/how-it-works` at 390 px in light and dark mode |
| `before-tablet.webp`, `after-tablet.webp`, `before-tablet-dark.webp`, `after-tablet-dark.webp` | Current and proposed full `/how-it-works` at 768 px in light and dark mode |
| `before-desktop.webp`, `after-desktop.webp`, `before-desktop-dark.webp`, `after-desktop-dark.webp` | Current and proposed full `/how-it-works` at 1440 px in light and dark mode |

## Energy certificate design review (`docs/assets/reviews/2026-12-12-energy-certificate/`)

Local Chromium captures for the [Check an energy certificate design review](../reviews/2026-12-12-energy-certificate-review.md). Before images show the live draft stub on `main` (post-#592). After images show the proposed empty lookup state and shown certificate dossier rendered from synthetic fixture `0000-0000-0000-0000-0001` in `packages/fixtures/generated/energy-certificate-result.json`. Review material only.

| Files | What they show |
| --- | --- |
| `before-top-desktop.webp`, `after-top-desktop.webp` | Current draft stub and proposed above-the-fold `/energy-certificate` result at 1440 × 900 in light mode |
| `before-top-desktop-dark.webp`, `after-top-desktop-dark.webp` | Current draft stub and proposed above-the-fold `/energy-certificate` result at 1440 × 900 in dark mode |
| `after-empty-desktop.webp`, `after-empty-desktop-dark.webp` | Proposed empty lookup state (before search) at 1440 px in light and dark mode |
| `before-mobile.webp`, `after-mobile.webp`, `before-mobile-dark.webp`, `after-mobile-dark.webp` | Current draft stub and proposed full `/energy-certificate` result at 390 px in light and dark mode |
| `before-tablet.webp`, `after-tablet.webp`, `before-tablet-dark.webp`, `after-tablet-dark.webp` | Current draft stub and proposed full `/energy-certificate` result at 768 px in light and dark mode |
| `before-desktop.webp`, `after-desktop.webp`, `before-desktop-dark.webp`, `after-desktop-dark.webp` | Current draft stub and proposed full `/energy-certificate` result at 1440 px in light and dark mode |

## Chat design review (`docs/assets/reviews/2026-12-12-chat/`)

Local Chromium captures for the [Ask about an area in the chat design review](../reviews/2026-12-12-chat-review.md). Before images show the live draft stub on `main` (post-#594). After images show the proposed first-visit consent card (`WCHAT-112`) and active split-pane workspace with live `NB1 4XY` Nearby widget and labelled Area Result side panel rendered from `packages/fixtures/generated/area-result.json` and `packages/fixtures/data/postcode-area.json`. Review material only.

| Files | What they show |
| --- | --- |
| `before-top-desktop.webp`, `after-top-desktop.webp` | Current draft stub and proposed above-the-fold `/chat` workspace at 1440 × 900 in light mode |
| `before-top-desktop-dark.webp`, `after-top-desktop-dark.webp` | Current draft stub and proposed above-the-fold `/chat` workspace at 1440 × 900 in dark mode |
| `after-consent-desktop.webp`, `after-consent-desktop-dark.webp` | Proposed first-visit consent card (`WCHAT-112`) with disabled composer at 1440 px in light and dark mode |
| `before-mobile.webp`, `after-mobile.webp`, `before-mobile-dark.webp`, `after-mobile-dark.webp` | Current draft stub and proposed full `/chat` workspace at 390 px in light and dark mode |
| `before-tablet.webp`, `after-tablet.webp`, `before-tablet-dark.webp`, `after-tablet-dark.webp` | Current draft stub and proposed full `/chat` workspace at 768 px in light and dark mode |
| `before-desktop.webp`, `after-desktop.webp`, `before-desktop-dark.webp`, `after-desktop-dark.webp` | Current draft stub and proposed full `/chat` workspace at 1440 px in light and dark mode |

## Use in ChatGPT or Claude design review (`docs/assets/reviews/2026-12-12-use-in-chatgpt-or-claude/`)

Local Chromium captures for the [Use in ChatGPT or Claude design review](../reviews/2026-12-12-use-in-chatgpt-or-claude-review.md). Before images show the live draft stub on `main` (post-#599). After images show the proposed MCP Connector Setup & Data Transparency Guide across 390, 768, and 1440 px in light and dark mode. Review material only.

| Files | What they show |
| --- | --- |
| `before-top-desktop.webp`, `after-top-desktop.webp` | Current draft stub and proposed above-the-fold `/use-in-chatgpt-or-claude` at 1440 × 900 in light mode |
| `before-top-desktop-dark.webp`, `after-top-desktop-dark.webp` | Current draft stub and proposed above-the-fold `/use-in-chatgpt-or-claude` at 1440 × 900 in dark mode |
| `after-claude-desktop.webp`, `after-claude-desktop-dark.webp` | Proposed interactive Claude connector tab and dialog mockup at 1440 px in light and dark mode |
| `before-mobile.webp`, `after-mobile.webp`, `before-mobile-dark.webp`, `after-mobile-dark.webp` | Current draft stub and proposed full `/use-in-chatgpt-or-claude` at 390 px in light and dark mode |
| `before-tablet.webp`, `after-tablet.webp`, `before-tablet-dark.webp`, `after-tablet-dark.webp` | Current draft stub and proposed full `/use-in-chatgpt-or-claude` at 768 px in light and dark mode |
| `before-desktop.webp`, `after-desktop.webp`, `before-desktop-dark.webp`, `after-desktop-dark.webp` | Current draft stub and proposed full `/use-in-chatgpt-or-claude` at 1440 px in light and dark mode |

## Privacy notice design review (`docs/assets/reviews/2026-12-13-privacy/`)

Local Chromium captures for the [Privacy notice design review](../reviews/2026-12-13-privacy-review.md). Before images show the live Next.js `/privacy` page on `main` (post-#602). After images show the proposed Scannable Legal Dossier preserving all 11 live sections and the `SE-07` mail-service placeholder verbatim across 390, 768, and 1440 px in light and dark mode. Review material only.

| Files | What they show |
| --- | --- |
| `before-top-desktop.webp`, `after-top-desktop.webp` | Current and proposed above-the-fold `/privacy` at 1440 × 900 in light mode |
| `before-top-desktop-dark.webp`, `after-top-desktop-dark.webp` | Current and proposed above-the-fold `/privacy` at 1440 × 900 in dark mode |
| `before-mobile.webp`, `after-mobile.webp`, `before-mobile-dark.webp`, `after-mobile-dark.webp` | Current and proposed full `/privacy` at 390 px in light and dark mode |
| `before-tablet.webp`, `after-tablet.webp`, `before-tablet-dark.webp`, `after-tablet-dark.webp` | Current and proposed full `/privacy` at 768 px in light and dark mode |
| `before-desktop.webp`, `after-desktop.webp`, `before-desktop-dark.webp`, `after-desktop-dark.webp` | Current and proposed full `/privacy` at 1440 px in light and dark mode |

## Recovery & Loading design review (`docs/assets/reviews/2026-12-13-recovery-screens/`)

Local Chromium captures and bespoke transparent papercraft illustrations for the [Recovery & Loading states design review](../reviews/2026-12-13-recovery-screens-review.md). Before images show the live Next.js `not-found.tsx` (404) and `ErrorMessage` (`error.tsx` / `global-error.tsx`) on `main` (post-#604). After images show the bespoke papercraft 404 hero, illustrated standalone Error stage, and engineered `loading.tsx` + `<VestagraphLoader />` system across 390, 768, and 1440 px in light and dark mode.

| Files | What they show |
| --- | --- |
| `not-found-street.webp` | Bespoke transparent cut-paper architectural diorama of two Georgian townhouses flanking an empty dashed plot with a folded paper map and brass compass (for `not-found.tsx`) |
| `error-blueprint.webp` | Bespoke transparent cut-paper architectural diorama of a miniature English terrace paused mid-assembly with its terracotta roof lifted beside a rolled blueprint and brass ruler (for `error-message.tsx`) |
| `before-404-desktop.webp`, `after-404-desktop.webp`, `before-404-desktop-dark.webp`, `after-404-desktop-dark.webp` | Current and proposed 404 page at 1440 px in light and dark mode |
| `before-404-tablet.webp`, `after-404-tablet.webp`, `before-404-tablet-dark.webp`, `after-404-tablet-dark.webp` | Current and proposed 404 page at 768 px in light and dark mode |
| `before-404-mobile.webp`, `after-404-mobile.webp`, `before-404-mobile-dark.webp`, `after-404-mobile-dark.webp` | Current and proposed 404 page at 390 px in light and dark mode |
| `before-error-desktop.webp`, `before-error-desktop-dark.webp` | Faithful current `ErrorMessage` baseline at 1440 px in light and dark mode |
| `after-error-desktop.webp`, `after-error-desktop-dark.webp` | Proposed standalone illustrated Error stage at 1440 px in light and dark mode |
| `after-error-tablet.webp`, `after-error-tablet-dark.webp` | Proposed standalone illustrated Error stage at 768 px in light and dark mode |
| `after-error-mobile.webp`, `after-error-mobile-dark.webp` | Proposed standalone illustrated Error stage at 390 px in light and dark mode |
| `after-loading-desktop.webp`, `after-loading-desktop-dark.webp` | Proposed `loading.tsx` route skeleton + `<VestagraphLoader />` variants at 1440 px in light and dark mode |
| `after-loading-tablet.webp`, `after-loading-tablet-dark.webp` | Proposed `loading.tsx` route skeleton + `<VestagraphLoader />` variants at 768 px in light and dark mode |
| `after-loading-mobile.webp`, `after-loading-mobile-dark.webp` | Proposed `loading.tsx` route skeleton + `<VestagraphLoader />` variants at 390 px in light and dark mode |

## Chat Widgets & Edge States addendum (`docs/assets/reviews/2026-12-13-chat-widgets/`)

Local Chromium captures for the [Chat Widgets & Edge States design review](../reviews/2026-12-13-chat-widgets-review.md) (addendum to Page 6 `/chat`, issue `#600`). Shows the Compare table widget (`NB1 4XY` vs `NB7 1RR`), multi-agent comparison progress checklist (`WCHAT-148`), `"Compare another area"` replacement flow (`WCHAT-54`), Council widget (`E06999001`), embedded ChatGPT/Claude MCP widget, partial tool-failure state (`WCHAT-31`), and fail-closed pause/budget banners (`WCHAT-24`, `WCHAT-27`, `WCHAT-28`, `WCHAT-147`) at 390 and 1440 px in light and dark mode. Review material only.

| Files | What they show |
| --- | --- |
| `after-compare-desktop.webp`, `after-compare-desktop-dark.webp` | Compare table, progress checklist, and low-balance warnings at 1440 px in light and dark mode |
| `after-compare-mobile.webp`, `after-compare-mobile-dark.webp` | Compare table, progress checklist, and low-balance warnings at 390 px in light and dark mode |
| `after-states-desktop.webp`, `after-states-desktop-dark.webp` | Council widget, embedded MCP widget, partial failure, and pause/budget banners at 1440 px in light and dark mode |
| `after-states-mobile.webp`, `after-states-mobile-dark.webp` | Council widget, embedded MCP widget, partial failure, and pause/budget banners at 390 px in light and dark mode |
| `after-places-desktop.webp`, `after-places-desktop-dark.webp` | Places around (800 m radial mini-map + category filters + distance bars), Schools, and Transport & buses widgets at 1440 px in light and dark mode |
| `after-places-mobile.webp`, `after-places-mobile-dark.webp` | Places around, Schools, and Transport & buses widgets at 390 px in light and dark mode |
