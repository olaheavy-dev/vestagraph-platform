import { expect, test, type Page } from "@playwright/test";

// The 404 page in the approved Recovery design (#608; docs/reviews/2026-12-13-recovery-screens-review.md, Screen 1): computed values
// measured in the browser. Run once per parity project: light and dark at 390 and 1440 px, and light at 1280. The error page and the
// roofline loader have no address that shows them on purpose, so their unit tests (error-message.test.tsx, VestagraphLoader.test.tsx)
// cover them. The page loader (PageProgress, FE-121 (2)) has its own checks in page-progress.spec.ts.
//
// The 404 page left InnerPage here: it is no longer the inner column (720 px, back link, arrow link) that the earlier checks measured.
// Those checks now run on Check an area's form view and state cards (inner-pages.spec.ts, shell.spec.ts); #620 is about InnerPage's
// leftover styles only.

const width = (page: Page) => page.viewportSize()!.width;
const isDark = (page: Page) =>
    page.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches);
const style = (page: Page, selector: string, property: string) =>
    page
        .locator(selector)
        .first()
        .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);

test.beforeEach(async ({ page }) => {
    const response = await page.goto("/no-such-page");
    expect(response?.status()).toBe(404);
});

test("the 404 sits in the shell with a Forest Atlas header, and its h1 keeps the shared rail: 20 px at 390, 160 px at 1440", async ({
    page,
}) => {
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();
    expect(await style(page, ".rec-hero", "background-color")).toBe(
        (await isDark(page)) ? "rgb(12, 33, 28)" : "rgb(16, 50, 41)",
    );
    const h1 = (await page
        .getByRole("heading", { level: 1, name: "Page not found" })
        .boundingBox())!;
    const w = width(page);
    const side = w >= 1024 ? 40 : w >= 768 ? 32 : 20;
    expect(h1.x).toBe(Math.max(0, (w - 1200) / 2) + side);
    // The 404 pill is mono, and the h1 has the clay-hearth underline under its words.
    expect((await style(page, ".rec-code", "font-family")).toLowerCase()).toContain("mono");
    expect(await style(page, ".rec-hearth", "border-bottom-color")).toBe(
        (await isDark(page)) ? "rgb(232, 160, 122)" : "rgb(228, 154, 116)",
    );
});

test("the home link is the cream 48 px action, with no back link", async ({ page }) => {
    const home = page.getByRole("link", { name: "Go to the home page" });
    await expect(home).toHaveAttribute("href", "/");
    await expect(home).toHaveText(/→$/);
    expect((await home.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    expect(await home.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
        (await isDark(page)) ? "rgb(245, 246, 247)" : "rgb(249, 246, 236)",
    );
    await expect(page.getByRole("link", { name: "← Back to Vestagraph" })).toHaveCount(0);
});

test("the street illustration is decoration and loads", async ({ page }) => {
    const img = page.locator('main img[src="/images/not-found-street.webp"]');
    await expect(img).toHaveAttribute("alt", "");
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(960);
});

test("three ways on, side by side from 1024 px and stacked below, each at least 44 px to tap", async ({
    page,
}) => {
    const section = page.getByRole("region", { name: "Or jump straight to" });
    const links = section.getByRole("link");
    await expect(links).toHaveText(["Check an area", "Energy certificate", "How it works"]);
    const cards = await section.locator("li").all();
    const boxes = await Promise.all(cards.map(async (card) => (await card.boundingBox())!));
    if (width(page) >= 1024) {
        expect(new Set(boxes.map((b) => Math.round(b.y))).size).toBe(1);
    } else {
        expect(boxes[1]!.y).toBeGreaterThan(boxes[0]!.y + boxes[0]!.height - 1);
    }
    for (const link of await links.all()) {
        expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
});

test("nothing scrolls the page sideways", async ({ page }) => {
    const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
});

// No parity project runs at 768 px, so the 32 px tablet gutter (#608: "20 / 32 / 160 px") is measured here at 768 directly.
test("at 768 px the h1 sits 32 px from the left, with nothing scrolling sideways", async ({
    page,
}) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    const h1 = (await page
        .getByRole("heading", { level: 1, name: "Page not found" })
        .boundingBox())!;
    expect(h1.x).toBe(32);
    const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
});

// With JavaScript off, every page shows its own content as the server sent it, never a loading state in its place (14 Dec 2026, #608:
// a (site)/loading.tsx made Next.js send each page as the loader with the page in a hidden block that only JavaScript swaps in, so it is
// not built; ENERGY-58 and LAND-22 depend on this too).
test("with JavaScript off, the pages show their content, not a loader", async ({
    page,
    browser,
}) => {
    const bare = await browser.newContext({
        javaScriptEnabled: false,
        viewport: page.viewportSize()!,
    });
    const server = await bare.newPage();
    for (const path of ["/", "/how-it-works", "/privacy", "/energy-certificate", "/no-such-page"]) {
        await server.goto(new URL(path, page.url()).href);
        await expect(server.getByRole("heading", { level: 1 })).toBeVisible();
        await expect(server.locator(".vg-loader")).toHaveCount(0);
    }
    await bare.close();
});
