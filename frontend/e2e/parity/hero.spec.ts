import { expect, test, type Page } from "@playwright/test";
import { radioBox } from "../support/radio";

// Board parity for the landing hero (Task 4; review IDs L-1 to L-6, LW-1, Review Focus 4): computed values measured in the browser
// against the boards' (docs/superpowers/specs/2026-12-01-board-parity-design.md). Run once per project: light and dark at 390 and 1440,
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
// The panel is the svg's wrapper (md:hidden or hidden md:block), then the art box, then the panel.
const panel = (page: Page) =>
    page.locator("svg[role=img]:visible").first().locator("xpath=../../..");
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

test("LW-1: the headline is the founder's wording", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "Know what’s around a home, then decide.",
    );
});

test("L-1: two columns at 1280 and up with a 560 px map and a 48 px gap; one column below, in the board's order", async ({
    page,
}) => {
    const w = width(page);
    const g = grid(page);
    if (w >= 1280) {
        const columns = (await g.evaluate((el) => getComputedStyle(el).gridTemplateColumns))
            .split(" ")
            .map(parseFloat);
        expect(columns).toHaveLength(2);
        expect(columns[1]).toBe(560);
        expect(await g.evaluate((el) => parseFloat(getComputedStyle(el).columnGap))).toBe(48);
    } else {
        const tops = [
            page.locator("h1"),
            subline(page),
            field(page),
            page.getByRole("link", { name: "Try a sample", exact: true }),
            page.getByRole("link", { name: "Check an energy certificate", exact: true }),
            page.locator("svg[role=img]:visible").first(),
        ];
        const ys: number[] = [];
        for (const item of tops) ys.push((await item.boundingBox())!.y);
        expect(ys, "headline, subline, search, links, energy block, map").toEqual(
            [...ys].sort((a, b) => a - b),
        );
        expect(new Set(ys).size).toBe(ys.length);
    }
});

test("L-2: the map panel is 560 by 520 with radius 24 (358 by 400 on a phone); the card is 220 wide with a glass blur", async ({
    page,
}) => {
    const w = width(page);
    // The entry animation (rise) moves the panel for a moment; measure once it has finished.
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
    const box = (await panel(page).boundingBox())!;
    if (w >= 1280) {
        expect([box.width, box.height]).toEqual([560, 520]);
    } else if (w < 768) {
        expect(box.width).toBe(w - 32);
        expect(box.height).toBeCloseTo(((w - 32) * 400) / 358, 0);
    }
    expect(await panel(page).evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe(
        "24px",
    );
    const card = page.locator(".hero-card");
    const cardBox = (await card.boundingBox())!;
    if (w >= 768) expect(cardBox.width).toBe(220);
    else expect(cardBox.width).toBe(box.width - 20);
    expect(await card.evaluate((el) => getComputedStyle(el).backdropFilter)).toContain("blur");
    expect(await card.evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe("16px");
});

test("L-3: the field is at least 56 px with radius 16; Search has the gradient and the glow", async ({
    page,
}) => {
    const f = (await field(page).boundingBox())!;
    expect(f.height).toBeGreaterThanOrEqual(56);
    expect(await field(page).evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe(
        "16px",
    );
    const s = (await search(page).boundingBox())!;
    expect(s.height).toBeGreaterThanOrEqual(56);
    const look = await search(page).evaluate((el) => {
        const cs = getComputedStyle(el);
        return { image: cs.backgroundImage, shadow: cs.boxShadow, radius: cs.borderTopLeftRadius };
    });
    expect(look.image).toContain("linear-gradient");
    expect(look.shadow).toContain("inset");
    expect(look.shadow).toMatch(/0px 8px (22|28)px/);
    expect(look.radius).toBe("16px");
});

test("L-5: the England line comes last in the text column, at 14 px", async ({ page }) => {
    const line = page.getByText(/^England only for now/);
    // The Landing board ends the column with the England line. LAND-22 and the RecentPostcodes board (newer) put the "Remember postcodes
    // on this device" panel straight under that line, so the line is the last of the hero's own parts and only that panel (or its reserved space, before hydration) may follow it.
    expect(
        await line.evaluate((el) => {
            const after = [...el.parentElement!.children].slice(
                [...el.parentElement!.children].indexOf(el) + 1,
            );
            return after.every(
                (node) =>
                    node.hasAttribute("data-recent-space") ||
                    (node.getAttribute("role") === "region" &&
                        node.getAttribute("aria-labelledby") === "recent-postcodes-title"),
            );
        }),
    ).toBe(true);
    expect(await line.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBe(14);
    const energy = (await page
        .getByRole("link", { name: "Check an energy certificate" })
        .boundingBox())!;
    expect((await line.boundingBox())!.y).toBeGreaterThan(energy.y + energy.height - 1);
});

// The space the server reserves for the Recent postcodes panel (before the browser has read its storage) matches the off-state panel,
// so the map below does not jump when the panel appears (LAND-22). Measured with scripts off, which shows the page as the server sent it.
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

test("L-6: the subline is 18 px in the secondary colour and at most 520 px wide (16 px on a phone)", async ({
    page,
}) => {
    const w = width(page);
    expect(await px(page, "h1 + p", "font-size")).toBe(w >= 768 ? 18 : 16);
    expect((await subline(page).boundingBox())!.width).toBeLessThanOrEqual(520);
    const [colour, secondary] = await Promise.all([
        style(page, "h1 + p", "color"),
        page.evaluate(() => {
            const probe = document.createElement("span");
            probe.style.color = "var(--color-text-secondary)";
            document.body.append(probe);
            const colour = getComputedStyle(probe).color;
            probe.remove();
            return colour;
        }),
    ]);
    expect(colour).toBe(secondary);
});

// Review item P2 (fix C): the card's offset from the panel's edge is the board's own. 22 px at md and up (desktop board), 10 px
// on the phone board at the standard text size (390 px).
test("L-2b: the summary card sits 22 px from the panel's left and bottom edges from 768 px, 10 px on the phone board", async ({
    page,
}) => {
    const w = width(page);
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
    const box = (await panel(page).boundingBox())!;
    const card = (await page.locator(".hero-card").boundingBox())!;
    const gap = w >= 768 ? 22 : 10;
    expect(card.x - box.x, "left offset").toBeCloseTo(gap, 0);
    expect(box.y + box.height - (card.y + card.height), "bottom gap").toBeCloseTo(gap, 0);
});

test("L-27: the hero card is glass in light and dark glass in dark", async ({ page }) => {
    const luminance = (css: string) => {
        const [r, g, b] = /rgba?\(([^)]+)\)/
            .exec(css)![1]!
            .split(/[ ,/]+/)
            .map(Number);
        return (0.2126 * r! + 0.7152 * g! + 0.0722 * b!) / 255;
    };
    const card = page.locator(".hero-card");
    const back = await card.evaluate((el) => getComputedStyle(el).backgroundColor);
    const text = await card
        .locator("li")
        .first()
        .evaluate((el) => getComputedStyle(el).color);
    if (await isDark(page)) {
        expect(luminance(back)).toBeLessThan(0.15);
        expect(luminance(text)).toBeGreaterThan(0.5);
    } else {
        expect(luminance(back)).toBeGreaterThan(0.85);
        expect(luminance(text)).toBeLessThan(0.45);
    }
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
        // Click target at the glyph's centre (the bottom half of the box): it must be this link (focused first: a pin under the card
        // rises above it only while focused).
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

// WCAG 2.4.11: a pin that has keyboard focus is not hidden by the summary card, at any text size. Each link is focused with the keyboard
// and the element at its glyph's centre must be that link.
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

test("P1-2: at the standard text size a focused pin is never covered by the summary card", async ({
    page,
}) => {
    await expectEveryFocusedPinVisible(page);
});

test("P1-2: at Larger text a focused pin is never covered by the summary card", async ({
    page,
}) => {
    await chooseLarger(page);
    await expectEveryFocusedPinVisible(page);
});

test("a pin opens the sample result", async ({ page }) => {
    await page.getByRole("link", { name: "Mill Road supermarket", exact: true }).click();
    await expect(page).toHaveURL(/\/area#sample$/);
});

test("Larger text: no sideways scroll, no clipped card, and the Search button keeps its word on one line", async ({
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
    const cardBox = (await page.locator(".hero-card").boundingBox())!;
    const panelBox = (await panel(page).boundingBox())!;
    expect(cardBox.y).toBeGreaterThanOrEqual(panelBox.y);
    expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(panelBox.x + panelBox.width + 0.5);
});
