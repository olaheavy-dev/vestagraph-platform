import { expect, test, type Page } from "@playwright/test";
import areaResult from "../../src/lib/generated/area-result.json";
import { over, ratio, rgb } from "../support/contrast";

// Parity for the area result in its approved v3 design (#585). FE-111: the approved review (docs/reviews/2026-12-12-area-page-review.md),
// the pilot design direction's locked decisions and the renders in docs/assets/reviews/2026-12-12-area/ replace the canvas boards for this
// page, so the values below are the review's: the three surfaces (forest #103229 / #0C211C, paper #FAF8F2 / #0D1117, linen #F1EDE3 /
// #121922), the clay-hearth underline (#E49A74 / #E8A07A), the mint Share, the 20 / 32 / 40 px rail, the 4-column ledger and the 1.5 px
// dashed gap cards. Run once per project: light and dark at 390 and 1440 px, with reduced motion.

const width = (page: Page) => page.viewportSize()!.width;
const dark = (page: Page) =>
    page.evaluate(() => window.matchMedia("(prefers-color-scheme: dark)").matches);
const style = (page: Page, selector: string, property: string) =>
    page
        .locator(selector)
        .first()
        .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);
const px = async (page: Page, selector: string, property: string) =>
    parseFloat(await style(page, selector, property));

test.describe("the area result (v3)", () => {
    test.beforeEach(async ({ page }) => {
        await page.goto("/area#sample");
        await expect(page.getByRole("heading", { level: 1, name: "NB1 4XY" })).toBeVisible();
    });

    test("one h1, the postcode, with the clay-hearth underline, on the Forest Atlas header", async ({
        page,
    }) => {
        await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
        await expect(page.getByRole("heading", { name: "Check an area" })).toHaveCount(0);
        const isDark = await dark(page);
        expect(await style(page, "[data-hearth]", "box-shadow")).toContain(
            isDark ? "rgb(232, 160, 122)" : "rgb(228, 154, 116)",
        );
        expect(await style(page, "[data-area-found] .atlas-forest", "background-color")).toBe(
            isDark ? "rgb(12, 33, 28)" : "rgb(16, 50, 41)",
        );
        expect(await style(page, "[data-area-found]", "background-color")).toBe(
            isDark ? "rgb(13, 17, 23)" : "rgb(250, 248, 242)",
        );
        // One navigation row: "← Check another postcode" and "Back to Vestagraph", side by side.
        const back = (await page.getByRole("link", { name: "Back to Vestagraph" }).boundingBox())!;
        const another = (await page
            .getByRole("link", { name: "← Check another postcode" })
            .boundingBox())!;
        expect(Math.abs(back.y - another.y)).toBeLessThan(4);
        await expect(page.getByRole("link", { name: "← Back to Vestagraph" })).toHaveCount(0);
    });

    test("the header keeps the page rail: 20 px at 390 and 40 px at 1440", async ({ page }) => {
        expect(await px(page, "[data-area-found] header", "padding-left")).toBe(
            width(page) >= 1024 ? 40 : 20,
        );
    });

    test("Share: 44 px tall, 16 px at 600, the mint action inside the coverage plaque", async ({
        page,
    }) => {
        const share = page.getByRole("button", { name: "Share", exact: true });
        expect((await share.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        const css = await share.evaluate((el) => {
            const s = getComputedStyle(el);
            return { size: s.fontSize, weight: s.fontWeight, bg: s.backgroundColor };
        });
        // The landing's own mint (`--color-land-mint`: #A6E3C7 light, #9FD3BA dark), so Share and the landing's button match.
        const isDark = await dark(page);
        expect(css).toEqual({
            size: "16px",
            weight: "600",
            bg: isDark ? "rgb(159, 211, 186)" : "rgb(166, 227, 199)",
        });
        await expect(
            page.locator("[data-coverage-plaque]").getByRole("button", { name: "Share" }),
        ).toHaveCount(1);
        // The bar has one segment per counted topic the answer reports (15 found for NB1 4XY), and it is a picture only.
        await expect(page.locator('[data-coverage-bar] [data-segment="found"]')).toHaveCount(15);
        await expect(page.locator("[data-coverage-bar]")).toHaveAttribute("aria-hidden", "true");
    });

    test("At a glance starts straight under the header: the strip, then the ledger, with Remember postcodes far below", async ({
        page,
    }) => {
        const header = (await page.locator("[data-area-found] header").boundingBox())!;
        const glance = (await page.locator("#at-a-glance").boundingBox())!;
        expect(glance.y - (header.y + header.height)).toBeLessThan(2);
        const remember = (await page
            .getByRole("region", { name: "Remember postcodes on this device" })
            .boundingBox())!;
        expect(remember.y).toBeGreaterThan(glance.y + glance.height);
    });

    test("At a glance on a phone: four tiles with 28 px counts at 600, and the ledger below", async ({
        page,
    }) => {
        test.skip(width(page) >= 768, "phone layout");
        expect(await px(page, "#at-a-glance .grid .font-display", "font-size")).toBe(28);
        expect(await style(page, "#at-a-glance .grid .font-display", "font-weight")).toBe("600");
        await expect(page.locator("#at-a-glance li")).toHaveCount(4);
    });

    test("At a glance on desktop: a 4-column hairline ledger of 40 px figures at 600, each with its pin and walking time", async ({
        page,
    }) => {
        test.skip(width(page) < 1024, "desktop layout");
        const columns = await style(page, "#at-a-glance ul", "grid-template-columns");
        expect(columns.split(" ")).toHaveLength(4);
        expect(await px(page, "#at-a-glance li .font-display", "font-size")).toBe(40);
        expect(await style(page, "#at-a-glance li .font-display", "font-weight")).toBe("600");
        await expect(page.locator("#at-a-glance li [data-pin]")).toHaveCount(4);
        await expect(page.locator("#at-a-glance li").first()).toContainText("2 min walk");
        // No nested cards: the ledger's items carry no card shadow.
        expect(await style(page, "#at-a-glance li", "box-shadow")).toBe("none");
    });

    test("a topic row: 16 px top padding, a 16 px name at 500, 14 px summary, 12 px level, and the headline right-aligned", async ({
        page,
    }) => {
        const row = "#topic-sold-nearby";
        expect(await px(page, row, "padding-top")).toBe(16);
        expect(await px(page, `${row} h3`, "font-size")).toBe(16);
        expect(await style(page, `${row} h3`, "font-weight")).toBe("500");
        expect(await px(page, `${row} p`, "font-size")).toBe(14);
        expect(await px(page, `${row} p.text-xs`, "font-size")).toBe(12);
        const headline = (await page.locator(`${row} [data-headline]`).boundingBox())!;
        const name = (await page.locator(`${row} h3`).boundingBox())!;
        expect(headline.x).toBeGreaterThan(name.x + name.width / 2);
        await expect(page.locator(`${row} [data-headline]`)).toContainText("£184,000");
    });

    test("Larger text at 320 and 390 px: a topic row's summary and headline never overlap and nothing scrolls sideways", async ({
        page,
    }) => {
        await page.evaluate(() =>
            document.documentElement.setAttribute("data-text-size", "larger"),
        );
        expect(await px(page, "html", "font-size")).toBe(22);
        for (const size of [320, 390]) {
            await page.setViewportSize({ width: size, height: 900 });
            await page.waitForTimeout(150);
            const overflow = await page.evaluate(
                () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
            );
            expect(overflow, `${size} px sideways scroll`).toBeLessThanOrEqual(0);
            for (const key of ["sold-nearby", "deprivation", "broadband"]) {
                const row = `#topic-${key}`;
                const body = (await page.locator(`${row} h3`).boundingBox())!;
                const summary = (await page.locator(`${row} p`).first().boundingBox())!;
                const metric = (await page.locator(`${row} [data-headline]`).boundingBox())!;
                const li = (await page.locator(row).boundingBox())!;
                // The summary keeps a readable width, and the metric either sits clear of it or below it.
                expect(summary.width, `${size} px ${key} summary width`).toBeGreaterThanOrEqual(
                    120,
                );
                const clearBeside = metric.x >= summary.x + summary.width - 1;
                const below = metric.y >= summary.y + summary.height - 1;
                expect(clearBeside || below, `${size} px ${key} overlap`).toBe(true);
                expect(
                    metric.x + metric.width,
                    `${size} px ${key} metric inside row`,
                ).toBeLessThanOrEqual(li.x + li.width + 1);
                expect(body.x).toBeGreaterThanOrEqual(li.x);
            }
        }
    });

    // FE-127 (founder, 16 Dec 2026: "Remove everywhere (Recommended)"): the stamp is text, not a control (FE-107), so the 44 px target
    // check is gone; it stays 12 px at 500, on a 16 px line, and is never focusable or a link.
    test("a source stamp: 12 px at 500 on a 16 px line, not focusable and not a link", async ({
        page,
    }) => {
        const stamp = "#topic-getting-around [data-stamp]";
        expect(await px(page, stamp, "font-size")).toBe(12);
        expect(await style(page, stamp, "font-weight")).toBe("500");
        expect(await style(page, stamp, "line-height")).toBe("16px");
        const first = page.locator(stamp).first();
        await expect(first).toBeVisible();
        expect(await first.evaluate((el) => el.closest("a, button, summary") === null)).toBe(true);
        expect(await first.locator("a, button, [tabindex]").count()).toBe(0);
    });

    test("Coming next is a full-width linen band with the illustration on it and no middot", async ({
        page,
    }) => {
        const band = page.getByRole("region", { name: "Coming next — not available yet" });
        const isDark = await dark(page);
        expect(await band.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
            isDark ? "rgb(18, 25, 34)" : "rgb(241, 237, 227)",
        );
        const box = (await band.boundingBox())!;
        expect(Math.round(box.width)).toBe(
            await page.evaluate(() => document.documentElement.clientWidth),
        );
        const art = band.locator("img");
        await expect(art).toHaveAttribute("src", "/images/viewing-notebook.webp");
        await art.scrollIntoViewIfNeeded();
        // It loads lazily, so wait for it rather than read it once.
        await expect
            .poll(() => art.evaluate((img) => (img as HTMLImageElement).naturalWidth))
            .toBeGreaterThan(0);
    });

    test("the Places ledger is on linen with right-aligned tabular distances, and Remember postcodes is straight under it", async ({
        page,
    }) => {
        const places = page.getByRole("complementary", { name: "Places near NB1 4XY" });
        const isDark = await dark(page);
        expect(await places.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
            isDark ? "rgb(18, 25, 34)" : "rgb(241, 237, 227)",
        );
        const first = places.getByRole("listitem").first();
        await expect(first).toContainText("Bus stop — 2 min walk");
        expect(
            await first
                .locator(".tabular-nums")
                .evaluate((el) => getComputedStyle(el).fontVariantNumeric),
        ).toContain("tabular-nums");
        const placesBox = (await places.boundingBox())!;
        const remember = (await page
            .getByRole("region", { name: "Remember postcodes on this device" })
            .boundingBox())!;
        expect(remember.y).toBeGreaterThan(placesBox.y + placesBox.height - 1);
    });

    test("no sideways scroll at 320, 390, 768, 1024 and 1440 px", async ({ page }) => {
        for (const size of [320, 390, 768, 1024, 1440]) {
            await page.setViewportSize({ width: size, height: 900 });
            await page.waitForTimeout(150);
            const overflow = await page.evaluate(
                () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
            );
            expect(overflow, `${size} px`).toBeLessThanOrEqual(0);
        }
    });
});

// FE-122 (founder, 14 Dec 2026: "Fold the long lists", nothing removed; "'Show sources' (Recommended)"): How we got this's line per
// topic sits behind a "Show sources" fold (ShowSources.tsx, a native <details>), and so does the topic details panel's group of two or
// more stamps. FE-127 (founder, 16 Dec 2026: "Approve, inline everywhere (Recommended)") amends FE-122 for topic rows: a row's stamps sit
// on its level line, all in view, with no fold. The per-topic "Topics in <chapter>" links are gone ("Remove them").
test.describe("How we got this folds behind Show sources; topic rows do not (FE-122, FE-127)", () => {
    test.beforeEach(async ({ page }) => {
        await page.goto("/area#sample");
        await expect(page.getByRole("heading", { level: 1, name: "NB1 4XY" })).toBeVisible();
    });

    test("only How we got this folds, closed at first, with its content still in the page; no stamp outside it is folded", async ({
        page,
    }) => {
        const folds = page.locator("[data-area-found] details[data-sources-fold]");
        await expect(folds).toHaveCount(1);
        await expect(page.locator("#how-we-got-this details[data-sources-fold]")).toHaveCount(1);
        expect(
            await folds.evaluateAll((all) => all.filter((d) => d.hasAttribute("open")).length),
        ).toBe(0);
        await expect(page.locator("#topics details")).toHaveCount(0);
        // At a glance, the topic rows and the Places list: every stamp in view, none folded.
        expect(
            await page
                .locator("[data-area-found] [data-stamp]")
                .evaluateAll(
                    (all) =>
                        all.filter((el) => !el.closest("#how-we-got-this") && el.closest("details"))
                            .length,
                ),
        ).toBe(0);
        const how = page.getByRole("region", { name: "How we got this", exact: true });
        await expect(how).toContainText("Departure times do not establish that a bus runs on time");
        // The note and the About the data link stay outside the fold.
        await expect(how.getByText(/Distances are straight-line/)).toBeVisible();
        await expect(how.getByRole("link", { name: /About the data →/ })).toBeVisible();
    });

    test("the fold opens and closes by keyboard, says Hide sources while open, and its toggle is at least 44 px", async ({
        page,
    }) => {
        const how = page.getByRole("region", { name: "How we got this", exact: true });
        const toggle = how.locator("summary");
        await expect(toggle).toHaveAccessibleName("Show sources and limits for each topic");
        await expect(toggle).toHaveText("Show sources");
        const box = (await toggle.boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.width).toBeGreaterThanOrEqual(44);
        const line = how.getByText("Getting around", { exact: true });
        await toggle.focus();
        await page.keyboard.press("Enter");
        await expect(line).toBeVisible();
        await expect(how.locator("details")).toHaveAttribute("open", "");
        await expect(toggle).toHaveAccessibleName("Hide sources and limits for each topic");
        await expect(toggle).toHaveText("Hide sources");
        await page.keyboard.press("Space");
        await expect(line).toBeHidden();
        await expect(toggle).toHaveAccessibleName("Show sources and limits for each topic");
    });

    test("in print the folded list shows although the fold is closed, the toggle does not, and every topic-row stamp prints", async ({
        page,
    }) => {
        // Emulated print media fires no beforeprint event, so this proves the print rule in atlas.css on its own.
        await page.emulateMedia({ media: "print" });
        const how = page.getByRole("region", { name: "How we got this", exact: true });
        await expect(how.getByText("Getting around", { exact: true })).toBeVisible();
        await expect(
            page.locator("[data-area-found] details[data-sources-fold] > summary").first(),
        ).toBeHidden();
        expect(
            await page
                .locator("[data-area-found] details[data-sources-fold]")
                .evaluateAll((all) => all.filter((d) => d.hasAttribute("open")).length),
        ).toBe(0);
        const stamps = page.locator("#topics [data-stamp]");
        expect(await stamps.count()).toBe(TOPIC_ROW_STAMPS);
        for (const stamp of await stamps.all()) await expect(stamp).toBeVisible();
    });

    test("no chapter lists links to its topics (Topics in <chapter>, removed)", async ({
        page,
    }) => {
        await expect(page.getByRole("list", { name: /^Topics in / })).toHaveCount(0);
        await expect(page.locator("[data-topic-links]")).toHaveCount(0);
    });
});

// Sources inline on each fact line (#636, FE-127). Worked by hand for NB1 4XY, not read from the view code (rule 2's test exception):
// each topic row's sources are its records' `source.label` values in packages/fixtures/data/postcode-area.json, once each, in the
// topic's record order (Getting around: TRANSPORT-STOP-1 to 3, then BUS-DEPARTURES-1 to 4; Schools: SCHOOL-1 and 2, SCHOOL-INSPECTION-1
// and 2, SCHOOL-DEMAND-1 and 2; Family view: SCHOOL, AMENITY, SCHOOL-DEMAND; Housing affordability: AFFORDABILITY-1, COUNCIL-RENT-1;
// each other topic one record kind). 16 rows (air quality was removed in batch 7, #678), 22 stamps.
const S = "Synthetic sample, shaped like ";
const ROW_SOURCES: { [key: string]: string[] } = {
    "getting-around": [`${S}the NaPTAN stop data`, `${S}the Bus Open Data Service timetable data`],
    "everyday-places": [`${S}an OpenStreetMap extract`],
    "places-of-worship": [`${S}an OpenStreetMap extract`],
    schools: [
        `${S}the Get Information about Schools register`,
        `${S}the Ofsted inspection outcomes data`,
        `${S}the council school admissions statistics`,
    ],
    "family-view": [
        `${S}the Get Information about Schools register`,
        `${S}an OpenStreetMap extract`,
        `${S}the council school admissions statistics`,
    ],
    "planning-nearby": [`${S}the Planning Data Platform`],
    flood: [`${S}the Environment Agency postcodes-in-areas-at-risk download`],
    crime: [`${S}the police.uk crime data`],
    "sold-nearby": [`${S}the HM Land Registry Price Paid Data`],
    broadband: [`${S}the Ofcom Connected Nations postcode data`],
    radon: [`${S}the BGS and UKHSA Indicative Atlas of Radon`],
    "council-tax-by-band": [`${S}the council tax levels set by local authorities`],
    "housing-affordability": [
        `${S}the ONS house price to workplace-based earnings ratio`,
        `${S}the ONS Price Index of Private Rents`,
    ],
    deprivation: [`${S}the English Indices of Deprivation 2025`],
    "transport-connectivity": [`${S}a published transport connectivity measure`],
    "green-space": [`${S}the Natural England Accessible Greenspace Standard data`],
};
// Getting around 2, Everyday places 1, Places of worship 1, Schools 3, Family view 3, seven one-source rows (Planning, Flood, Recorded
// crime, Sold nearby, Broadband, Radon, Council tax) 7, Housing affordability 2, Deprivation 1, Transport connectivity 1, Green space 1:
// 2 + 1 + 1 + 3 + 3 + 7 + 2 + 1 + 1 + 1 = 22 (the brief's inventory, less air quality's one).
const TOPIC_ROW_STAMPS = 22;
// The page's `[data-stamp]` count before this change, measured on 17 Dec 2026 on feat/osm-places-page at 60ffe8c (the parent of #636's
// branch), NB1 4XY, no panel open, light at 1440 and 390 px (both 62): At a glance 4, Places near NB1 4XY 14, topic rows 22 (12 in view
// and 10 in four "Show sources" folds), How we got this 22 (one fold). Nothing may be dropped (rule 1, FE-122).
// EXPECTED_STAMPS_NB1_4XY is the sample page's full stamp count (At a glance, Places, topic rows and How we got this) after the change.
// It must equal that count measured before #636 (62 on 17 Dec 2026), so no source is dropped.
const EXPECTED_STAMPS_NB1_4XY = 62;
// The page height before this change at 1440 px, measured in the same run (document scroll height, light): 6,207 px. The approved
// render is 4,088 px; the rest of the gap is a follow-up (founder, 16 Dec 2026: "Accept, measure, follow up (Recommended)").
const HEIGHT_BEFORE_1440 = 6207;

test.describe("sources inline on each fact line (#636, FE-127)", () => {
    test.beforeEach(async ({ page }) => {
        await page.goto("/area#sample");
        await expect(page.getByRole("heading", { level: 1, name: "NB1 4XY" })).toBeVisible();
    });

    test("every source stamp is still in the page, and every topic-row stamp is in view without pressing anything", async ({
        page,
    }) => {
        await expect(page.locator("[data-stamp]")).toHaveCount(EXPECTED_STAMPS_NB1_4XY);
        const rowStamps = page.locator("#topics [data-stamp]");
        await expect(rowStamps).toHaveCount(TOPIC_ROW_STAMPS);
        for (const stamp of await rowStamps.all()) await expect(stamp).toBeVisible();
    });

    test("each topic row's level line carries its sources, verbatim and in order, in a list named for the topic", async ({
        page,
    }) => {
        const rows = page.locator("#topics li[id^='topic-']");
        await expect(rows).toHaveCount(Object.keys(ROW_SOURCES).length);
        for (const [key, labels] of Object.entries(ROW_SOURCES)) {
            const row = page.locator(`#topic-${key}`);
            const name = (
                (await row.getByRole("heading", { level: 3 }).textContent()) ?? ""
            ).trim();
            const list = row.getByRole("list", { name: `Sources for ${name}` });
            const texts = (await list.locator("[data-stamp]").allTextContents()).map((t) =>
                t.trim(),
            );
            expect(texts, key).toEqual(labels);
            // The list sits on the level line, after the area words where the row has them (Recorded crime has none).
            await expect(row.locator("[data-level-line]")).toContainText(labels[0]!);
        }
        await expect(page.locator("#topic-crime [data-level-line] p")).toHaveCount(0);
        await expect(page.locator("#topic-schools [data-level-line] p")).toHaveText(
            "From the postcode centre",
        );
    });

    test("the level line runs the full width of the row, past the headline figure, and wraps with no 44 px box", async ({
        page,
    }) => {
        const row = page.locator("#topic-schools");
        const line = (await row.locator("[data-level-line]").boundingBox())!;
        const metric = (await row.locator("[data-headline]").boundingBox())!;
        const li = (await row.boundingBox())!;
        // It starts under the name (indented past the tile) and ends at the row's right edge, past the figure's left edge.
        expect(line.x + line.width).toBeGreaterThan(metric.x);
        expect(line.x + line.width).toBeLessThanOrEqual(li.x + li.width + 1);
        expect(line.y).toBeGreaterThanOrEqual(metric.y);
        // Three sources wrap like a sentence on 16 px lines: never a 44 px line per stamp.
        expect(line.height % 16, `level line ${line.height} px`).toBeLessThan(1);
        expect(line.height).toBeLessThan(3 * 44);
    });

    test("a click on a stamp does not open the topic, and a click on the level line's blank space does", async ({
        page,
    }) => {
        // Only the line's text is raised above the row's open-the-topic area (P3-1, 7S review): no dead strip across the row.
        await page.locator("#topic-flood [data-stamp] > span").first().click();
        await expect(page.locator("[data-topic-detail]")).toHaveCount(0);
        // Find a point on a level line to the right of its last line of text, at least 16 px clear of it.
        const point = await page.evaluate(() => {
            const measure = (line: Element) => {
                const box = line.getBoundingClientRect();
                const rects = [...line.querySelectorAll("p, [data-stamp]")].flatMap((el) => [
                    ...el.getClientRects(),
                ]);
                const last = rects.reduce((a, b) =>
                    b.bottom > a.bottom || (b.bottom === a.bottom && b.right > a.right) ? b : a,
                );
                return {
                    gap: box.right - last.right,
                    x: (last.right + box.right) / 2,
                    y: (last.top + last.bottom) / 2,
                };
            };
            for (const line of document.querySelectorAll("#topics [data-level-line]")) {
                if (measure(line).gap < 32) continue;
                line.scrollIntoView({ block: "center" });
                const { x, y } = measure(line);
                return { x, y };
            }
            return null;
        });
        expect(point, "a level line with blank space after its text").not.toBeNull();
        await page.mouse.click(point!.x, point!.y);
        await expect(page.locator("[data-topic-detail]")).toBeVisible();
    });

    test("on a phone and a tablet the chevron stays beside the headline figure, never on a line of its own", async ({
        page,
    }) => {
        // 7S visual review P2-1: the 390 px board keeps the chevron on the head line, to the right of a 96 px figure.
        for (const size of [320, 390, 768]) {
            await page.setViewportSize({ width: size, height: 900 });
            await page.waitForTimeout(150);
            const rows = page
                .locator("#topics li[id^='topic-']")
                .filter({ has: page.locator("[data-headline]") });
            expect(await rows.count()).toBeGreaterThan(5);
            for (const row of await rows.all()) {
                const id = await row.getAttribute("id");
                const metric = (await row.locator("[data-headline]").boundingBox())!;
                const chevron = (await row
                    .locator("svg[data-icon='chevron-right']")
                    .boundingBox())!;
                // Beside the figure: the chevron's top is within the figure's height, and it is to the figure's right.
                expect(chevron.y, `${size} px ${id}`).toBeGreaterThanOrEqual(metric.y - 1);
                expect(chevron.y, `${size} px ${id}`).toBeLessThan(metric.y + metric.height);
                expect(chevron.x, `${size} px ${id}`).toBeGreaterThanOrEqual(
                    metric.x + metric.width - 1,
                );
                if (size >= 390) {
                    // From 390 px the figure is on the name's line, so the chevron is too.
                    const name = (await row.locator("h3").boundingBox())!;
                    expect(chevron.y, `${size} px ${id} head line`).toBeLessThan(
                        name.y + name.height,
                    );
                }
            }
        }
    });

    test("the stamps are in the secondary text colour, in both themes", async ({ page }) => {
        const { stamp, secondary } = await page
            .locator("#topic-schools [data-stamp]")
            .first()
            .evaluate((el) => {
                const probe = document.createElement("span");
                probe.style.color = "var(--color-text-secondary)";
                el.parentElement!.appendChild(probe);
                const value = getComputedStyle(probe).color;
                probe.remove();
                return { stamp: getComputedStyle(el).color, secondary: value };
            });
        expect(stamp).toBe(secondary);
    });

    test("Tab moves through the topics with no fold toggle, and no stamp takes focus", async ({
        page,
    }) => {
        await page.locator("#topic-getting-around [data-topic-open]").focus();
        const seen: string[] = [];
        for (let i = 0; i < 60; i++) {
            await page.keyboard.press("Tab");
            const where = await page.evaluate(() => {
                const el = document.activeElement!;
                return {
                    inTopics: el.closest("#topics") !== null,
                    tag: el.tagName,
                    stamp: el.closest("[data-stamp]") !== null,
                    topic: el.hasAttribute("data-topic-open") ? (el.textContent ?? "") : null,
                };
            });
            if (!where.inTopics) break;
            expect(where.tag).not.toBe("SUMMARY");
            expect(where.stamp).toBe(false);
            if (where.topic !== null) seen.push(where.topic);
        }
        // Getting around has no link of its own, so the next Tab stop is the next topic's name.
        expect(seen[0]).toBe("Everyday places");
        expect(seen).toContain("Schools");
    });

    test("the page height at 1440 px is recorded, and is lower than before", async ({
        page,
    }, info) => {
        test.skip(width(page) !== 1440 || (await dark(page)), "measured once, light at 1440 px");
        await page.waitForLoadState("networkidle");
        const height = await page.evaluate(() => document.documentElement.scrollHeight);
        info.annotations.push({
            type: "page height at 1440 px (NB1 4XY)",
            description: `${height} px (before: ${HEIGHT_BEFORE_1440} px; approved render: 4,088 px)`,
        });
        console.log(
            `NB1 4XY page height at 1440 px: ${height} px (before ${HEIGHT_BEFORE_1440} px)`,
        );
        expect(height).toBeLessThan(HEIGHT_BEFORE_1440);
    });
});

test.describe("the sparse result (NB7 1RR, v3)", () => {
    test("a slot with no record is a 1.5 px dashed linen gap card that says Not known and why", async ({
        page,
    }) => {
        await page.goto(`/area#postcode=${encodeURIComponent("NB7 1RR")}`);
        await expect(page.getByRole("heading", { level: 1, name: "NB7 1RR" })).toBeVisible();
        const gap = page.locator('[data-glance-slot="rail-station"] [data-gap-slot]');
        await expect(gap).toContainText("Not known");
        await expect(gap).toContainText("Not the same as none nearby.");
        expect(await gap.evaluate((el) => getComputedStyle(el).borderTopStyle)).toBe("dashed");
        // 1.5 px in the CSS; Chromium draws a border in whole device pixels, so 1 px is computed at a device pixel ratio of 1.
        expect(
            parseFloat(await gap.evaluate((el) => getComputedStyle(el).borderTopWidth)),
        ).toBeGreaterThanOrEqual(1);
        // The plaque: 11 of 14, with three amber segments for the three not known.
        await expect(page.locator("[data-coverage-plaque]")).toContainText("11 of 14 topics");
        await expect(page.locator('[data-coverage-bar] [data-segment="not-known"]')).toHaveCount(3);
    });
});

// The area figures (DA-48) on the built page: the values are read from the generated answer (area-result.json), never typed here, and
// the page draws them only. Each bar's fill is the answer's percent of its track (a 0% place keeps a 4 px minimum mark), the count is
// the answer's, and every fill is at least 3:1 against the linen panel and against its own track, in both themes.
for (const postcode of ["NB1 4XY", "NB7 1RR"]) {
    const answer = areaResult.postcodes.find((entry) => entry.postcode === postcode)!;
    test.describe(`the area figures (${postcode}, DA-48)`, () => {
        test.beforeEach(async ({ page }) => {
            await page.goto(`/area#postcode=${encodeURIComponent(postcode)}`);
            await expect(page.getByRole("heading", { level: 1, name: postcode })).toBeVisible();
        });

        test("the plaque quotes the answer's places-held count", async ({ page }) => {
            const { count } = answer.heldPlaces;
            await expect(page.locator("[data-coverage-plaque] [data-places-held]")).toHaveText(
                count === 1 ? "1 nearby place held" : `${count} nearby places held`,
            );
        });

        test("each place's distance bar is the answer's percent of its track; a place with no bar has none", async ({
            page,
        }) => {
            const places = page.getByRole("complementary", { name: `Places near ${postcode}` });
            const percents = new Map(
                answer.heldPlaces.bars.map((bar) => [bar.recordId, bar.percent]),
            );
            const items = places.locator("li[data-place]");
            const ids = await items.evaluateAll((els) =>
                els.map((el) => (el as HTMLElement).dataset.place!),
            );
            expect(ids.length).toBeGreaterThan(0);
            for (const id of ids) {
                const bar = places.locator(`li[data-place="${id}"] [data-distance-bar]`);
                const percent = percents.get(id);
                if (percent === undefined) {
                    await expect(bar).toHaveCount(0);
                    continue;
                }
                await expect(bar).toHaveAttribute("aria-hidden", "true");
                const { track, fill } = await bar.evaluate((el) => ({
                    track: el.getBoundingClientRect().width,
                    fill: el.querySelector("[data-bar-fill]")!.getBoundingClientRect().width,
                }));
                if (percent === 0) expect(fill).toBeGreaterThanOrEqual(4);
                else expect(Math.abs(fill - (track * percent) / 100), id).toBeLessThanOrEqual(1);
            }
            await expect(places.locator("[data-distance-bar]")).toHaveCount(
                ids.filter((id) => percents.has(id)).length,
            );
        });

        test("every bar fill is at least 3:1 against the linen panel and its track", async ({
            page,
        }) => {
            const places = page.getByRole("complementary", { name: `Places near ${postcode}` });
            const linen = rgb(await places.evaluate((el) => getComputedStyle(el).backgroundColor));
            const colours = await places.locator("[data-distance-bar]").evaluateAll((bars) =>
                bars.map((bar) => ({
                    track: getComputedStyle(bar).backgroundColor,
                    fill: getComputedStyle(bar.querySelector("[data-bar-fill]")!).backgroundColor,
                })),
            );
            for (const { track, fill } of colours) {
                const alpha = /rgba\([^)]*,\s*([\d.]+)\)/.exec(track)?.[1];
                const trackOnLinen = over(rgb(track), alpha ? Number(alpha) : 1, linen);
                expect(ratio(rgb(fill), linen)).toBeGreaterThanOrEqual(3);
                expect(ratio(rgb(fill), trackOnLinen)).toBeGreaterThanOrEqual(3);
            }
        });

        test("the green-space bar is the answer's percent, and there is none without one", async ({
            page,
        }) => {
            const headline = page.locator("#topic-green-space [data-headline]");
            const bar = answer.greenSpaceBar;
            if (bar === null) {
                await expect(headline).toHaveCount(0);
                return;
            }
            await expect(headline).toContainText(`${bar.percent}%`);
            const { track, fill } = await headline
                .locator("[data-coverage-line]")
                .evaluate((el) => ({
                    track: el.getBoundingClientRect().width,
                    fill: el.querySelector("span")!.getBoundingClientRect().width,
                }));
            expect(Math.abs(fill - (track * bar.percent) / 100)).toBeLessThanOrEqual(1);
        });
    });
}
