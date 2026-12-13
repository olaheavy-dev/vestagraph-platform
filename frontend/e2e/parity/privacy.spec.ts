import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { openAllRows } from "../support/privacy-rows";

// Privacy notice, Layered Privacy Notice (#605): computed values and behaviour measured in the browser against the approved review
// (docs/reviews/2026-12-13-privacy-review.md). Run once per project: light and dark at 390 and 1440 px. The wording is checked in
// src/app/(site)/privacy/notice-verbatim.test.tsx and by the PRIV scenarios.

const width = (page: Page) => page.viewportSize()!.width;
const isDark = (page: Page) =>
    page.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches);
const style = (page: Page, selector: string, property: string) =>
    page
        .locator(selector)
        .first()
        .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);

const LAYERED = [
    "Checking an area",
    "Remembering things on your device",
    "Report a problem counts",
    "The bot check",
    "Rate limits",
    "Links to other sites",
    "Hosting and security",
];

test.beforeEach(async ({ page }) => {
    await page.goto("/privacy");
});

test("the header is Forest Atlas (#103229 light, #0C211C dark) and the h1 keeps the shared rail: 20 px at 390, 160 px at 1440", async ({
    page,
}) => {
    expect(await style(page, ".priv-hero", "background-color")).toBe(
        (await isDark(page)) ? "rgb(12, 33, 28)" : "rgb(16, 50, 41)",
    );
    const w = width(page);
    const side = w >= 1024 ? 40 : w >= 768 ? 32 : 20;
    const expected = Math.max(0, (w - 1200) / 2) + side;
    expect((await page.locator("h1").boundingBox())!.x).toBe(expected);
    // Every band's content starts on the same rail.
    for (const band of await page.locator("[data-privacy-band] > .priv-wrap").all()) {
        const box = (await band.boundingBox())!;
        const padding = await band.evaluate((el) => parseFloat(getComputedStyle(el).paddingLeft));
        expect(box.x + padding).toBe(expected);
    }
});

test("the h1 has the clay-hearth underline and the unfinished-notice line is the h1's next paragraph", async ({
    page,
}) => {
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    expect(await style(page, "h1", "text-decoration-line")).toBe("underline");
    expect(await style(page, "h1", "text-decoration-color")).toBe(
        (await isDark(page)) ? "rgb(232, 160, 122)" : "rgb(228, 154, 116)",
    );
    await expect(page.locator("h1 + p")).toHaveText(
        "This notice is not finished. The parts marked “To be written before launch (SE-02)” are not yet written.",
    );
});

test("one h1 and the 11 h2s in order, the cards two columns from 1024 px and one on a phone", async ({
    page,
}) => {
    await expect(page.getByRole("main").getByRole("heading", { level: 2 })).toHaveText([
        "Who we are",
        "What we collect and what we never collect",
        ...LAYERED,
        "Your rights",
        "Contact",
    ]);
    for (const band of ["essentials", "rights"]) {
        const cards = page.locator(`[data-privacy-band="${band}"] .priv-card`);
        await expect(cards).toHaveCount(2);
        const [a, b] = [(await cards.nth(0).boundingBox())!, (await cards.nth(1).boundingBox())!];
        if (width(page) >= 1024) {
            expect(b.y).toBe(a.y);
            expect(b.height).toBe(a.height);
            expect(b.x).toBeGreaterThan(a.x + a.width);
        } else {
            expect(b.x).toBe(a.x);
            expect(b.y).toBeGreaterThan(a.y + a.height);
        }
    }
});

test("rows 03 to 09 are closed on arrival, each summary at least 44 px tall; a row opens by click and by keyboard", async ({
    page,
}) => {
    for (const name of LAYERED) {
        const region = page.getByRole("region", { name, exact: true });
        const details = region.locator("details");
        await expect(details).not.toHaveAttribute("open");
        expect((await region.locator("summary").boundingBox())!.height).toBeGreaterThanOrEqual(44);
        await expect(region.locator(".priv-row-body")).toBeHidden();
    }
    const first = page.getByRole("region", { name: "Checking an area", exact: true });
    await first.locator("summary").click();
    await expect(first.locator("details")).toHaveAttribute("open", "");
    await expect(first.getByText("This is on legitimate interests.")).toBeVisible();
    const second = page.getByRole("region", { name: "Rate limits", exact: true });
    await second.locator("summary").focus();
    await page.keyboard.press("Enter");
    await expect(second.locator("details")).toHaveAttribute("open", "");
    await page.keyboard.press("Space");
    await expect(second.locator("details")).not.toHaveAttribute("open");
});

test("the basis labels sit on the summary bars of five rows only, and the chevron turns when a row opens", async ({
    page,
}) => {
    await expect(page.locator("[data-basis-pill]")).toHaveCount(5);
    for (const name of ["Remembering things on your device", "Links to other sites"])
        await expect(
            page.getByRole("region", { name, exact: true }).locator("[data-basis-pill]"),
        ).toHaveCount(0);
    const row = page.getByRole("region", { name: "The bot check", exact: true });
    expect(
        await row.locator(".priv-chevron").evaluate((el) => getComputedStyle(el).transform),
    ).toBe("none");
    await row.locator("summary").click();
    await expect
        .poll(() => row.locator(".priv-chevron").evaluate((el) => getComputedStyle(el).transform))
        .not.toBe("none");
});

test("with every row open: axe (WCAG 2.2 A and AA, contrast included), 44 px stand-alone links and no sideways scroll", async ({
    page,
}) => {
    for (const name of LAYERED)
        await page.getByRole("region", { name, exact: true }).locator("summary").click();
    await expect(page.locator("details[open]")).toHaveCount(LAYERED.length);
    const { violations } = await new AxeBuilder({ page })
        .include("main")
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
    expect(violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    const arrow = page
        .getByRole("region", { name: "Links to other sites", exact: true })
        .getByRole("link", { name: "About the data", exact: true });
    expect((await arrow.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
    ).toBeLessThanOrEqual(0);
});

test("the placeholder in Contact stays a hatched dashed box, never body text", async ({ page }) => {
    const box = page
        .getByRole("region", { name: "Contact", exact: true })
        .locator("[data-placeholder-box]");
    await expect(box).toHaveCount(1);
    await expect(box).toBeVisible();
    expect(await box.evaluate((el) => getComputedStyle(el).borderTopStyle)).toBe("dashed");
    expect(await box.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain(
        "repeating-linear-gradient",
    );
});

// P1-1 (#605 review): printed or saved as a PDF, the whole notice prints, as before the layered design. The rows stay closed (no
// beforeprint here: emulated print media fires no event), so this proves the print rule in privacy.css on its own.
test("in print every row's text shows although the rows are closed, and the chevrons do not", async ({
    page,
}) => {
    await page.emulateMedia({ media: "print" });
    await expect(page.locator("main details[open]")).toHaveCount(0);
    for (const name of LAYERED) {
        const region = page.getByRole("region", { name, exact: true });
        await expect(region.locator(".priv-row-body"), name).toBeVisible();
        for (const paragraph of await region.locator(".priv-row-body p, .priv-row-body li").all())
            await expect(paragraph, name).toBeVisible();
        await expect(region.locator(".priv-chevron"), name).toBeHidden();
    }
    for (const name of [
        "Who we are",
        "What we collect and what we never collect",
        "Your rights",
        "Contact",
    ])
        for (const paragraph of await page
            .getByRole("region", { name, exact: true })
            .locator("p")
            .all())
            await expect(paragraph, name).toBeVisible();
    await page.emulateMedia({ media: "screen" });
    await expect(
        page
            .getByRole("region", { name: "Checking an area", exact: true })
            .locator(".priv-row-body"),
    ).toBeHidden();
});

// P3-2 (#605 review): the Larger text-size check the page had as an InnerPage, with every row open.
test("at the Larger text size, with every row open, no heading, label, arrow link or placeholder label scrolls the page sideways or splits a word", async ({
    page,
}) => {
    await page.evaluate(() => document.documentElement.setAttribute("data-text-size", "larger"));
    await openAllRows(page);
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
    ).toBeLessThanOrEqual(0);
    for (const item of await page
        .locator(
            "main h1, main h2, main .arrow-link, main [data-basis-pill], main [data-placeholder-label]",
        )
        .all()) {
        const fits = await item.evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
        expect(fits, await item.innerText()).toBe(true);
    }
});
