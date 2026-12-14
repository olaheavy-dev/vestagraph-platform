import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { radioBox } from "../support/radio";

// Board parity for the shared foundation (Task 3, review IDs S-1 to S-7, H-1 to H-4, H-6, F-1 to F-3): computed values
// measured in the browser against the boards' (docs/superpowers/specs/2026-12-01-board-parity-design.md). Run once per
// project: light and dark at 390 and 1440 px, plus the landing's drawn width, 1280 px. The boards are not read here.

const width = (page: Page) => page.viewportSize()!.width;
// FE-120 (founder, 14 Dec 2026: "1200 px rail everywhere, today's size (Recommended)"): the landing's content, the logo and
// the footer links sit on the 1200 px rail on every page (20 px sides on a phone, 32 from md, 40 from lg).
const railX = (w: number) => Math.max(0, (w - 1200) / 2) + (w >= 1024 ? 40 : w >= 768 ? 32 : 20);

// Chooses the Larger text size through the real control, the Display button (on every page at every width since FE-123).
async function chooseLarger(page: Page) {
    await page.getByRole("button", { name: "Display: theme and text size" }).click();
    await radioBox(page, "Larger").click();
    await expect(page.locator("html")).toHaveAttribute("data-text-size", "larger");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
}
const isDark = (page: Page) =>
    page.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches);
const style = (page: Page, selector: string, property: string) =>
    page
        .locator(selector)
        .first()
        .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);
const px = async (page: Page, selector: string, property: string) =>
    parseFloat(await style(page, selector, property));

function rgb(colour: string): [number, number, number] {
    const m = /rgba?\(([^)]+)\)/.exec(colour);
    if (m === null) throw new Error(`not a colour: ${colour}`);
    const [r, g, b] = m[1]!.split(/[ ,/]+/).map(Number);
    return [r!, g!, b!];
}

function ratio(a: [number, number, number], b: [number, number, number]): number {
    const lum = ([r, g, b]: [number, number, number]) => {
        const f = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi! + 0.05) / (lo! + 0.05);
}

function over(top: [number, number, number], alpha: number, base: [number, number, number]) {
    return top.map((c, i) => c * alpha + base[i]! * (1 - alpha)) as [number, number, number];
}

test("S-1: the page wrapper under the header and first band has the radiance in light and none in dark", async ({
    page,
}) => {
    await page.goto("/");
    const image = await style(page, "[data-shell]", "background-image");
    if (await isDark(page)) expect(image).toBe("none");
    else expect(image.match(/radial-gradient/g)).toHaveLength(2);
});

test("S-1: a card has the sheen, the lit edge and the shadow; the main button has gradient and glow; a field is inset", async ({
    page,
}) => {
    await page.goto("/");
    // Utilities are applied to throw-away elements, so this holds before any page uses them.
    const probe = await page.evaluate(() => {
        const make = (cls: string) => {
            const el = document.createElement("div");
            el.className = cls;
            document.body.append(el);
            const cs = getComputedStyle(el);
            const out = { image: cs.backgroundImage, shadow: cs.boxShadow };
            el.remove();
            return out;
        };
        return { card: make("surface-card"), button: make("btn-primary"), field: make("field") };
    });
    expect(probe.card.image).toContain("linear-gradient");
    expect(probe.card.shadow).not.toBe("none");
    expect(probe.button.image).toContain("linear-gradient");
    expect(probe.button.shadow).toContain("inset");
    expect(probe.button.shadow).toMatch(/0px 8px (22|28)px/);
    expect(probe.field.shadow).not.toBe("none");
});

// 14 Dec 2026 (FE-120): the landing's content moved to the shared 1200 px rail (it was 1152 px, 16 px sides on a phone).
test("S-2: the landing's content box is on the 1200 px rail: 1120 px and centred from 1200, with 20 px sides on a phone", async ({
    page,
}) => {
    await page.goto("/");
    const w = width(page);
    const box = await page
        .locator("main [data-container=landing]")
        .first()
        .evaluate((el) => {
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            return {
                left: r.left + parseFloat(cs.paddingLeft),
                right: r.right - parseFloat(cs.paddingRight),
            };
        });
    expect(box.left).toBe(railX(w));
    expect(box.right).toBe(w - railX(w));
    if (w >= 1200) expect(box.right - box.left).toBe(1120);
});

// How it works left InnerPage in #593, the Privacy notice in #605, #606 removed the Accessibility statement and #608 redesigned the 404
// page, so these run on Check an area before a result (/area, the form view), which left InnerPage for the 1200 px rail on 14 Dec 2026
// (FE-122; founder: "Move it to the rail (Recommended)"): its h1 moved from x = 408 (the 720 px column) to the rail's x, the logo's.
// 14 Dec 2026 (#608): no InnerPage page has a direct-child h2 section (divider) or a lead any more, so those parts of S-2 and S-3 were
// removed, not skipped. The state cards' h2 and body text still take `.inner-page h2` and `p` styles: S-4's body colour and the h2 size
// are pinned on a state card in inner-pages.spec.ts ("the state cards inside the frame"), until #620 decides on those styles.
test("S-2: Check an area's h1 is 44 px on the 1200 px rail, at x = 160 at 1440 (28 px at 20 on a phone; FE-122)", async ({
    page,
}) => {
    await page.goto("/area");
    const w = width(page);
    const h1 = page.getByRole("heading", { level: 1, name: "Check an area" });
    expect(await h1.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBe(
        w >= 768 ? 44 : 28,
    );
    expect((await h1.boundingBox())!.x).toBe(railX(w));
    expect((await h1.boundingBox())!.x).toBe(
        (await page.locator("header .brand-link").boundingBox())!.x,
    );
});

test("S-3: the landing headline is 72 px from 1024 (40 px on a phone), tracking -0.04em", async ({
    page,
}) => {
    await page.goto("/");
    const w = width(page);
    expect(await px(page, "h1", "font-size")).toBe(w >= 1024 ? 72 : 40);
    expect(await px(page, "h1", "letter-spacing")).toBeCloseTo((w >= 1024 ? 72 : 40) * -0.04, 1);
});

test("S-5: headings use the heading colour and weight (dark: #F5F6F7 at 570)", async ({ page }) => {
    await page.goto("/area");
    const dark = await isDark(page);
    const h1 = page.getByRole("heading", { level: 1, name: "Check an area" });
    expect(await h1.evaluate((el) => getComputedStyle(el).color)).toBe(
        dark ? "rgb(245, 246, 247)" : "rgb(24, 41, 35)",
    );
    expect(await h1.evaluate((el) => getComputedStyle(el).fontWeight)).toBe(dark ? "570" : "600");
});

test("H-1 and H-2: the mark is 34, 30 or 26 px, the wordmark 26 or 23 px in the accent colour", async ({
    page,
}) => {
    await page.goto("/");
    const w = width(page);
    const mark = (await page.locator("header .brand-mark").boundingBox())!;
    expect(mark.height).toBe(w >= 768 ? 34 : 30);
    expect(await px(page, "header .wordmark", "font-size")).toBe(w >= 768 ? 26 : 23);
    const accent = (await isDark(page)) ? "rgb(159, 211, 186)" : "rgb(21, 63, 53)";
    expect(await style(page, "header .wordmark", "color")).toBe(accent);
    expect(await style(page, "header .wordmark", "font-weight")).toBe("700");
    // 14 Dec 2026 (#609): every page has the landing's header (the landing v2 renders), so an inner page's brand is the
    // landing's size too (it was 26 px and 23 px).
    await page.goto("/how-it-works");
    expect((await page.locator("header .brand-mark").boundingBox())!.height).toBe(
        w >= 768 ? 34 : 30,
    );
    expect(await px(page, "header .wordmark", "font-size")).toBe(w >= 768 ? 26 : 23);
});

// #609 review (P2-1): the shared header's larger brand sizes are scoped to the site header, so the chat page's own top bar keeps
// its 26 px mark and 23 px wordmark.
test("H-1 and H-2: the chat page's own top bar keeps its 26 px mark and 23 px wordmark", async ({
    page,
}) => {
    await page.goto("/chat");
    const banner = page.getByRole("banner");
    expect((await banner.locator(".brand-mark").first().boundingBox())!.height).toBe(26);
    expect(
        await banner
            .locator(".wordmark")
            .first()
            .evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
    ).toBe(23);
});

test("H-1: the mark is hidden from screen readers and the link is named Vestagraph home", async ({
    page,
}) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Vestagraph home" })).toBeVisible();
    await expect(page.locator("header .brand-mark")).toHaveAttribute("aria-hidden", "true");
});

// 14 Dec 2026 (#609): the Main nav is on every page from md (the landing v2 renders), not only on the landing. FE-123 (14 Dec
// 2026): "Check an area" comes first, and the current page's link is bold with aria-current="page" (none on the landing).
const MAIN_NAV = ["Check an area", "How it works", "About the data"];
const MAIN_HREFS = ["/area", "/how-it-works", "/about-the-data"];
for (const [path, current] of [
    ["/", null],
    ["/area", "Check an area"],
    ["/how-it-works", "How it works"],
    ["/about-the-data", "About the data"],
    ["/privacy", null],
] as const) {
    test(`H-3, FE-123: on ${path} the Main nav reads Check an area, How it works and About the data, each at least 44 px tall, ${current ?? "none"} current (from md)`, async ({
        page,
    }) => {
        await page.goto(path);
        const nav = page.getByRole("banner").getByRole("navigation", { name: "Main" });
        if (width(page) < 768) {
            await expect(nav).toBeHidden();
            return;
        }
        const links = nav.getByRole("link");
        await expect(links).toHaveText(MAIN_NAV);
        for (const [i, href] of MAIN_HREFS.entries()) {
            await expect(links.nth(i)).toHaveAttribute("href", href);
        }
        for (const link of await links.all()) {
            expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
            expect(await link.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe(
                "none",
            );
            const isCurrent = (await link.textContent()) === current;
            if (isCurrent) await expect(link).toHaveAttribute("aria-current", "page");
            else await expect(link).not.toHaveAttribute("aria-current");
            const weight = Number(await link.evaluate((el) => getComputedStyle(el).fontWeight));
            if (isCurrent) expect(weight).toBeGreaterThanOrEqual(700);
            else expect(weight).toBeLessThan(600);
        }
    });
}

test("#609, FE-120: on every page the logo and the first footer link sit on the 1200 px rail; the bar is 76 px from md", async ({
    page,
}) => {
    const w = width(page);
    for (const path of ["/", "/how-it-works", "/about-the-data", "/privacy", "/no-such-page"]) {
        await page.goto(path);
        const at = await page.evaluate(() => ({
            brand: document.querySelector("header .brand-link")!.getBoundingClientRect().x,
            footerLink: document.querySelector("footer nav a")!.getBoundingClientRect().x,
            bar: document.querySelector("header > .shell-bar")!.getBoundingClientRect().height,
        }));
        expect(at.brand, path).toBe(railX(w));
        expect(at.footerLink, path).toBe(railX(w));
        if (w >= 768) expect(at.bar, path).toBe(76);
    }
});

// FE-120: each page's h1 starts on the same rail as the logo, so the logo lines up with the heading.
for (const [path, ready] of [
    ["/how-it-works", undefined],
    ["/about-the-data", undefined],
    ["/privacy", undefined],
    ["/energy-certificate", undefined],
    ["/use-in-chatgpt-or-claude", undefined],
    ["/area#sample", "NB1 4XY"],
    // The form view is on the rail since FE-122 (14 Dec 2026).
    ["/area", "Check an area"],
    // The 404 is on the rail since #608 (merged 14 Dec 2026).
    ["/no-such-page", undefined],
] as const) {
    test(`FE-120: on ${path} the h1 lines up with the header logo`, async ({ page }) => {
        await page.goto(path);
        const h1 = page.getByRole("heading", { level: 1, ...(ready ? { name: ready } : {}) });
        await expect(h1).toBeVisible();
        await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
        const brand = (await page.locator("header .brand-link").boundingBox())!;
        const heading = (await h1.boundingBox())!;
        expect(heading.x).toBe(brand.x);
        expect(brand.x).toBe(railX(width(page)));
    });
}

// FE-123 (founder, 14 Dec 2026: "Yes, on every page"): on a phone every page has the round Menu beside the Display button; the
// sheet lists the Main nav's links (the current page's marked) and keeps the Display choices.
for (const [path, current] of [
    ["/", null],
    ["/area", "Check an area"],
    ["/area#sample", "Check an area"],
    ["/how-it-works", "How it works"],
    ["/about-the-data", "About the data"],
    ["/use-in-chatgpt-or-claude", null],
] as const) {
    test(`H-4, FE-123: on a phone ${path} has the round 44 px Menu beside Display, and its sheet lists the Main nav`, async ({
        page,
    }) => {
        test.skip(width(page) >= 768, "phone only");
        await page.goto(path);
        const header = page.getByRole("banner");
        const menu = header.getByRole("button", { name: "Menu", exact: true });
        const display = header.getByRole("button", { name: "Display: theme and text size" });
        await expect(display).toBeVisible();
        const box = (await menu.boundingBox())!;
        expect([box.width, box.height]).toEqual([44, 44]);
        expect(
            await menu.evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius)),
        ).toBeGreaterThanOrEqual(22);
        // Beside it: on the same row, Display first, the Menu at the end of the bar.
        const displayBox = (await display.boundingBox())!;
        expect(displayBox.x + displayBox.width).toBeLessThanOrEqual(box.x);
        expect(
            Math.abs(displayBox.y + displayBox.height / 2 - (box.y + box.height / 2)),
        ).toBeLessThanOrEqual(1);
        await menu.focus();
        await page.keyboard.press("Enter");
        const dialog = page.getByRole("dialog", { name: "Menu" });
        const links = dialog.getByRole("navigation", { name: "Main" }).getByRole("link");
        await expect(links).toHaveText(MAIN_NAV);
        for (const link of await links.all()) {
            expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
            if ((await link.textContent()) === current) {
                await expect(link).toHaveAttribute("aria-current", "page");
            } else {
                await expect(link).not.toHaveAttribute("aria-current");
            }
        }
        await expect(dialog.getByRole("radiogroup", { name: "Theme" })).toBeVisible();
        const { violations } = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
            .analyze();
        expect(violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        await expect(menu).toBeFocused();
    });
}

// FE-123 review P3-4: from a result (`/area#postcode=…`), "Check an area" in the Menu loads the page afresh, as the result's own
// "← Check another postcode" does: the form opens and focus starts at the top of the new page (the first Tab reaches the skip link).
test("FE-123: Check an area in the Menu, chosen on a result, opens the form with focus at the top of the page", async ({
    page,
}) => {
    test.skip(width(page) >= 768, "phone only");
    await page.goto("/area#postcode=NB1%204XY");
    await expect(page.getByRole("heading", { level: 1, name: "NB1 4XY" })).toBeVisible();
    await page.getByRole("banner").getByRole("button", { name: "Menu", exact: true }).click();
    await page
        .getByRole("dialog", { name: "Menu" })
        .getByRole("link", { name: "Check an area" })
        .click();
    await expect(page).toHaveURL(/\/area$/);
    await expect(page.getByRole("heading", { level: 1, name: "Check an area" })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
    await page.keyboard.press("Tab");
    await expect(page.locator(":focus")).toHaveAttribute("href", "#main");
});

// FE-123 review P1-1 and visual review P2-1: from md the bar with the three-link Main nav stays one row on every page, whichever
// link is current (bold), at 768, 900, 1023 and 1024 px in each text size, except 768 px at Larger (logged; the last resort,
// FE-120, which main's two-link bar also hits there).
for (const path of ["/", "/privacy", "/how-it-works", "/about-the-data", "/area", "/area#sample"]) {
    test(`FE-123: from md the header bar on ${path} is one row at 768, 900, 1023 and 1024 px`, async ({
        page,
    }) => {
        test.skip(width(page) !== 390, "sets its own widths; run once per theme");
        const bar = page.locator("header > .shell-bar");
        for (const size of ["Standard", "Large", "Larger"] as const) {
            // A fresh document each time: the text size is kept only until the page is reloaded, and a second visit to a
            // URL with a fragment would not reload it.
            await page.goto("about:blank");
            await page.setViewportSize({ width: 1023, height: 900 });
            await page.goto(path);
            if (size !== "Standard") {
                await page.getByRole("button", { name: "Display: theme and text size" }).click();
                await radioBox(page, size).click();
                await expect(page.locator("html")).toHaveAttribute(
                    "data-text-size",
                    size.toLowerCase(),
                );
                await page.keyboard.press("Escape");
                await expect(page.getByRole("dialog")).toBeHidden();
            }
            await page.evaluate(() => document.fonts.ready);
            for (const w of [768, 900, 1023, 1024]) {
                await page.setViewportSize({ width: w, height: 900 });
                const height = (await bar.boundingBox())!.height;
                const spare = await page.evaluate(() => {
                    const el = document.querySelector("header > .shell-bar")!;
                    const style = getComputedStyle(el);
                    const inner =
                        el.clientWidth -
                        parseFloat(style.paddingLeft) -
                        parseFloat(style.paddingRight);
                    const brand = document
                        .querySelector("header .brand-link")!
                        .getBoundingClientRect();
                    const actions = document
                        .querySelector("header .header-actions")!
                        .getBoundingClientRect();
                    return Math.round(inner - brand.width - actions.width);
                });
                console.log(
                    `FE-123 header bar: ${path}, ${w} px, ${size}: ${height} px (spare ${spare} px)`,
                );
                // One row is the bar's own minimum height, 4.75rem: 76, 90.25 and 104.5 px.
                const oneRow = { Standard: 76, Large: 90.25, Larger: 104.5 }[size];
                if (!(size === "Larger" && w === 768)) {
                    expect.soft(height, `${path}, ${w} px, ${size}`).toBe(oneRow);
                }
            }
        }
    });
}

// The current page's bold never changes a link's width (visual review P2-1): each label reserves its bold width.
test("FE-123: a Main nav link is as wide on its own page (bold) as on another page", async ({
    page,
}) => {
    test.skip(width(page) !== 390, "sets its own width; run once per theme");
    await page.setViewportSize({ width: 1023, height: 900 });
    const widths = async (path: string) => {
        await page.goto(path);
        await page.evaluate(() => document.fonts.ready);
        return page
            .getByRole("banner")
            .getByRole("navigation", { name: "Main" })
            .getByRole("link")
            .evaluateAll((links) => links.map((a) => a.getBoundingClientRect().width));
    };
    const onPrivacy = await widths("/privacy");
    for (const path of ["/area", "/how-it-works", "/about-the-data"]) {
        expect(await widths(path), path).toEqual(onPrivacy);
    }
});

// The before/after inventory of the header (FE-123): at each width, on the landing and four inner pages, what the header shows.
// Nothing from before is dropped: the brand link, the Display button and (from md) the Main nav stay; the Menu is added below md.
test("FE-123 inventory: the header at 320, 390, 768 and 1440 px on the landing and four inner pages", async ({
    page,
}) => {
    test.skip(width(page) !== 390, "sets its own widths; run once per theme");
    for (const path of ["/", "/area", "/how-it-works", "/about-the-data", "/privacy"]) {
        await page.goto(path);
        const header = page.getByRole("banner");
        for (const w of [320, 390, 768, 1440]) {
            await page.setViewportSize({ width: w, height: 900 });
            const at = `${path} at ${w} px`;
            await expect(header.getByRole("link", { name: "Vestagraph home" }), at).toBeVisible();
            await expect(
                header.getByRole("button", { name: "Display: theme and text size" }),
                at,
            ).toBeVisible();
            const nav = header.getByRole("navigation", { name: "Main" });
            const menu = header.getByRole("button", { name: "Menu", exact: true });
            if (w >= 768) {
                await expect(nav.getByRole("link"), at).toHaveText(MAIN_NAV);
                await expect(menu, at).toBeHidden();
            } else {
                await expect(nav, at).toBeHidden();
                await expect(menu, at).toBeVisible();
            }
        }
        await page.setViewportSize({ width: 390, height: 900 });
    }
});

test("H-4: the Menu and its sheet do not scroll sideways at 320 px, at the Larger text size", async ({
    page,
}) => {
    test.skip(width(page) >= 768, "phone only");
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto("/");
    await chooseLarger(page);
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
    const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    const sheet = (await page.getByRole("dialog", { name: "Menu" }).boundingBox())!;
    expect(sheet.x).toBeGreaterThanOrEqual(0);
    expect(sheet.x + sheet.width).toBeLessThanOrEqual(320);
});

for (const viewport of [320, 768]) {
    for (const path of ["/", "/how-it-works"]) {
        test(`H-1 and H-3: at Larger text and ${viewport} px on ${path}, the wordmark and each nav link stay on one line`, async ({
            page,
        }) => {
            await page.setViewportSize({ width: viewport, height: 900 });
            await page.goto(path);
            await chooseLarger(page);
            const wordmark = page.locator("header .wordmark");
            const lineHeight = await wordmark.evaluate((el) =>
                parseFloat(getComputedStyle(el).lineHeight),
            );
            expect((await wordmark.boundingBox())!.height).toBeLessThanOrEqual(lineHeight + 1);
            for (const link of await page.locator("header a:visible").all()) {
                const [height, lh] = await link.evaluate((el) => [
                    el.getBoundingClientRect().height,
                    parseFloat(getComputedStyle(el).lineHeight) || 0,
                ]);
                // A link may be taller than a line because of its 44 px minimum; its text must still fit one line. A range over
                // one text node gives one rectangle per line that text runs over, so a wrapped label gives more than one. Each text
                // node is measured alone: the brand link also holds the mark, which sits at a different height from the text.
                const linesPerText = await link.evaluate((el) => {
                    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
                    const counts: number[] = [];
                    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
                        if ((node.textContent ?? "").trim() === "") continue;
                        const range = document.createRange();
                        range.selectNodeContents(node);
                        counts.push(range.getClientRects().length);
                    }
                    return counts;
                });
                expect(linesPerText.length).toBeGreaterThan(0);
                for (const lines of linesPerText) expect(lines).toBe(1);
                expect(lh).toBeGreaterThan(0);
                expect(height).toBeGreaterThan(0);
            }
            const overflow = await page.evaluate(
                () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
            );
            expect(overflow).toBeLessThanOrEqual(0);
        });
    }
}

// Measures the header's row: the brand, then each phone control on the brand's row, right of it, inside the window, 44 px or more.
async function expectOneRow(page: Page, at: string) {
    const viewport = width(page);
    const brand = (await page.locator("header .brand-link").boundingBox())!;
    for (const name of [{ name: "Display: theme and text size" }, { name: "Menu", exact: true }]) {
        const control = page.getByRole("banner").getByRole("button", name);
        await expect(control, at).toBeVisible();
        const box = (await control.boundingBox())!;
        const seen = `${at}: ${name.name} at x ${box.x}, y ${box.y}, ${box.width} x ${box.height}; brand ends at x ${brand.x + brand.width}, y ${brand.y + brand.height}`;
        expect(box.height, seen).toBeGreaterThanOrEqual(44);
        expect(box.width, seen).toBeGreaterThanOrEqual(44);
        expect(box.y, seen).toBeLessThan(brand.y + brand.height);
        expect(box.x, seen).toBeGreaterThanOrEqual(brand.x + brand.width);
        expect(box.x + box.width, seen).toBeLessThanOrEqual(viewport);
    }
    const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, at).toBeLessThanOrEqual(0);
}

// #609 visual review (14 Dec 2026): at 320 px and the Larger text size the header stays one row, the Display button showing
// its icon only and keeping its name. FE-123: the Menu sits beside it on every page, on the same row, each at least 44 px.
for (const path of ["/", "/area", "/how-it-works", "/about-the-data", "/privacy"]) {
    test(`at 320 px and Larger text on ${path} the header is one row holding Display and the Menu, each 44 px`, async ({
        page,
    }) => {
        test.skip(width(page) >= 768, "phone only");
        await page.setViewportSize({ width: 320, height: 800 });
        await page.goto(path);
        await chooseLarger(page);
        await expectOneRow(page, `${path} at 320 px, Larger`);
    });
}

// FE-123: the same one row at each phone width and text size (the header is the same on every page, so one page is enough).
test("FE-123: at 320, 375, 390 and 479 px, in each text size, the header is one row with Display and the Menu", async ({
    page,
}) => {
    test.skip(width(page) !== 390, "sets its own widths; run once per theme");
    for (const size of ["Standard", "Large", "Larger"] as const) {
        await page.setViewportSize({ width: 390, height: 800 });
        await page.goto("/how-it-works");
        if (size !== "Standard") {
            await page.getByRole("button", { name: "Display: theme and text size" }).click();
            await radioBox(page, size).click();
            await expect(page.locator("html")).toHaveAttribute(
                "data-text-size",
                size.toLowerCase(),
            );
            await page.keyboard.press("Escape");
            await expect(page.getByRole("dialog")).toBeHidden();
        }
        for (const w of [320, 375, 390, 479]) {
            await page.setViewportSize({ width: w, height: 800 });
            await expectOneRow(page, `${w} px, ${size}`);
        }
    }
});

test("H-5: the Display button reads Display, with an icon, and the selected segment has a visible border (R25)", async ({
    page,
}) => {
    test.skip(width(page) < 768, "the desktop popover's segments");
    await page.goto("/how-it-works");
    const button = page.getByRole("button", { name: "Display: theme and text size" });
    await expect(button).toHaveText("Display");
    expect(await button.locator("svg").count()).toBe(1);
    await button.click();
    const selected = page.locator("label[data-selected]").first();
    const border = await selected.evaluate((el) => getComputedStyle(el).borderTopColor);
    const accent = (await isDark(page)) ? "rgb(159, 211, 186)" : "rgb(21, 63, 53)";
    expect(border).toBe(accent);
});

test("H-6: the header is glass (backdrop blur)", async ({ page }) => {
    await page.goto("/");
    expect(await style(page, "header", "backdrop-filter")).toContain("blur");
});

test("Review Focus 2: header text and the Display or Menu button are at least 4.5:1 against the page and both radiance stops", async ({
    page,
}) => {
    await page.goto("/");
    // The colours come from the page's computed styles (the tokens), not from numbers typed here.
    const { baseColour, image } = await page.evaluate(() => ({
        baseColour: getComputedStyle(document.querySelector("[data-shell]")!).backgroundColor,
        image: getComputedStyle(document.querySelector("[data-shell]")!).backgroundImage,
    }));
    let base = rgb(baseColour);
    if (baseColour.startsWith("rgba(0, 0, 0, 0")) {
        base = rgb(await page.evaluate(() => getComputedStyle(document.body).backgroundColor));
    }
    // Each radial-gradient starts with a translucent tint; lay it over the base at its own alpha.
    const stops = [...image.matchAll(/rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/g)]
        .filter((_, i) => i % 2 === 0)
        .map((m) => over([+m[1]!, +m[2]!, +m[3]!], +m[4]!, base));
    if (await isDark(page)) expect(stops).toHaveLength(0);
    else expect(stops).toHaveLength(2);
    const backgrounds = stops.length > 0 ? stops : [base];
    const texts = [await style(page, "header .wordmark", "color")];
    if (width(page) >= 768) texts.push(await style(page, "header nav a", "color"));
    for (const text of texts) {
        for (const stop of backgrounds) {
            expect(ratio(rgb(text), stop)).toBeGreaterThanOrEqual(4.5);
        }
    }
    // The button text sits on the button's own fill.
    const button = page
        .getByRole("button", {
            name: width(page) < 768 ? "Menu" : "Display: theme and text size",
            exact: width(page) < 768,
        })
        .first();
    const [fill, ink] = await button.evaluate((el) => {
        const cs = getComputedStyle(el);
        return [cs.backgroundColor, cs.color];
    });
    expect(ratio(rgb(ink), rgb(fill))).toBeGreaterThanOrEqual(4.5);
});

test("F-1 to F-3: the footer order, the small print, and 14 px links with no underline at least 44 px tall", async ({
    page,
}) => {
    await page.goto("/how-it-works");
    const nav = page.getByRole("navigation", { name: "Footer" });
    await expect(nav.getByRole("link")).toHaveText([
        "How it works",
        "About the data",
        "Privacy notice",
        "Use in ChatGPT or Claude",
    ]);
    const footer = page.getByRole("contentinfo");
    await expect(footer).toContainText(
        "Vestagraph is in early development. Covers England only for now.",
    );
    await expect(footer).not.toContainText(/OpenStreetMap|AI-generated|Design frame/);
    for (const link of await nav.getByRole("link").all()) {
        const cs = await link.evaluate((el) => {
            const s = getComputedStyle(el);
            return { size: s.fontSize, decoration: s.textDecorationLine };
        });
        expect(cs).toEqual({ size: "14px", decoration: "none" });
        expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    expect(await px(page, "footer p", "font-size")).toBe(12);
    expect(await px(page, "footer", "border-top-width")).toBe(1);
    await page.goto("/");
    await expect(page.getByRole("contentinfo")).toContainText("Covers England only for now.");
});

test("S-7: the focus ring is 2 px with a 3 px offset in the token colour, and dark adds the halo", async ({
    page,
}) => {
    await page.goto("/");
    await page.keyboard.press("Tab"); // the skip link
    await page.keyboard.press("Tab"); // the brand link
    const ring = await page.evaluate(() => {
        const s = getComputedStyle(document.activeElement!);
        return {
            width: s.outlineWidth,
            offset: s.outlineOffset,
            colour: s.outlineColor,
            shadow: s.boxShadow,
        };
    });
    expect(ring.width).toBe("2px");
    expect(ring.offset).toBe("3px");
    if (await isDark(page)) {
        expect(ring.colour).toBe("rgb(159, 211, 186)");
        expect(ring.shadow).toContain("rgba(159, 211, 186, 0.18)");
    } else {
        expect(ring.colour).toBe("rgb(47, 122, 95)");
    }
});

test("S-8: the page has no peach wash (agent's call, per tokens.css)", async ({ page }) => {
    await page.goto("/how-it-works");
    expect(await style(page, "[data-shell]", "background-image")).not.toContain("255, 241, 220");
});

// 14 Dec 2026 (#609): an inner page's footer is the landing's (the landing v2 renders), so it has 8 px too (it had 4 px).
test("F-3: the footer has 8 px between the links and the small print, on the landing and on an inner page", async ({
    page,
}) => {
    await page.goto("/");
    expect(await px(page, "footer > .shell-bar", "row-gap")).toBe(8);
    await page.goto("/how-it-works");
    expect(await px(page, "footer > .shell-bar", "row-gap")).toBe(8);
});

test("S-7: a focused main button, field and card keep their own shadow and, in dark, add the halo", async ({
    page,
}) => {
    await page.goto("/");
    const shadows = await page.evaluate(() => {
        const out: Record<string, string> = {};
        for (const cls of ["btn-primary", "field", "surface-card"]) {
            const el = document.createElement("button");
            el.className = cls;
            el.textContent = "x";
            document.body.append(el);
            el.focus();
            out[cls] = getComputedStyle(el).boxShadow;
            el.remove();
        }
        return out;
    });
    const dark = await isDark(page);
    expect(shadows["btn-primary"]).toContain("inset");
    expect(shadows["field"]).toContain("inset");
    expect(shadows["surface-card"]).toContain("inset");
    for (const value of Object.values(shadows)) {
        if (dark) expect(value).toContain("rgba(159, 211, 186, 0.18)");
        else expect(value).not.toContain("0.18");
    }
});
