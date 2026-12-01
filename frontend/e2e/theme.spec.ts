import { expect, test } from "@playwright/test";

// Review Focus 3: the first paint follows the system theme with no light flash, and a choice made
// with the header's controls lasts for this page view only: nothing is stored (FE-23, DISP-05).
const DARK_PAGE = "rgb(13, 17, 23)";
const LIGHT_PAGE = "rgb(251, 250, 247)";

const pageColour = (page: import("@playwright/test").Page) =>
    page.evaluate(() => getComputedStyle(document.body).backgroundColor);

test.describe("system theme dark", () => {
    test.use({ colorScheme: "dark" });

    test("the server-rendered first paint of / is dark, before any script runs", async ({
        browser,
    }) => {
        const context = await browser.newContext({ colorScheme: "dark", javaScriptEnabled: false });
        const page = await context.newPage();
        await page.goto("/");
        expect(await pageColour(page)).toBe(DARK_PAGE);
        await context.close();
    });

    test("a Light choice applies for this page view, and nothing is stored", async ({ page }) => {
        await page.goto("/");
        await page.waitForLoadState("networkidle");
        expect(await pageColour(page)).toBe(DARK_PAGE);

        await page.getByRole("button", { name: "Display" }).click();
        await page.getByRole("radio", { name: "Light" }).click();
        expect(await pageColour(page)).toBe(LIGHT_PAGE);
        await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

        expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
        expect(await page.context().cookies()).toEqual([]);

        // A reload starts over from the system theme.
        await page.reload();
        expect(await pageColour(page)).toBe(DARK_PAGE);
    });
});

test.describe("system theme light", () => {
    test.use({ colorScheme: "light" });

    test("the first paint is light, and Dark and the text size apply by keyboard", async ({
        page,
    }) => {
        await page.goto("/");
        await page.waitForLoadState("networkidle");
        expect(await pageColour(page)).toBe(LIGHT_PAGE);

        await page.getByRole("button", { name: "Display" }).focus();
        await page.keyboard.press("Enter");
        await page.getByRole("radio", { name: "Dark" }).focus();
        await page.keyboard.press("Space");
        expect(await pageColour(page)).toBe(DARK_PAGE);

        await page.getByRole("radio", { name: "Larger" }).focus();
        await page.keyboard.press("Space");
        await expect(page.locator("html")).toHaveAttribute("data-text-size", "larger");
        expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe(
            "22px", // Larger is 137.5% of 16 px (the board's step; founder, 30 Nov 2026)
        );
    });
});

test("at 320 px wide and the Larger text size the header does not scroll sideways", async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    // On the landing at phone width the Display choices are in the Menu sheet (founder, 30 Nov 2026).
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await page.getByRole("radio", { name: "Larger" }).click();
    const { overflow, culprits } = await page.evaluate(() => {
        const width = document.documentElement.clientWidth;
        const clips = (el: Element) => ["hidden", "clip"].includes(getComputedStyle(el).overflowX);
        // The right edge an element may reach: the viewport, or the nearest ancestor that clips its overflow (text cut off at a
        // clipping edge is as unreadable as text past the screen's edge).
        const limit = (el: Element) => {
            for (let a = el.parentElement; a !== null && a !== document.body; a = a.parentElement) {
                if (clips(a)) return Math.min(width, a.getBoundingClientRect().right);
            }
            return width;
        };
        const culprits = [...document.querySelectorAll("body *")]
            // A drawing's shapes are clipped by its panel on purpose; only text and controls are checked.
            .filter((el) => el.closest("svg") === null)
            .map((el) => ({ el, right: el.getBoundingClientRect().right }))
            // Past the edge it may reach, or holding text wider than its own box (visually hidden 1 px elements, and boxes that
            // clip a drawing on purpose, excluded).
            .filter(
                ({ el, right }) =>
                    right > limit(el) + 0.5 ||
                    (!clips(el) && el.clientWidth > 1 && el.scrollWidth > el.clientWidth + 1),
            )
            .map(
                ({ el, right }) =>
                    `<${el.tagName.toLowerCase()} class="${String(el.getAttribute("class")).slice(0, 60)}"> "${(el.textContent ?? "").trim().slice(0, 30)}" right=${right.toFixed(1)} (viewport ${width})`,
            );
        return { overflow: document.documentElement.scrollWidth - width, culprits };
    });
    expect(culprits).toEqual([]);
    expect(overflow).toBeLessThanOrEqual(0);
});
