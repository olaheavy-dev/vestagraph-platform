import { expect, test, type Page } from "@playwright/test";

// Small differences from the boards, measured in the browser (final fix wave A, review items V-P3 and the 404 spacing). Run once per
// project: light and dark at 390 and 1440, plus 1280 in light.

const isDark = (page: Page) =>
    page.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches);

test("V-P3: 'About the data' is 14 px and each source tile's icon is 18 px (v2 ledger)", async ({
    page,
}) => {
    await page.goto("/");
    const link = page.getByRole("link", { name: /^About the data: dates, coverage and limits/ });
    expect(await link.evaluate((el) => getComputedStyle(el).fontSize)).toBe("14px");
    const icon = page.locator("section[aria-labelledby=data-from] li svg").first();
    const box = (await icon.boundingBox())!;
    expect(box.width).toBe(18);
});

test("V-P3: the card's '+N more nearby' keeps a space before the arrow", async ({ page }) => {
    await page.goto("/");
    const link = page.getByRole("link", { name: /more nearby/ });
    const arrow = (await link.locator("span[aria-hidden]").boundingBox())!;
    const text = await link.evaluate((el) => {
        const range = document.createRange();
        range.setStart(el.firstChild!, 0);
        range.setEnd(el.firstChild!, el.firstChild!.textContent!.length);
        return range.getBoundingClientRect().right;
    });
    expect(arrow.x - text).toBeGreaterThanOrEqual(3);
});

test("V-P3: the Postcode centre pill follows the boards in each theme", async ({ page }) => {
    await page.goto("/");
    const pill = page.getByText("Postcode centre", { exact: true });
    const dark = await isDark(page);
    expect(await pill.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
        dark ? "rgb(22, 27, 34)" : "rgb(21, 63, 53)",
    );
    expect(await pill.evaluate((el) => getComputedStyle(el).color)).toBe(
        dark ? "rgb(230, 232, 234)" : "rgb(255, 255, 255)",
    );
});

test("the 404 page's heading sits where the inner pages' headings do, not tucked under the header", async ({
    page,
}) => {
    // No other InnerPage page with a back link outlasts batch 4 (#605 review, P2-3), so the place is measured, not compared: an inner
    // page's h1 sits 60 px into its column (8 px padding, the 44 px back link, an 8 px gap), and without the link the 404 page's top
    // padding is those 60 px (InnerPage.tsx).
    await page.goto("/no-such-page");
    const column = (await page.locator("main .inner-page").boundingBox())!;
    const heading = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
    expect(Math.abs(heading.y - column.y - 60)).toBeLessThanOrEqual(1);
});
