import { expect, test, type Page } from "@playwright/test";
import { openSection } from "../support/privacy-rows";
import { radioBox } from "../support/radio";

// Board parity for the inner pages (Task 7, review IDs HW-1 to HW-6, PR-1 to PR-6; the 404 page moved to recovery.spec.ts in #608):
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

// How it works (Editorial Field Guide, #593), the Privacy notice (Layered Privacy Notice, #605) and the 404 page (Recovery design, #608)
// have their own layouts and checks (how-it-works.spec.ts, privacy.spec.ts, recovery.spec.ts), and #606 removed the Accessibility
// statement. The frame's checks run on Check an area before a result (/area, the form view), which left InnerPage for the 1200 px rail on
// 14 Dec 2026 (FE-122) and keeps its back link, h1 and the state cards' type styles (the `inner-page` class), so HW-3 and HW-4 still apply.
// 14 Dec 2026 (#608): no InnerPage page has a direct-child section (HW-2's divider) or a lead any more, so those checks were removed, not
// skipped. The state cards (StateNotice) sit inside the frame and their h2 and paragraphs take the `.inner-page h2` and `p` styles, so
// HW-4's h2 and body sizes and S-4's body colour are pinned on a state card below, until #620 decides on those styles. The stand-alone
// arrow link (HW-5, PR-6) is a site-wide style, checked on the Privacy notice below.
test.describe("/area (the form view)", () => {
    test.beforeEach(async ({ page }) => {
        await page.goto("/area");
        await expect(page.getByRole("heading", { level: 1, name: "Check an area" })).toBeVisible();
    });

    // 14 Dec 2026 (FE-122; founder: "Move it to the rail (Recommended)"): HW-1's centred 720 px column is retired for this page; the form
    // view sits on the 1200 px rail of the header and footer (FE-120), so its h1 lines up with the logo. The column's reading width stays
    // for the form and the state cards (624 px). InnerPage was removed in #620; the state cards keep the `.inner-page` text styles.
    test("FE-122: the form view is on the 1200 px rail, its h1 and back link at the logo's x, the form 624 px at most", async ({
        page,
    }) => {
        const w = width(page);
        const railX = Math.max(0, (w - 1200) / 2) + (w >= 1024 ? 40 : w >= 768 ? 32 : 20);
        const frame = await page.locator("main [data-area-form]").evaluate((el) => {
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            return {
                left: r.left + parseFloat(cs.paddingLeft),
                right: r.right - parseFloat(cs.paddingRight),
            };
        });
        expect(frame.left).toBe(railX);
        expect(frame.right).toBe(w - railX);
        const h1 = (await page
            .getByRole("heading", { level: 1, name: "Check an area" })
            .boundingBox())!;
        const logo = (await page.locator("header .brand-link").boundingBox())!;
        expect(h1.x).toBe(railX);
        expect(Math.abs(h1.x - logo.x)).toBeLessThanOrEqual(1);
        expect(
            (await page.getByRole("link", { name: "← Back to Vestagraph" }).boundingBox())!.x,
        ).toBe(railX);
        const form = (await page.getByRole("search").boundingBox())!;
        expect(form.x).toBe(railX);
        expect(form.width).toBeLessThanOrEqual(624);
    });

    test("HW-3: the back link has no underline and is at least 44 px tall", async ({ page }) => {
        const link = page.getByRole("link", { name: "← Back to Vestagraph" });
        expect(await link.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe("none");
        expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    });

    test("HW-4: the h1 is 44 px from 768 px and 28 px on a phone", async ({ page }) => {
        expect(await px(page, "main h1", "font-size")).toBe(width(page) >= 768 ? 44 : 28);
    });

    // The form view has an h1 and no h2; the state card test below repeats this for a card's longer h2.
    test("at the Larger text size no heading scrolls the page sideways or splits a word", async ({
        page,
    }) => {
        await chooseLarger(page);
        const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
        // A word is split only if overflow-wrap broke it: nothing here may be wider than its own box.
        for (const item of await page.locator("main h1, main h2").all()) {
            const fits = await item.evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
            expect(fits).toBe(true);
        }
    });
});

test.describe("the state cards inside the frame (/area, a postcode not in the list)", () => {
    test.beforeEach(async ({ page }) => {
        // NB9 9ZZ is the sample unknown postcode (postcode-area.json), so the "We don't know this postcode yet" card shows with no request.
        await page.goto("/area#postcode=NB9%209ZZ");
        await expect(
            page.getByRole("heading", { level: 2, name: "We don't know this postcode yet" }),
        ).toBeVisible();
    });

    test("FE-122: a state card sits on the 1200 px rail, at the h1's x", async ({ page }) => {
        const w = width(page);
        const railX = Math.max(0, (w - 1200) / 2) + (w >= 1024 ? 40 : w >= 768 ? 32 : 20);
        const card = page.locator("main section").filter({
            has: page.getByRole("heading", { level: 2, name: "We don't know this postcode yet" }),
        });
        const box = (await card.boundingBox())!;
        const h1 = (await page
            .getByRole("heading", { level: 1, name: "Check an area" })
            .boundingBox())!;
        expect(box.x).toBe(railX);
        expect(box.x).toBe(h1.x);
        expect(box.width).toBeLessThanOrEqual(624);
    });

    test("HW-4 and S-4: the card's h2 is 26 px from 768 px (22 on a phone), its body text 17/16 px in the secondary grey", async ({
        page,
    }) => {
        const wide = width(page) >= 768;
        const card = page.locator("main .inner-page section").filter({
            has: page.getByRole("heading", { level: 2, name: "We don't know this postcode yet" }),
        });
        expect(await px(page, "main .inner-page section h2", "font-size")).toBe(wide ? 26 : 22);
        const body = card.locator("p").first();
        expect(await body.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBe(
            wide ? 17 : 16,
        );
        expect(await body.evaluate((el) => getComputedStyle(el).color)).toBe(
            (await isDark(page)) ? "rgb(177, 183, 189)" : "rgb(74, 90, 83)",
        );
    });

    test("at the Larger text size the card's heading neither scrolls the page sideways nor splits a word", async ({
        page,
    }) => {
        await chooseLarger(page);
        const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
        for (const item of await page.locator("main h1, main h2").all()) {
            const fits = await item.evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
            expect(fits).toBe(true);
        }
    });
});

test("HW-5 and PR-6: a stand-alone arrow link is at least 44 px tall, 17 px (16 on a phone) at weight 500, underline offset 3 (Privacy, Links to other sites)", async ({
    page,
}) => {
    await page.goto("/privacy");
    await openSection(page, "Links to other sites");
    const link = page
        .getByRole("region", { name: "Links to other sites", exact: true })
        .getByRole("link", { name: "About the data" });
    await expect(link).toHaveClass(/arrow-link/);
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const css = await link.evaluate((el) => {
        const cs = getComputedStyle(el);
        return [cs.fontSize, cs.fontWeight, cs.textUnderlineOffset];
    });
    expect(css).toEqual([width(page) >= 768 ? "17px" : "16px", "500", "3px"]);
});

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
    for (const path of ["/privacy"]) {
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

// The 404 page left the inner column in #608 (the approved Recovery design); its checks are in recovery.spec.ts.
