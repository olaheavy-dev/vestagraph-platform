import { expect, test, type Page } from "@playwright/test";

// Board parity for the area result (B2, #153): computed values measured in the browser against the boards' AreaResult (390 px) and
// AreaResultDesktop (1440 px) (docs/superpowers/specs/2026-12-01-board-parity-design.md). Run once per project: light and dark at 390 and
// 1440 px. The geometry and type are the same in both themes; colours come from the tokens and are checked by the page checks. The
// boards are not read here: their values are written in the comments.

const width = (page: Page) => page.viewportSize()!.width;
const style = (page: Page, selector: string, property: string) =>
    page
        .locator(selector)
        .first()
        .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);
const px = async (page: Page, selector: string, property: string) =>
    parseFloat(await style(page, selector, property));

test.describe("the area result", () => {
    test.beforeEach(async ({ page }) => {
        await page.goto("/area#sample");
        await expect(page.getByRole("heading", { level: 1, name: "NB1 4XY" })).toBeVisible();
    });

    test("a topic row: 12 px by 16 px padding, a 16 px name at 500, 14 px summary, 12 px level", async ({
        page,
    }) => {
        const row = "#topic-getting-around";
        expect(await px(page, row, "padding-top")).toBe(12);
        expect(await px(page, row, "padding-left")).toBe(16);
        expect(await px(page, `${row} h3`, "font-size")).toBe(16);
        expect(await style(page, `${row} h3`, "font-weight")).toBe("500");
        expect(await px(page, `${row} > p`, "font-size")).toBe(14);
        expect(await px(page, `${row} > p.text-xs`, "font-size")).toBe(12);
    });

    test("a source stamp: 12 px at 500, a target at least 44 px tall", async ({ page }) => {
        const stamp = "#topic-getting-around [data-stamp]";
        expect(await px(page, stamp, "font-size")).toBe(12);
        expect(await style(page, stamp, "font-weight")).toBe("500");
        expect((await page.locator(stamp).first().boundingBox())!.height).toBeGreaterThanOrEqual(
            44,
        );
    });

    test("Share: 44 px tall, 16 px padding, a 1.5 px border (1 px computed: Chromium rounds a border down to a whole device pixel), 16 px at 600, beside the postcode", async ({
        page,
    }) => {
        const share = page.getByRole("button", { name: "Share", exact: true });
        const box = (await share.boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(44);
        const css = await share.evaluate((el) => {
            const s = getComputedStyle(el);
            return {
                pad: s.paddingLeft,
                border: s.borderTopWidth,
                size: s.fontSize,
                weight: s.fontWeight,
            };
        });
        expect(css).toEqual({ pad: "16px", border: "1px", size: "16px", weight: "600" });
        const heading = (await page
            .getByRole("heading", { level: 1, name: "NB1 4XY" })
            .boundingBox())!;
        expect(box.x).toBeGreaterThan(heading.x + heading.width);
        // The same row: their tops are close.
        expect(Math.abs(box.y - heading.y)).toBeLessThan(40);
    });

    test("At a glance on a phone: 16 px padding and 28 px counts at 600", async ({ page }) => {
        test.skip(width(page) >= 768, "phone layout");
        expect(await px(page, "#at-a-glance", "padding-left")).toBe(16);
        expect(await px(page, "#at-a-glance .font-display", "font-size")).toBe(28);
        expect(await style(page, "#at-a-glance .font-display", "font-weight")).toBe("600");
    });

    test("At a glance on desktop: 24 px by 20 px padding, a 14 px counts line, four 40 px figures at 600 with 12 px gaps", async ({
        page,
    }) => {
        test.skip(width(page) < 768, "desktop layout");
        expect(await px(page, "#at-a-glance", "padding-left")).toBe(24);
        expect(await px(page, "#at-a-glance", "padding-top")).toBe(20);
        expect(await px(page, "#at-a-glance > p", "font-size")).toBe(14);
        expect(await px(page, "#at-a-glance li .font-display", "font-size")).toBe(40);
        expect(await style(page, "#at-a-glance li .font-display", "font-weight")).toBe("600");
        const columns = await style(page, "#at-a-glance ul", "grid-template-columns");
        expect(columns.split(" ")).toHaveLength(4);
        expect(await px(page, "#at-a-glance ul", "column-gap")).toBe(12);
    });
});
