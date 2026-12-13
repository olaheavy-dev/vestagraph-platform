import { expect, test, type Page } from "@playwright/test";

// How it works, Editorial Field Guide (#593): computed values measured in the browser against the approved review
// (docs/reviews/2026-12-12-how-it-works-review.md). Run once per project: light and dark at 390 and 1440 px.

const width = (page: Page) => page.viewportSize()!.width;
const isDark = (page: Page) =>
    page.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches);
const style = (page: Page, selector: string, property: string) =>
    page
        .locator(selector)
        .first()
        .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);

test.beforeEach(async ({ page }) => {
    await page.goto("/how-it-works");
});

test("the header is Forest Atlas (#103229 light, #0C211C dark) and the h1 keeps the shared rail: 20 px at 390, 160 px at 1440", async ({
    page,
}) => {
    expect(await style(page, ".how-hero", "background-color")).toBe(
        (await isDark(page)) ? "rgb(12, 33, 28)" : "rgb(16, 50, 41)",
    );
    const h1 = (await page.locator("h1").boundingBox())!;
    // The shared rail: 1200 px wide with 20 px sides on a phone, 32 px from 768 px and 40 px from 1024 px
    // (how-it-works.css .how-wrap), so 20 at 390, 80 at 1280 and 160 at 1440.
    const w = width(page);
    const side = w >= 1024 ? 40 : w >= 768 ? 32 : 20;
    expect(h1.x).toBe(Math.max(0, (w - 1200) / 2) + side);
});

test("the h1 has the clay-hearth underline and the intro is the h1's next paragraph", async ({
    page,
}) => {
    expect(await style(page, "h1", "text-decoration-line")).toBe("underline");
    expect(await style(page, "h1", "text-decoration-color")).toBe(
        (await isDark(page)) ? "rgb(232, 160, 122)" : "rgb(228, 154, 116)",
    );
    await expect(page.locator("h1 + p")).toHaveText(
        "What Vestagraph is, where its facts come from and what it will never do.",
    );
});

test("one photo with an Illustrative alt text, no caption, beside the title on desktop and below it on a phone", async ({
    page,
}) => {
    const photo = page.locator("main img");
    await expect(photo).toHaveCount(1);
    expect(await photo.getAttribute("alt")).toMatch(/^Illustrative photo: /);
    await expect(page.locator("main figcaption")).toHaveCount(0);
    const text = (await page.locator(".how-hero-text").boundingBox())!;
    const frame = (await page.locator(".how-photo").boundingBox())!;
    if (width(page) >= 1024) {
        expect(frame.x).toBeGreaterThan(text.x + text.width - 1);
        expect(frame.width).toBe(430);
    } else {
        expect(frame.y).toBeGreaterThanOrEqual(text.y + text.height - 1);
    }
});

test("the contents rail is 300 px and sticky from 1024 px; on a phone it is a box above the sections", async ({
    page,
}) => {
    const rail = page.locator(".how-rail");
    if (width(page) >= 1024) {
        expect((await rail.boundingBox())!.width).toBe(300);
        expect(await style(page, ".how-rail", "position")).toBe("sticky");
        await expect(page.locator(".how-rail-card")).toBeVisible();
    } else {
        expect(await style(page, ".how-rail", "position")).toBe("static");
        await expect(page.locator(".how-rail-card")).toBeHidden();
        const toc = (await page.locator(".how-toc").boundingBox())!;
        const first = (await page.locator(".how-content > section").first().boundingBox())!;
        expect(toc.y + toc.height).toBeLessThanOrEqual(first.y);
    }
});

test("choosing a contents link moves to its section and marks the link as current", async ({
    page,
}) => {
    const link = page
        .getByRole("navigation", { name: "On this page" })
        .getByRole("link", { name: "Report a problem" });
    await link.click();
    await expect(page).toHaveURL(/#report-a-problem-section$/);
    await expect(link).toHaveAttribute("aria-current", "location");
    const top = (await page.locator("#report-a-problem-section").boundingBox())!.y;
    expect(top).toBeLessThan(400);
});

test("every contents link is at least 44 px tall", async ({ page }) => {
    for (const link of await page.locator(".how-toc-link").all())
        expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

test("the reading column's prose is at most 62 characters wide, and the page does not scroll sideways", async ({
    page,
}) => {
    // 62ch resolves to pixels in the computed style; at 17 px Geist it is about 680 px.
    const measure = await page
        .locator(".how-content p")
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).maxWidth));
    expect(measure).toBeGreaterThan(560);
    expect(measure).toBeLessThanOrEqual(700);
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
    ).toBeLessThanOrEqual(0);
});

test("the trust boundary is an amber callout with a 4 px left rule holding both never sentences", async ({
    page,
}) => {
    const box = page.locator(".how-boundary");
    expect(await style(page, ".how-boundary", "border-left-width")).toBe("4px");
    expect(await style(page, ".how-boundary", "background-color")).toBe(
        (await isDark(page)) ? "rgb(51, 42, 26)" : "rgb(251, 241, 226)",
    );
    await expect(box.locator("[data-never-statement]")).toHaveCount(2);
});

test("at 768 px the h1 keeps the 32 px rail and the contents is a box above the sections", async ({
    page,
}) => {
    await page.setViewportSize({ width: 768, height: 900 });
    await page.goto("/how-it-works");
    expect((await page.locator("h1").boundingBox())!.x).toBe(32);
    const toc = (await page.locator(".how-toc").boundingBox())!;
    const first = (await page.locator(".how-content > section").first().boundingBox())!;
    expect(toc.y + toc.height).toBeLessThanOrEqual(first.y);
    await expect(page.locator(".how-rail-card")).toBeHidden();
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
    ).toBeLessThanOrEqual(0);
});

test("at 1024 px, 700 px high and the Larger text size the sticky rail fits the window (it scrolls inside itself if not)", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1024, height: 700 });
    await page.goto("/how-it-works");
    await page.evaluate(() => document.documentElement.setAttribute("data-text-size", "larger"));
    const rail = (await page.locator(".how-rail").boundingBox())!;
    expect(rail.height).toBeLessThanOrEqual(700);
});

test("scrolling to a middle section, without choosing its link, moves the current contents link to it", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/how-it-works");
    const nav = page.getByRole("navigation", { name: "On this page" });
    await expect(nav.getByRole("link", { name: "What Vestagraph is" })).toHaveAttribute(
        "aria-current",
        "location",
    );
    // Put the "What “Not known” …" section's top about a third of the way down the window, as a reader scrolling to it would.
    await page.evaluate(() => {
        const section = document.getElementById(
            "what-not-known-and-the-source-stamp-mean-section",
        )!;
        window.scrollTo(0, section.getBoundingClientRect().top + window.scrollY - 300);
    });
    await expect(nav.getByRole("link", { name: /What “Not known”/ })).toHaveAttribute(
        "aria-current",
        "location",
    );
    await expect(nav.locator('a[aria-current="location"]')).toHaveCount(1);
});
