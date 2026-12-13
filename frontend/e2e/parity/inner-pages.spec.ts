import { expect, test, type Page } from "@playwright/test";
import { openSection } from "../support/privacy-rows";
import { radioBox } from "../support/radio";

// Board parity for the inner pages (Task 7, review IDs HW-1 to HW-6, PR-1 to PR-6, AC-1 to AC-4, stubs and the 404 page):
// computed values measured in the browser against the boards' (docs/superpowers/specs/2026-12-01-board-parity-design.md).
// Run once per project: light and dark at 390 and 1440 px. The boards are not read here.

const width = (page: Page) => page.viewportSize()!.width;
const isDark = (page: Page) =>
    page.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches);
const style = (page: Page, selector: string, property: string) =>
    page
        .locator(selector)
        .first()
        .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);
const px = async (page: Page, selector: string, property: string) =>
    parseFloat(await style(page, selector, property));

// Chooses the Larger text size through the real control (the Display button on an inner page).
async function chooseLarger(page: Page) {
    await page.getByRole("button", { name: "Display: theme and text size" }).click();
    await radioBox(page, "Larger").click();
    await expect(page.locator("html")).toHaveAttribute("data-text-size", "larger");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
}

// How it works (Editorial Field Guide, #593) and the Privacy notice (Layered Privacy Notice, #605) have their own layouts and their
// own checks in how-it-works.spec.ts and privacy.spec.ts. The frame's checks run on the 404 page, the one InnerPage page this batch
// keeps (the Accessibility statement goes in #606; the stubs get their own designs). It has no back link and no sections, so HW-2,
// HW-3 and the h2 and body sizes of HW-4 skip there; after #606 no page has InnerPage sections (#605 review, P2-3).
const PAGES = ["/no-such-page"] as const;

for (const path of PAGES) {
    test.describe(path, () => {
        test.beforeEach(async ({ page }) => {
            await page.goto(path);
        });

        test("HW-1: the main column is 720 px wide and centred (the viewport's width, less nothing, on a phone)", async ({
            page,
        }) => {
            const box = (await page.locator("main .inner-page").first().boundingBox())!;
            const w = width(page);
            if (w >= 768) {
                expect(box.width).toBe(720);
                expect(box.x).toBe((w - 720) / 2);
            } else {
                expect(box.x).toBe(0);
                expect(box.width).toBe(w);
                // 16 px sides on a phone.
                expect(await px(page, "main .inner-page", "padding-left")).toBe(16);
            }
        });

        test("HW-2: every h2 section has a 1 px top border", async ({ page }) => {
            test.skip(
                (await page.locator("main .inner-page > section").count()) === 0,
                "this page has no sections",
            );
            const borders = await page.locator("main .inner-page > section").evaluateAll((els) =>
                els.map((el) => {
                    const cs = getComputedStyle(el);
                    return [cs.borderTopWidth, cs.borderTopStyle];
                }),
            );
            expect(borders.length).toBeGreaterThan(0);
            for (const border of borders) expect(border).toEqual(["1px", "solid"]);
        });

        test("HW-3: the back link has no underline and is at least 44 px tall", async ({
            page,
        }) => {
            const link = page.getByRole("link", { name: "← Back to Vestagraph" });
            test.skip((await link.count()) === 0, "this page has no back link");
            expect(await link.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe(
                "none",
            );
            expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        });

        test("HW-4: h1, lead, h2 and body sizes are 44/18/26/17 from 768 px and 28/17/22/16 on a phone", async ({
            page,
        }) => {
            const wide = width(page) >= 768;
            expect(await px(page, "main h1", "font-size")).toBe(wide ? 44 : 28);
            expect(await px(page, "main h1 + p", "font-size")).toBe(wide ? 18 : 17);
            if ((await page.locator("main .inner-page h2").count()) > 0) {
                expect(await px(page, "main .inner-page h2", "font-size")).toBe(wide ? 26 : 22);
                expect(await px(page, "main .inner-page section p", "font-size")).toBe(
                    wide ? 17 : 16,
                );
            }
        });

        test("HW-5, PR-6 and AC-3: a stand-alone arrow link is at least 44 px tall, 17 px (16 on a phone) at weight 500, underline offset 3", async ({
            page,
        }) => {
            const links = page.locator("main a.arrow-link");
            const count = await links.count();
            test.skip(count === 0, "this page has no stand-alone link");
            for (const link of await links.all()) {
                expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
                const css = await link.evaluate((el) => {
                    const cs = getComputedStyle(el);
                    return [cs.fontSize, cs.fontWeight, cs.textUnderlineOffset];
                });
                expect(css).toEqual([width(page) >= 768 ? "17px" : "16px", "500", "3px"]);
            }
        });

        test("at the Larger text size no heading, arrow link or placeholder label scrolls the page sideways or splits a word", async ({
            page,
        }) => {
            await chooseLarger(page);
            const overflow = await page.evaluate(
                () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
            );
            expect(overflow).toBeLessThanOrEqual(0);
            // A word is split only if overflow-wrap broke it: nothing here may be wider than its own box.
            for (const item of await page
                .locator("main h1, main h2, main .arrow-link, main [data-placeholder-label]")
                .all()) {
                const fits = await item.evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
                expect(fits).toBe(true);
            }
        });
    });
}

test('HW-6: How it works splits the "Not yet covered" paragraph into its own paragraphs', async ({
    page,
}) => {
    await page.goto("/how-it-works");
    const region = page.getByRole("region", { name: "What “Not known” and the source stamp mean" });
    await expect(region.locator("p")).toHaveCount(4);
});

test("PR-1: Privacy's headings, lists and leads use the same column and sizes (list items 17/16, leads are bold)", async ({
    page,
}) => {
    await page.goto("/privacy");
    const wide = width(page) >= 768;
    expect(await px(page, "main li", "font-size")).toBe(wide ? 17 : 16);
    const lead = page.locator("main p > strong").first();
    expect(
        await lead.evaluate((el) => Number(getComputedStyle(el).fontWeight)),
    ).toBeGreaterThanOrEqual(600);
    // PR-4 (the three Remembering choices as a 22 px list) returns with that section (SE-13, Recent postcodes). Until then
    // the list of hosting services is the page's one list, with the same indent.
    // "Hosting and security" is a closed row since #605: open it, as a reader does, so its list is in the accessibility tree.
    await openSection(page, "Hosting and security");
    const list = page.getByRole("region", { name: "Hosting and security" }).getByRole("list");
    await expect(list.getByRole("listitem")).toHaveCount(4);
    expect(await list.evaluate((el) => getComputedStyle(el).paddingLeft)).toBe("22px");
});

test.describe("the placeholder box (PR-2)", () => {
    for (const path of ["/accessibility", "/privacy"]) {
        test(`${path}: a 2 px dashed 12 px box with hatching, and a mono capitals label inside it`, async ({
            page,
        }) => {
            await page.goto(path);
            const box = page.locator("[data-placeholder-box]").first();
            const css = await box.evaluate((el) => {
                const cs = getComputedStyle(el);
                return {
                    width: cs.borderTopWidth,
                    style: cs.borderTopStyle,
                    radius: cs.borderTopLeftRadius,
                    colour: cs.borderTopColor,
                    background: cs.backgroundColor,
                    image: cs.backgroundImage,
                };
            });
            expect(css.width).toBe("2px");
            expect(css.style).toBe("dashed");
            expect(css.radius).toBe("12px");
            expect(css.image).toContain("repeating-linear-gradient");
            const label = await box.locator("[data-placeholder-label]").evaluate((el) => {
                const cs = getComputedStyle(el);
                return {
                    family: cs.fontFamily,
                    size: cs.fontSize,
                    transform: cs.textTransform,
                    colour: cs.color,
                };
            });
            expect(label.family.toLowerCase()).toContain("mono");
            expect(label.size).toBe("12px");
            expect(label.transform).toBe("uppercase");
            const text = await box.locator("[data-placeholder]").evaluate((el) => {
                const cs = getComputedStyle(el);
                return { family: cs.fontFamily, size: cs.fontSize, colour: cs.color };
            });
            expect(text.family.toLowerCase()).toContain("mono");
            expect(text.size).toBe("14px");
            // The board's colours: slate border, tint and label; ink text (dark: #93B8CE, #1A2329, #E6E8EA).
            if (await isDark(page)) {
                expect(css.colour).toBe("rgb(147, 184, 206)");
                expect(css.background).toBe("rgb(26, 35, 41)");
                expect(label.colour).toBe("rgb(147, 184, 206)");
                expect(text.colour).toBe("rgb(230, 232, 234)");
            } else {
                expect(css.colour).toBe("rgb(102, 133, 153)");
                expect(css.background).toBe("rgb(230, 238, 242)");
                expect(label.colour).toBe("rgb(58, 96, 121)");
                expect(text.colour).toBe("rgb(24, 41, 35)");
            }
        });
    }
});

test("AC-1 and AC-3: Accessibility has the board's intro and a stand-alone external link to the standard", async ({
    page,
}) => {
    await page.goto("/accessibility");
    await expect(
        page.getByText("What we aim for, where we are, and how to tell us about a problem."),
    ).toBeVisible();
    const link = page.getByRole("link", { name: /^W3C: WCAG 2\.2 \(opens w3\.org\)/ });
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveText(/↗$/);
});

for (const path of ["/energy-certificate", "/use-in-chatgpt-or-claude"]) {
    test(`stub ${path}: sits in the shell and the inner column, with the draft in the placeholder box`, async ({
        page,
    }) => {
        await page.goto(path);
        await expect(page.getByRole("banner")).toBeVisible();
        const column = page.locator("main .inner-page");
        await expect(column).toHaveCount(1);
        await expect(column.locator("h1")).toHaveCount(1);
        await expect(column.locator("[data-placeholder-box] [data-placeholder-label]")).toHaveText(
            "Placeholder · Page",
        );
        await expect(column.locator("[data-placeholder-box] [data-placeholder]")).toContainText(
            "Page not built yet",
        );
        if (width(page) >= 768) {
            expect((await column.boundingBox())!.width).toBe(720);
        }
    });
}

test("the 404 page sits in the shell and the inner column, with no back link and an arrow link home", async ({
    page,
}) => {
    const response = await page.goto("/no-such-page");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("banner")).toBeVisible();
    const column = page.locator("main .inner-page");
    await expect(column.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
    await expect(column.getByRole("link", { name: "← Back to Vestagraph" })).toHaveCount(0);
    const home = column.getByRole("link", { name: "Go to the home page" });
    await expect(home).toHaveClass(/arrow-link/);
    await expect(home).toHaveText(/→$/);
    expect((await home.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    if (width(page) >= 768) expect((await column.boundingBox())!.width).toBe(720);
});
