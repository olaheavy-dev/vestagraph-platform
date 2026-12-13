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
    // An InnerPage page: the Privacy notice has its own layout since #605.
    await page.goto("/accessibility");
    const inner = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
    await page.goto("/no-such-page");
    const missing = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
    expect(Math.abs(missing.y - inner.y)).toBeLessThanOrEqual(1);
});
