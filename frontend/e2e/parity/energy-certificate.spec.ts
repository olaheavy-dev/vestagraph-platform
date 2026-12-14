import { expect, test, type Page } from "@playwright/test";
import { ratio, rgb } from "../support/contrast";

// Check an energy certificate, Certificate Lookup & Building Performance Dossier (#595): computed values measured in the browser against
// the approved review (docs/reviews/2026-12-12-energy-certificate-review.md). Run once per project: light and dark at 390 and 1440 px
// (and light at 1280). The behaviour is in the ENERGY scenarios (e2e/steps/energy-certificate.steps.ts).

const width = (page: Page) => page.viewportSize()!.width;
const isDark = (page: Page) =>
    page.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches);
const style = (page: Page, selector: string, property: string) =>
    page
        .locator(selector)
        .first()
        .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);

async function searchSample(page: Page) {
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Certificate number").fill("0000-0000-0000-0000-0001");
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page.locator("[data-epc-result='shown']")).toBeVisible();
}

test.beforeEach(async ({ page }) => {
    await page.goto("/energy-certificate");
});

test("the header is Forest Atlas (#103229 light, #0C211C dark) and the h1 keeps the shared rail: 20 px at 390, 160 px at 1440", async ({
    page,
}) => {
    expect(await style(page, ".epc-hero", "background-color")).toBe(
        (await isDark(page)) ? "rgb(12, 33, 28)" : "rgb(16, 50, 41)",
    );
    const h1 = (await page.locator("h1").boundingBox())!;
    const w = width(page);
    const side = w >= 1024 ? 40 : w >= 768 ? 32 : 20;
    expect(h1.x).toBe(Math.max(0, (w - 1200) / 2) + side);
});

test("the h1 has the clay-hearth underline; the field is Geist Mono and the Search button is mint and at least 48 px tall", async ({
    page,
}) => {
    expect(await style(page, "h1", "text-decoration-line")).toBe("underline");
    expect(await style(page, "h1", "text-decoration-color")).toBe(
        (await isDark(page)) ? "rgb(232, 160, 122)" : "rgb(228, 154, 116)",
    );
    expect(await style(page, ".epc-input", "font-family")).toMatch(/Geist Mono|mono/i);
    const button = (await page.getByRole("button", { name: "Search" }).boundingBox())!;
    expect(button.height).toBeGreaterThanOrEqual(48);
    expect(await style(page, ".epc-search", "background-color")).toBe(
        (await isDark(page)) ? "rgb(159, 211, 186)" : "rgb(166, 227, 199)",
    );
});

test("the empty page shows the three orientation cards, in a row from 768 px and stacked on a phone", async ({
    page,
}) => {
    const cards = page.locator(".epc-orient-card");
    await expect(cards).toHaveCount(3);
    const ys = await cards.evaluateAll((els) =>
        els.map((el) => Math.round(el.getBoundingClientRect().y)),
    );
    if (width(page) >= 768) expect(new Set(ys).size).toBe(1);
    else expect(new Set(ys).size).toBe(3);
});

test("a shown certificate: rating and costs side by side from 1024 px and stacked below; parts in two columns from 768 px", async ({
    page,
}) => {
    await searchSample(page);
    const rating = (await page.locator("section[aria-labelledby='epc-rating']").boundingBox())!;
    const costs = (await page.locator("section[aria-labelledby='epc-costs']").boundingBox())!;
    const parts = await page
        .locator(".epc-part")
        .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().x)));
    if (width(page) >= 1024) {
        expect(Math.round(costs.y)).toBe(Math.round(rating.y));
        expect(new Set(parts).size).toBe(2);
    } else {
        expect(costs.y).toBeGreaterThan(rating.y + rating.height - 1);
        expect(new Set(parts).size).toBe(1);
    }
    expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
});

test("the A to G scale pins Current on band E and Potential on band C, as the sample's ratings", async ({
    page,
}) => {
    await searchSample(page);
    const rows = page.locator(".epc-scale-row");
    await expect(rows).toHaveCount(7);
    await expect(rows.nth(4).locator(".epc-marker-current")).toHaveText("50");
    await expect(rows.nth(2).locator(".epc-marker-potential")).toHaveText("72");
    await expect(page.locator(".epc-marker")).toHaveCount(2);
});

test("no uppercase eyebrows and no middots on the page", async ({ page }) => {
    await searchSample(page);
    const text = await page.locator(".epc-page").innerText();
    expect(text).not.toContain("·");
    const upper = await page
        .locator(".epc-page *")
        .evaluateAll(
            (els) => els.filter((el) => getComputedStyle(el).textTransform === "uppercase").length,
        );
    expect(upper).toBe(0);
});

test("FE-115: while the register is not connected, no line or chip says the number goes to the register", async ({
    page,
}) => {
    const text = async () => page.locator(".epc-page").innerText();
    expect(await text()).not.toMatch(/We send the number|Sent only to the GOV\.UK register/);
    await expect(page.locator(".epc-chip")).toHaveText(["No address shown or stored"]);
    await searchSample(page);
    expect(await text()).not.toMatch(/We send the number|Sent only to the GOV\.UK register/);
    await expect(
        page.locator(".epc-strip").getByRole("link", { name: "About the data" }),
    ).toBeVisible();
});

// The landing reaches the page by client navigation (`next/link`), so the lookup must work without a full page load too (FE-116: the
// site-wide same-origin referrer policy is what lets Next.js accept the Server Function's origin).
test("from the landing's link, by client navigation, a search shows the sample certificate", async ({
    page,
}) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await page
        .getByRole("link", { name: "Check an energy certificate", exact: true })
        .first()
        .click();
    await page.waitForURL("**/energy-certificate");
    await expect(
        page.getByRole("heading", { level: 1, name: "Check an energy certificate" }),
    ).toBeVisible();
    await searchSample(page);
    expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe("/energy-certificate");
});

// Codex P2 on #621: printed in the dark theme (background graphics on), the cards and their text use the light print palette, so a cost
// amount and a rating score keep at least 4.5:1 against their card.
test("printing in the dark theme keeps the cost amounts and scores readable on their cards", async ({
    page,
}) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await searchSample(page);
    await page.emulateMedia({ colorScheme: "dark", media: "print" });
    for (const [text, surface] of [
        [".epc-ledger .epc-money", ".epc-card"],
        [".epc-headline .epc-score", ".epc-headline"],
        [".epc-part p", ".epc-part"],
    ] as const) {
        const colour = await style(page, text, "color");
        const background = await page
            .locator(text)
            .first()
            .evaluate((el, sel) => getComputedStyle(el.closest(sel)!).backgroundColor, surface);
        expect(ratio(rgb(colour), rgb(background)), `${text} on ${surface}`).toBeGreaterThanOrEqual(
            4.5,
        );
    }
});
