import { expect } from "@playwright/test";
import { checkPage } from "./support/a11y";
import { test } from "./support/fixtures";

// Every page that exists, checked once per project (light and dark, 390 and 1440 px) with checkPage: axe, target
// sizes, the skip link, sideways scroll, CSP violations and page errors. A later task that builds a page adds its
// route here (/about-the-data, /area, /use-in-chatgpt-or-claude).
// `shell: false` would mark a page outside the shared shell (no skip link); the 404 page sits inside it too.
const PAGES: readonly { path: string; status: number; shell: boolean }[] = [
    { path: "/", status: 200, shell: true },
    { path: "/how-it-works", status: 200, shell: true },
    { path: "/privacy", status: 200, shell: true },
    { path: "/accessibility", status: 200, shell: true },
    { path: "/area", status: 200, shell: true },
    { path: "/about-the-data", status: 200, shell: true },
    { path: "/use-in-chatgpt-or-claude", status: 200, shell: true },
    { path: "/a-page-that-does-not-exist", status: 404, shell: true },
];

for (const { path, status, shell } of PAGES) {
    test(`${path} passes the page checks`, async ({ page, theme, width }) => {
        const response = await page.goto(path);
        expect(response?.status()).toBe(status);
        await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
        await checkPage(page, { theme, width, shell });
    });
}

// One content left edge: the page's main heading starts where the header's brand link starts, on every page
// (the landing page and the long and stub pages share one container width and padding).
for (const { path } of PAGES) {
    test(`${path} shares one left edge with the header`, async ({ page }) => {
        await page.goto(path);
        const brand = await page
            .getByRole("banner")
            .getByRole("link", { name: "vestagraph" })
            .boundingBox();
        const heading = await page.getByRole("heading", { level: 1 }).boundingBox();
        expect(heading?.x).toBeCloseTo(brand?.x ?? -1, 0);
    });
}

// Phone gutter (tokens.css --space-6, "phone page gutter"): at 390 px the page's content starts 16 px from the left edge
// and the data-source cards sit in one column. Tailwind's `sm:` starts at 375 px (globals.css), so the wider gutter and
// the two-column grid start at `md:` (768 px).
test.describe("at 390 px", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    for (const { path } of PAGES) {
        test(`${path} keeps the 16 px phone gutter`, async ({ page }) => {
            await page.goto(path);
            const heading = await page.getByRole("heading", { level: 1 }).boundingBox();
            expect(heading?.x).toBe(16);
        });
    }

    test("the data-source cards are one column", async ({ page }) => {
        await page.goto("/");
        const cards = await page
            .locator("#data-from")
            .locator("xpath=ancestor::section")
            .getByRole("listitem")
            .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().x));
        expect(cards.length).toBeGreaterThan(1);
        expect(new Set(cards).size).toBe(1);
        expect(cards[0]).toBe(16);
    });
});
