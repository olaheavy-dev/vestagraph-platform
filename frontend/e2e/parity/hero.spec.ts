import { expect, test, type Page } from "@playwright/test";
import { radioBox } from "../support/radio";

// Parity for the landing hero (Task 4; review IDs L-1 to L-6, LW-1, Review Focus 4), rewritten on 12 Dec 2026 for the approved v2 design
// (docs/reviews/2026-12-11-landing-page-review.md; founder decision FE-111; issue #581): computed values measured in the browser.
// The older boards' values (docs/superpowers/specs/2026-12-01-board-parity-design.md) no longer apply to the hero. Run once per project: light and dark at 390 and 1440,
// plus the landing's drawn width, 1280. The boards are not read here.

const width = (page: Page) => page.viewportSize()!.width;
const isDark = (page: Page) =>
    page.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches);

// Chooses the Larger text size through the real control: the Menu on the landing at phone width, else the Display button.
async function chooseLarger(page: Page) {
    const useMenu = width(page) < 768;
    await page
        .getByRole(
            "button",
            useMenu ? { name: "Menu", exact: true } : { name: "Display: theme and text size" },
        )
        .click();
    await radioBox(page, "Larger").click();
    await expect(page.locator("html")).toHaveAttribute("data-text-size", "larger");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
}

const style = (page: Page, selector: string, property: string) =>
    page
        .locator(selector)
        .first()
        .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);
const px = async (page: Page, selector: string, property: string) =>
    parseFloat(await style(page, selector, property));

// The pieces of the hero, found by what they are.
const grid = (page: Page) => page.locator("h1").locator("xpath=../..");
const subline = (page: Page) => page.locator("h1 + p");
const field = (page: Page) => page.getByLabel("Postcode, town or city", { exact: true });
const search = (page: Page) => page.getByRole("button", { name: "Search", exact: true });

test.beforeEach(async ({ page }) => {
    await page.goto("/");
    // The Recent postcodes panel is drawn only once the page has hydrated (LAND-22), so its arrival is the signal that the page is
    // interactive and its layout is final: the checks below measure, press keys and click only after it.
    await expect(
        page.getByRole("region", { name: "Remember postcodes on this device" }),
    ).toBeVisible();
});

// Contrast (WCAG 2.2) between two computed colours, from the browser's own resolved values ("rgb(r, g, b)").
const rgb = (css: string): [number, number, number] => {
    const match = /rgba?\(([^)]+)\)/.exec(css);
    if (match === null) throw new Error(`Not an rgb colour: ${css}`);
    const [r = 0, g = 0, b = 0] = match[1]!.split(/[ ,/]+/).map(Number);
    return [r, g, b];
};
const luminance = ([r, g, b]: [number, number, number]) => {
    const lin = (v: number) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};
const contrast = (a: string, b: string) => {
    const [x, y] = [luminance(rgb(a)), luminance(rgb(b))];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

const sheet = (page: Page) => page.locator(".land-sheet");
const hero = (page: Page) => page.locator(".land-hero");

test("LW-1: the headline is the founder's wording, with one underline on then decide.", async ({
    page,
}) => {
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "Know what’s around a home, then decide.",
    );
    const marks = page.locator("h1 .land-underline");
    await expect(marks).toHaveCount(1);
    await expect(marks).toHaveText("then decide.");
    // The clay underline of the review: #E49A74 in light, #E8A07A in dark.
    const colour = await marks.evaluate((el) => getComputedStyle(el).textDecorationColor);
    expect(rgb(colour)).toEqual((await isDark(page)) ? [232, 160, 122] : [228, 154, 116]);
});

test("v2-1: the hero is the forest surface (#103229 light, #0C211C dark) and holds the energy bar", async ({
    page,
}) => {
    const back = await hero(page).evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(rgb(back)).toEqual((await isDark(page)) ? [12, 33, 28] : [16, 50, 41]);
    const bar = hero(page).locator(".land-energy");
    await expect(bar.getByRole("link", { name: "Check an energy certificate" })).toBeVisible();
    await expect(bar.getByText("In development", { exact: true })).toBeVisible();
    // The bar is the hero's bottom edge, under the sample sheet.
    const [barBox, sheetBox, heroBox] = [
        (await bar.boundingBox())!,
        (await sheet(page).boundingBox())!,
        (await hero(page).boundingBox())!,
    ];
    expect(barBox.y).toBeGreaterThan(sheetBox.y + sheetBox.height - 1);
    expect(Math.round(barBox.y + barBox.height)).toBe(Math.round(heroBox.y + heroBox.height));
});

test("v2-2: the hero's text meets the review's contrast: title 12.75 light, 15.28 dark; muted 9.06 light, 10.12 dark", async ({
    page,
}) => {
    const back = await hero(page).evaluate((el) => getComputedStyle(el).backgroundColor);
    const title = await style(page, "h1", "color");
    const muted = await style(page, "h1 + p", "color");
    const scope = await style(page, ".land-scope", "color");
    const dark = await isDark(page);
    expect(contrast(title, back)).toBeGreaterThanOrEqual(dark ? 15.28 : 12.75);
    expect(contrast(muted, back)).toBeGreaterThanOrEqual(dark ? 10.12 : 9.06);
    expect(contrast(scope, back)).toBeGreaterThanOrEqual(dark ? 10.12 : 9.06);
});

test("L-1: two columns at 1280 and up with a 520 px sheet and a 64 px gap; one column below, in order", async ({
    page,
}) => {
    const w = width(page);
    const g = grid(page);
    if (w >= 1280) {
        const columns = (await g.evaluate((el) => getComputedStyle(el).gridTemplateColumns))
            .split(" ")
            .map(parseFloat);
        expect(columns).toHaveLength(2);
        expect(columns[1]).toBe(520);
        expect(await g.evaluate((el) => parseFloat(getComputedStyle(el).columnGap))).toBe(64);
    } else {
        const tops = [
            page.locator(".land-scope"),
            page.locator("h1"),
            subline(page),
            field(page),
            page.getByRole("link", { name: "Try a sample", exact: true }),
            sheet(page),
            page.getByRole("link", { name: "Check an energy certificate", exact: true }),
        ];
        const ys: number[] = [];
        for (const item of tops) ys.push((await item.boundingBox())!.y);
        expect(ys, "scope, headline, subline, search, links, sheet, energy bar").toEqual(
            [...ys].sort((a, b) => a - b),
        );
        expect(new Set(ys).size).toBe(ys.length);
    }
});

test("L-2: the sheet has 24 px corners; the list sits outside the map and the map holds every pin", async ({
    page,
}) => {
    const w = width(page);
    // The entry animation (rise) moves the sheet for a moment; measure once it has finished.
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
    const box = (await sheet(page).boundingBox())!;
    if (w >= 1280) expect(box.width).toBe(520);
    else if (w < 768) expect(box.width).toBe(w - 40); // 20 px rail sides (FE-120; 16 before 14 Dec 2026)
    expect(await sheet(page).evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe(
        "24px",
    );
    const map = (await page.locator("[data-map]").boundingBox())!;
    const list = (await page.locator(".hero-list").boundingBox())!;
    // Beside the map (tablet) or below it (phone, desktop), never over it.
    const below = list.y >= map.y + map.height - 1;
    const beside = list.x >= map.x + map.width - 1;
    expect(below || beside, "the list is outside the map").toBe(true);
    if (w >= 768 && w < 1280) expect(beside, "beside the map on a tablet").toBe(true);
    else expect(below, "below the map on a phone and on desktop").toBe(true);
    // Every pin link lies inside the sheet.
    for (const link of await pinLinks(page).all()) {
        const b = (await link.boundingBox())!;
        expect(b.x).toBeGreaterThanOrEqual(box.x - 0.5);
        expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width + 0.5);
    }
    // The four rows are all there to read, without hover.
    await expect(page.locator(".hero-list li")).toHaveCount(4);
    for (const row of await page.locator(".hero-list li").all()) await expect(row).toBeVisible();
});

test("L-3: the search is one bar; the field and the mint Search button are at least 44 px tall", async ({
    page,
}) => {
    const bar = page.locator(".land-search-bar");
    expect(await bar.evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe("16px");
    const f = (await field(page).boundingBox())!;
    const s = (await search(page).boundingBox())!;
    expect(f.height).toBeGreaterThanOrEqual(44);
    expect(s.height).toBeGreaterThanOrEqual(44);
    expect(s.width).toBeGreaterThanOrEqual(44);
    // Side by side inside one bar.
    const barBox = (await bar.boundingBox())!;
    expect(f.x).toBeGreaterThanOrEqual(barBox.x);
    expect(s.x + s.width).toBeLessThanOrEqual(barBox.x + barBox.width);
    expect(Math.abs(f.y - s.y)).toBeLessThan(2);
    // The button's colours: the review gives 10.80 (light) and 10.12 (dark).
    const colours = await search(page).evaluate((el) => {
        const cs = getComputedStyle(el);
        return { back: cs.backgroundColor, text: cs.color };
    });
    expect(contrast(colours.text, colours.back)).toBeGreaterThanOrEqual(
        (await isDark(page)) ? 10.12 : 10.8,
    );
});

test("L-5: the scope line is one clean sentence above the headline, at 14 px", async ({ page }) => {
    const line = page.locator(".land-scope");
    await expect(line).toContainText("England only for now. Free, with no account.");
    // From 768 px the sentence continues with the nations that are not covered, as before (LAND-02).
    const nations = line.getByText("Wales, Scotland and Northern Ireland aren’t covered yet.");
    if (width(page) >= 768) await expect(nations).toBeVisible();
    else await expect(nations).toBeHidden();
    expect(await line.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBe(14);
    // No hairline rule above the headline: nothing between the line and the h1 has a border.
    const borders = await page.evaluate(() => {
        const first = document.querySelector(".land-scope")!;
        const h1 = document.querySelector("h1")!;
        const out: string[] = [];
        for (let el = first as Element | null; el && el !== h1; el = el.nextElementSibling) {
            out.push(getComputedStyle(el).borderTopWidth, getComputedStyle(el).borderBottomWidth);
        }
        return out;
    });
    expect(borders.every((w) => w === "0px")).toBe(true);
});

// The space the server reserves for the Recent postcodes panel (before the browser has read its storage) matches the off-state panel,
// so the sheet below does not jump when the panel appears (LAND-22). Measured with scripts off, which shows the page as the server sent it.
test("LAND-22: the space reserved for Recent postcodes matches the off-state panel to 1 px", async ({
    page,
    browser,
}) => {
    const size = page.viewportSize()!;
    const bare = await browser.newContext({ javaScriptEnabled: false, viewport: size });
    const server = await bare.newPage();
    await server.goto(new URL("/", page.url()).href);
    const reserved = (await server.locator("[data-recent-space]").boundingBox())!.height;
    await bare.close();
    const region = page.getByRole("region", { name: "Remember postcodes on this device" });
    const drawn = (await region.boundingBox())!.height;
    expect(Math.abs(reserved - drawn), `reserved ${reserved}, drawn ${drawn}`).toBeLessThanOrEqual(
        1,
    );
});

test("L-6: the subline is 18 px (20 px from 768) and at most 34 rem wide", async ({ page }) => {
    const w = width(page);
    expect(await px(page, "h1 + p", "font-size")).toBe(w >= 768 ? 20 : 18);
    expect((await subline(page).boundingBox())!.width).toBeLessThanOrEqual(544);
});

test("L-27: the sheet is warm paper in light and #141C24 with a #2A3A47 border in dark (review), with readable text", async ({
    page,
}) => {
    const back = await sheet(page).evaluate((el) => getComputedStyle(el).backgroundColor);
    const text = await page
        .locator(".hero-list li")
        .first()
        .evaluate((el) => getComputedStyle(el.firstElementChild!).color);
    const dark = await isDark(page);
    expect(rgb(back)).toEqual(dark ? [20, 28, 36] : [250, 248, 242]);
    const border = await sheet(page).evaluate((el) => getComputedStyle(el).borderTopColor);
    if (dark) expect(rgb(border)).toEqual([42, 58, 71]);
    else expect(border).toBe("rgba(0, 0, 0, 0)");
    expect(contrast(text, back)).toBeGreaterThanOrEqual(7);
});

test("Review Focus 4: a focused pin shows its tooltip; Escape hides it; hovering the tooltip keeps it", async ({
    page,
}) => {
    const pin = page.getByRole("link", { name: "Mill Road supermarket", exact: true });
    // On a phone the Recent postcodes panel (LAND-22) pushes the map below the first screen. Scrolling it into view first keeps this check
    // about the tooltip; focusing a pin that is off screen scrolls the page in the same step.
    await pin.scrollIntoViewIfNeeded();
    await page.keyboard.press("Tab"); // keyboard modality, so focus opens the tooltip
    await pin.focus();
    const tip = page.getByRole("tooltip");
    await expect(tip).toBeVisible();
    await expect(tip).toContainText("Mill Road supermarket");
    await expect(tip).toContainText("Supermarket · ");
    await expect(tip).toContainText("from the postcode centre");
    await page.keyboard.press("Escape");
    await expect(tip).toBeHidden();
    // Hover: the tooltip opens, and moving onto it keeps it open past the close delay.
    await page.mouse.move(0, 0);
    await pin.hover();
    await expect(tip).toBeVisible();
    const tipBox = (await tip.boundingBox())!;
    await page.mouse.move(tipBox.x + tipBox.width / 2, tipBox.y + tipBox.height / 2, { steps: 5 });
    await page.waitForTimeout(700);
    await expect(tip).toBeVisible();
    await page.mouse.move(2, 2);
    await expect(tip).toBeHidden();
});

// The pin links that can be focused: those of the layer in use, as the browser shows it.
const pinLinks = (page: Page) => page.locator("[data-pins] a:visible");

test("P1-1: every pin link is at least 44 by 44 px, and the glyph, not a neighbour's box, takes a click at its centre", async ({
    page,
}) => {
    const links = await pinLinks(page).all();
    expect(links.length).toBeGreaterThan(3);
    for (const link of links) {
        const box = (await link.boundingBox())!;
        const name = await link.getAttribute("aria-label");
        expect(box.width, name!).toBeGreaterThanOrEqual(44);
        expect(box.height, name!).toBeGreaterThanOrEqual(44);
        // Click target at the glyph's centre (the bottom half of the box): it must be this link.
        await link.focus();
        const hit = await link.evaluate((el) => {
            const glyph = el.querySelector("svg")!.getBoundingClientRect();
            const top = document.elementFromPoint(
                glyph.left + glyph.width / 2,
                glyph.top + glyph.height / 2,
            );
            return { sameLink: top?.closest("a") === el };
        });
        expect(hit.sameLink, `${name}: the glyph's centre is its own link`).toBe(true);
    }
});

// WCAG 2.4.11: a pin that has keyboard focus is not hidden by anything, at any text size. Each link is focused with the keyboard and
// the element at its glyph's centre must be that link. The distance list no longer lies over the map, so nothing should cover a pin.
async function expectEveryFocusedPinVisible(page: Page) {
    await page.keyboard.press("Tab"); // keyboard modality, so :focus-visible applies
    const links = await pinLinks(page).all();
    expect(links.length).toBeGreaterThan(3);
    for (const link of links) {
        const name = await link.getAttribute("aria-label");
        await link.focus();
        await expect(link).toBeFocused();
        const onTop = await link.evaluate((el) => {
            const glyph = el.querySelector("svg")!.getBoundingClientRect();
            const top = document.elementFromPoint(
                glyph.left + glyph.width / 2,
                glyph.top + glyph.height / 2,
            );
            return top !== null && el.contains(top);
        });
        expect(onTop, `${name}: focused, its glyph's centre is not covered`).toBe(true);
    }
}

test("P1-2: at the standard text size a focused pin is never covered", async ({ page }) => {
    await expectEveryFocusedPinVisible(page);
});

test("P1-2: at Larger text a focused pin is never covered", async ({ page }) => {
    await chooseLarger(page);
    await expectEveryFocusedPinVisible(page);
});

test("a pin opens the sample result", async ({ page }) => {
    await page.getByRole("link", { name: "Mill Road supermarket", exact: true }).click();
    await expect(page).toHaveURL(/\/area#sample$/);
});

test("Larger text: no sideways scroll, the Search button keeps its word on one line and the list stays in the sheet", async ({
    page,
}) => {
    await chooseLarger(page);
    expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    const button = (await search(page).boundingBox())!;
    const inner = (await search(page).evaluate((el) =>
        parseFloat(getComputedStyle(el).lineHeight),
    ))!;
    expect(button.height).toBeLessThan(inner * 3);
    // The placeholder is not clipped: the field wraps its Search button below it rather than cut the hint (#581 visual review).
    const fit = await field(page).evaluate((el: HTMLInputElement) => {
        const cs = getComputedStyle(el);
        const context = document.createElement("canvas").getContext("2d")!;
        context.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        return {
            text: context.measureText(el.placeholder).width,
            room: el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
        };
    });
    expect(fit.text, "the placeholder fits its field").toBeLessThanOrEqual(fit.room + 1);
    const listBox = (await page.locator(".hero-list").boundingBox())!;
    const sheetBox = (await sheet(page).boundingBox())!;
    expect(listBox.y).toBeGreaterThanOrEqual(sheetBox.y);
    expect(listBox.x + listBox.width).toBeLessThanOrEqual(sheetBox.x + sheetBox.width + 0.5);
});
