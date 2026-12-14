import { expect, test } from "@playwright/test";

// The page loader (PageProgress; FE-121 (2), FE-119): the approved review's progress hairline while a link moves to another page
// (docs/reviews/2026-12-13-recovery-screens-review.md, Screen 3). Run once per parity project (light and dark at 390 and 1440 px, light
// at 1280), all with reduced motion. With JavaScript off it must not exist: recovery.spec.ts checks that the pages show their content.

// The server HTML is the page as a visitor without JavaScript gets it: no loader, no hairline, no words about loading, and no block
// that only JavaScript reveals (what `(site)/loading.tsx` did: Next.js sends a streamed page in a `<div hidden id="S:…">`).
test("the server HTML of the home page, the Privacy notice and the energy certificate page has no loader", async ({
    request,
}) => {
    for (const path of ["/", "/privacy", "/energy-certificate"]) {
        const response = await request.get(path);
        expect(response.status(), path).toBe(200);
        const html = await response.text();
        expect(html, path).toContain("<h1");
        expect(html, path).not.toMatch(/vg-progress|vg-loader|Loading the page/);
        expect(html, path).not.toMatch(/<div hidden id="S:/);
    }
});

test("a slow move to another page shows the hairline and its words, then both go when the page arrives", async ({
    page,
}) => {
    // Hold back Next.js's page data (requests with the `rsc` header, prefetches included) so the move takes about two seconds.
    let slow = false;
    await page.route("**/*", async (route) => {
        if (slow && route.request().headers()["rsc"] !== undefined) {
            await new Promise((resolve) => setTimeout(resolve, 2_000));
        }
        await route.continue();
    });
    await page.goto("/how-it-works");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");
    slow = true;

    // Before any move: no hairline, and the polite status (added after hydration) is empty.
    const status = page.locator('[role="status"][aria-live="polite"].sr-only').last();
    await expect(page.locator(".vg-progress")).toHaveCount(0);
    await expect(status).toBeEmpty();

    const link = page
        .getByRole("navigation", { name: "Footer" })
        .getByRole("link", { name: "Privacy notice" });
    await link.scrollIntoViewIfNeeded();
    const before = await page.getByRole("heading", { level: 1 }).boundingBox();
    await link.click();

    const bar = page.locator(".vg-progress");
    await expect(bar).toBeVisible();
    await expect(bar).toHaveAttribute("aria-hidden", "true");
    await expect(status).toHaveText("Loading the page…");
    // Fixed to the top of the window, 3 px tall, out of the page's flow: the page under it does not move.
    expect(await bar.evaluate((el) => getComputedStyle(el).position)).toBe("fixed");
    expect((await bar.boundingBox())?.y).toBe(0);
    expect((await bar.boundingBox())?.height).toBe(3);
    expect(await page.getByRole("heading", { level: 1 }).boundingBox()).toEqual(before);
    // These projects run with reduced motion: the hairline stands still.
    expect(
        await page.locator(".vg-progress-bar").evaluate((el) => getComputedStyle(el).animationName),
    ).toBe("none");

    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Privacy");
    await expect(bar).toHaveCount(0);
    await expect(status).toBeEmpty();
});

test("a quick move never shows the hairline", async ({ page }) => {
    let prefetched = false;
    page.on("requestfinished", (request) => {
        if (
            request.headers()["rsc"] !== undefined &&
            new URL(request.url()).pathname === "/privacy"
        )
            prefetched = true;
    });
    await page.goto("/how-it-works");
    await page.waitForLoadState("networkidle");
    // Next.js prefetches a link once it is on screen; with the page data in hand, the move takes well under the 300 ms delay.
    const link = page
        .getByRole("navigation", { name: "Footer" })
        .getByRole("link", { name: "Privacy notice" });
    await link.scrollIntoViewIfNeeded();
    await expect.poll(() => prefetched).toBe(true);
    // Watch for the hairline from before the click until after the move, in the page itself.
    await page.evaluate(() => {
        const seen = { bar: false };
        (window as unknown as { seen: typeof seen }).seen = seen;
        new MutationObserver(() => {
            if (document.querySelector(".vg-progress")) seen.bar = true;
        }).observe(document.body, { childList: true, subtree: true });
    });
    await link.click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Privacy");
    await page.waitForTimeout(500);
    expect(
        await page.evaluate(() => (window as unknown as { seen: { bar: boolean } }).seen.bar),
    ).toBe(false);
});

// Back and forward also start the bar (Next.js's onRouterTransitionStart reports them as "traverse"). Their address changes first, so
// they end when the shown page changes: the bar must never stay up after the page is back.
test("a back move never leaves the hairline behind", async ({ page }) => {
    let slow = false;
    await page.route("**/*", async (route) => {
        if (slow && route.request().headers()["rsc"] !== undefined) {
            await new Promise((resolve) => setTimeout(resolve, 2_000));
        }
        await route.continue();
    });
    await page.goto("/how-it-works");
    await page.waitForLoadState("networkidle");
    await page
        .getByRole("navigation", { name: "Footer" })
        .getByRole("link", { name: "Privacy notice" })
        .click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Privacy");
    await expect(page.locator(".vg-progress")).toHaveCount(0);

    slow = true;
    await page.goBack();
    await expect(page).toHaveURL(/\/how-it-works$/);
    await expect(page.getByRole("heading", { level: 1 })).not.toContainText("Privacy");
    await page.waitForTimeout(600);
    await expect(page.locator(".vg-progress")).toHaveCount(0);
    await expect(page.locator('[role="status"][aria-live="polite"].sr-only').last()).toBeEmpty();
});
