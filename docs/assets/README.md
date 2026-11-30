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

Generated by the founder with **ChatGPT (OpenAI)** on 11 November 2026 from prompts on the design canvas's Imagery board (07 and 08 from the follow-up prompts for the About the data header and a quiet park scene), and reviewed by a person before use (Claude Code checked each against the rules below on 11 November 2026). Files are the JPEGs as supplied by the founder (2400 × 1600 unless stated). They carry **no embedded provenance metadata** (only a JFIF header: no EXIF, XMP or C2PA content credentials), so the AI-generated label lives in this register and in the notice in `README.md`. Web-sized copies are made at build time.

| File | What it shows | Planned use | Terms and attribution | Status |
|---|---|---|---|---|
| `01-terraced-street.jpg` | An English terraced street of brick houses in early evening light, one window lit, a bicycle by the railings | Landing photo band | As for the concept images above: the user owns the output under OpenAI's Terms of Use, on the condition that OpenAI's Sharing & publication policy is followed: **credit the creator** and **label clearly as AI-generated**, after human review. Terms as recorded on 23 October 2026; re-checking on 11 November 2026 failed (the pages refused automated requests), so recheck by hand before the public launch (stage 5b). | Approved for the private prototype and design canvas |
| `02-kitchen-table.jpg` | A kitchen table by a window with tea, a notebook (illegible), house keys and a folded map without place names | Landing, beside the FAQ | As above | As above |
| `03-neighbourhood-high-street.jpg` | A small high street: greengrocer, bakery, a pharmacy cross without lettering, a bus shelter; people only distant and blurred | About the data header | As above | As above |
| `04-neighbourhood-park.jpg` | A park path between mature trees, a bench, a playground behind | How it works or onboarding (never a home's Nearby tab) | As above | As above |
| `05-moving-day.jpg` | Unlabelled moving boxes in an empty sunlit room | 404 page or onboarding (later) | As above | As above |
| `06-home-viewing.jpg` | A hand photographing an empty living room on a phone; the screen shows only the room | How it works or onboarding (never inside a home) | As above | As above |
| `07-about-the-data-banner.jpg` | A wide high street in morning light: tree-lined pavement, a greengrocer's awning, a bakery, a pharmacy cross without lettering, a bus shelter, a distant church tower; people only as blurred distant shapes; open sky on the left for a headline (2800 × 1200) | About the data page header | As above | As above |
| `08-park-bench.jpg` | A park bench under a tree beside a curving path, a playground and terraced rooftops far behind (1600 × 1200) | How it works or onboarding (never a home's Nearby tab) | As above | As above |

**Rules for these photos:**
- **Labelling (founder decision, 11 November 2026, overriding the visible-label rule recorded on 23 October 2026):** atmosphere photos carry **no visible caption**. Instead, the alt text starts “Illustrative photo:” and the site footer says “Some photos on this site are AI-generated illustrations.” **Risk:** the 23 October record of OpenAI's Sharing & publication policy says shared generations must be clearly labelled as AI-generated in a way no one could miss. **Before the public launch (stage 5b), re-check the policy by hand; if it still requires a visible label, restore one** (a small caption under each photo). Until then the photos are already public in this repository, where the notice in `README.md` labels them as AI-generated; the design canvas is shared by link (decision 0045's exception) and its footer note says some photos are AI-generated.
- **Amended 30 November 2026 (founder; register line FE-94):** the founder typed "we dont need a line for ai generated photos please" [sic] and chose "No line now, recheck before launch (Recommended)". For now the site footer carries no AI-generated line. **Launch blocker:** before the public launch, re-check OpenAI's Sharing & publication policy by hand; if it still requires a label, restore one. The 11 November 2026 text above stays as the record.
- Credit: Sunkanmi Olawuwo, generated with ChatGPT (OpenAI).
- They set atmosphere only. None is placed next to a specific home, postcode or result, including a home's own tabs (Nearby, Viewings, Questions) and their empty states, so no picture implies a real place.
- None shows house numbers, readable signs, estate-agent boards, brand logos or identifiable faces (checked 11 November 2026).
- Copyright in AI-generated images may not be protectable, so the all-rights-reserved notice can't be relied on to stop others copying them.
- If OpenAI's terms change in a way that conflicts with this use, remove the photos from the prototype and the repository.
- **Terms check (founder, 13 November 2026):** the founder closed the carried-over to-do to check OpenAI's image terms before stage 5b: "OpenAI has no issues with images , i generated them it is my responsibility". This is the founder's view; OpenAI's terms were not re-read on that date. The founder generated these images and takes responsibility for their use. The labelling rules above, including the separate re-check of the publication policy's labelling conditions before the public area check (stage 5b), still apply.
