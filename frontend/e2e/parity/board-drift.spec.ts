import { expect, test, type Page } from "@playwright/test";

// Small differences from the boards, measured in the browser (final fix wave A, review item V-P3; the 404 spacing check left with #608). Run once per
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

test("Check an area's form view h1 sits 60 px into its frame, under the back link", async ({
    page,
}) => {
    // The 404 page left InnerPage in #608 (recovery.spec.ts measures its own header), and Check an area's form view left it for the 1200
    // px rail on 14 Dec 2026 (FE-122), keeping the same top: 8 px padding, the 44 px back link and an 8 px gap above the h1 (AreaCheck.tsx).
    await page.goto("/area");
    const column = (await page.locator("main .inner-page").boundingBox())!;
    const heading = (await page
        .getByRole("heading", { level: 1, name: "Check an area" })
        .boundingBox())!;
    expect(Math.abs(heading.y - column.y - 60)).toBeLessThanOrEqual(1);
});
