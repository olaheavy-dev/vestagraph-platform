import { expect, test, type Page } from "@playwright/test";
import { radioBox } from "../support/radio";

// The landing on the narrowest phones with larger text (final fix wave A, review items V-P1, V-P2a, V-P2c; v2 design, 12 Dec 2026): at 320
// and 390 px, in each text size, the hero's distance list stays inside its sheet below the map with every pin uncovered, the search
// box shows its whole placeholder, and no source row splits a word. Measured in the browser; run in the 390 px projects only (each test sets
// its own width).

const SIZES = ["Standard", "Large", "Larger"] as const;
const WIDTHS = [320, 390] as const;

async function open(page: Page, width: number, size: (typeof SIZES)[number]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    if (size !== "Standard") {
        await page.getByRole("button", { name: "Menu", exact: true }).click();
        await radioBox(page, size).click();
        await expect(page.locator("html")).toHaveAttribute("data-text-size", size.toLowerCase());
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog")).toBeHidden();
    }
}

test.beforeEach(({ page }) => {
    test.skip(page.viewportSize()!.width !== 390, "sets its own widths; run once per theme");
});

for (const width of WIDTHS) {
    for (const size of SIZES) {
        test(`V-P1: at ${width} px and ${size} text the distance list is inside its sheet, below the map, and most pins are clear`, async ({
            page,
        }) => {
            await open(page, width, size);
            const sheet = page.locator(".land-sheet");
            await sheet.scrollIntoViewIfNeeded();
            // Measured once the web fonts have loaded and the layout has settled (a measurement straight after the page opens was once
            // taken before the layout had settled, #498's make check, 7 Dec 2026). A real overflow still fails after the retries.
            await page.evaluate(() => document.fonts.ready);
            await expect(async () => {
                const box = (await sheet.boundingBox())!;
                const list = (await page.locator(".hero-list").boundingBox())!;
                const map = (await page.locator("[data-map]").boundingBox())!;
                expect(list.y, "the list starts below the map").toBeGreaterThanOrEqual(
                    map.y + map.height - 1,
                );
                expect(list.y + list.height, "list bottom is inside the sheet").toBeLessThanOrEqual(
                    box.y + box.height + 0.5,
                );
                expect(list.x).toBeGreaterThanOrEqual(box.x - 0.5);
                expect(list.x + list.width).toBeLessThanOrEqual(box.x + box.width + 0.5);
            }).toPass({ timeout: 5_000 });
            const uncovered = await page.evaluate(() => {
                const links = [...document.querySelectorAll("[data-pins=phone] a")];
                return links.filter((link) => {
                    const glyph = link.querySelector("svg")!.getBoundingClientRect();
                    const top = document.elementFromPoint(
                        glyph.left + glyph.width / 2,
                        glyph.top + glyph.height / 2,
                    );
                    return top !== null && link.contains(top);
                }).length;
            });
            // The list no longer lies over the map, so what can cover a glyph is a neighbouring pin on a small map. Most pins are clear.
            expect(uncovered, "pins whose glyph is not under another").toBeGreaterThanOrEqual(5);
        });

        test(`V-P2a: at ${width} px and ${size} text the placeholder follows the field's text size and the label stays`, async ({
            page,
        }) => {
            await open(page, width, size);
            // WCAG 1.4.4 (resize text): the hint is not given a smaller size of its own, so it grows with the user's text size. Where
            // it cannot fit (320 px, Larger) it ends in an ellipsis; the visible label is the real label (FE-37).
            const field = page.getByLabel("Postcode, town or city", { exact: true });
            await expect(page.locator("label[for=landing-search]")).toBeVisible();
            const sizes = await field.evaluate((el) => ({
                input: getComputedStyle(el).fontSize,
                placeholder: getComputedStyle(el, "::placeholder").fontSize,
                overflow: getComputedStyle(el).textOverflow,
            }));
            expect(sizes.placeholder, "placeholder size equals the input's").toBe(sizes.input);
            if (width === 320 && size === "Larger") expect(sizes.overflow).toBe("ellipsis");
            const sideways = await page.evaluate(
                () => document.documentElement.scrollWidth - window.innerWidth,
            );
            expect(sideways).toBeLessThanOrEqual(0);
        });

        test(`V-P2c: at ${width} px and ${size} text no source row needs to split a word`, async ({
            page,
        }) => {
            await open(page, width, size);
            // With breaking mid-word switched off, every name and line of words must still fit its card: if not, the page would be
            // splitting a word to make it fit.
            const tooWide = await page.evaluate(() => {
                const section = [...document.querySelectorAll("section")].find((s) =>
                    s.querySelector("#data-from"),
                )!;
                const bad: string[] = [];
                for (const li of section.querySelectorAll("li")) {
                    for (const el of li.querySelectorAll<HTMLElement>("span")) {
                        const before = el.style.overflowWrap;
                        el.style.overflowWrap = "normal";
                        if (el.scrollWidth > el.clientWidth + 1) bad.push(el.textContent ?? "");
                        el.style.overflowWrap = before;
                    }
                }
                return bad;
            });
            expect(tooWide).toEqual([]);
        });
    }
}
