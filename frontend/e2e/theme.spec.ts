import { expect, test } from "@playwright/test";
import { radioBox } from "./support/radio";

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
        await radioBox(page, "Light").click();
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
    await radioBox(page, "Larger").click();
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
            // A radio's input is visually hidden inside its label (React Aria); the label is what shows, and it is checked.
            .filter((el) => !(el instanceof HTMLInputElement && el.type === "radio"))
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

// Task 8 (D-1, D-4, DISP-06): below md the Display panel is a bottom sheet, not a popover.
test.describe("the Display sheet on a phone", () => {
    test.use({ viewport: { width: 390, height: 780 } });

    const openSheet = async (page: import("@playwright/test").Page) => {
        await page.goto("/how-it-works");
        await page.waitForLoadState("networkidle");
        const button = page.getByRole("button", { name: "Display: theme and text size" });
        await button.click();
        await expect(page.getByRole("dialog", { name: "Display" })).toBeVisible();
        return button;
    };

    test("has a scrim, a grab handle, a visible title and a Close button", async ({ page }) => {
        await openSheet(page);
        const dialog = page.getByRole("dialog", { name: "Display" });
        await expect(dialog.getByRole("heading", { name: "Display" })).toBeVisible();
        await expect(dialog.getByRole("button", { name: "Close" })).toBeVisible();
        const sheet = (await page.locator("[role=dialog]").locator("..").boundingBox())!;
        const box = (await dialog.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.width).toBeLessThanOrEqual(390);
        expect(sheet.y + sheet.height).toBeGreaterThan(779); // it sits at the bottom edge
        // The scrim: the dialog's ancestor that covers the screen has a colour (the overlay token).
        const scrim = await page.evaluate(() => {
            let el: Element | null = document.querySelector("[role=dialog]");
            while (el !== null) {
                const cs = getComputedStyle(el);
                if (cs.position === "fixed") return cs.backgroundColor;
                el = el.parentElement;
            }
            return "none";
        });
        expect(scrim).not.toBe("none");
        expect(scrim).not.toBe("rgba(0, 0, 0, 0)");
        // The grab handle: a 40 x 4 px decorative bar.
        const handle = await dialog.locator("span[aria-hidden=true]").first().boundingBox();
        expect(Math.round(handle!.width)).toBe(40);
        expect(Math.round(handle!.height)).toBe(4);
    });

    test("Escape closes it and focus returns to the Display button", async ({ page }) => {
        const button = await openSheet(page);
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog")).toBeHidden();
        await expect(button).toBeFocused();
    });

    test("Close closes it and focus returns to the Display button", async ({ page }) => {
        const button = await openSheet(page);
        await page.getByRole("button", { name: "Close" }).click();
        await expect(page.getByRole("dialog")).toBeHidden();
        await expect(button).toBeFocused();
    });

    test("a tap on the scrim closes it and focus returns to the Display button", async ({
        page,
    }) => {
        const button = await openSheet(page);
        await page.mouse.click(195, 20); // above the sheet
        await expect(page.getByRole("dialog")).toBeHidden();
        await expect(button).toBeFocused();
    });

    test("keeps Tab inside the sheet (a focus trap)", async ({ page }) => {
        await openSheet(page);
        for (let i = 0; i < 12; i++) {
            await page.keyboard.press("Tab");
            const inside = await page.evaluate(() =>
                Boolean(document.activeElement?.closest("[role=dialog]")),
            );
            expect(inside).toBe(true);
        }
    });

    test("at 320 px wide and Larger the sheet scrolls inside itself, with no sideways page scroll", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 320, height: 520 });
        const button = await openSheet(page);
        await radioBox(page, "Larger").click(); // the real control
        await expect(page.locator("html")).toHaveAttribute("data-text-size", "larger");
        const dialog = page.getByRole("dialog", { name: "Display" });
        const box = (await dialog.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(320);
        const { pageOverflow, sheetScrolls, culprits } = await page.evaluate(() => {
            const width = document.documentElement.clientWidth;
            const modal = document.querySelector("[role=dialog]")!.parentElement!;
            const culprits = [...modal.querySelectorAll("*")]
                .filter((el) => el.clientWidth > 1 && el.scrollWidth > el.clientWidth + 1)
                .map((el) => `${el.tagName} ${(el.textContent ?? "").slice(0, 20)}`);
            return {
                pageOverflow: document.documentElement.scrollWidth - width,
                sheetScrolls: modal.scrollHeight > modal.clientHeight,
                culprits,
            };
        });
        expect(pageOverflow).toBeLessThanOrEqual(0);
        expect(culprits).toEqual([]);
        expect(sheetScrolls).toBe(true);
        await page.keyboard.press("Escape");
        await expect(button).toBeFocused();
    });

    test("the text sizes are the board's 118.75% and 137.5% (D-4), chosen through the control", async ({
        page,
    }) => {
        await openSheet(page);
        const size = () => page.evaluate(() => getComputedStyle(document.documentElement).fontSize);
        await radioBox(page, "Large").click();
        expect(await size()).toBe("19px");
        await radioBox(page, "Larger").click();
        expect(await size()).toBe("22px");
        await radioBox(page, "Standard").click();
        expect(await size()).toBe("16px");
    });
});

test.describe("the Display panel when the window crosses md while it is open", () => {
    const button = (page: import("@playwright/test").Page) =>
        page.getByRole("button", { name: "Display: theme and text size" });

    test("opened at 390 px, widened to 844 px: Escape still closes it and focus returns to the button", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 390, height: 780 });
        await page.goto("/how-it-works");
        await page.waitForLoadState("networkidle");
        await button(page).click();
        await expect(page.getByRole("dialog", { name: "Display" })).toBeVisible();
        await page.setViewportSize({ width: 844, height: 780 });
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog")).toBeHidden();
        await expect(button(page)).toBeFocused();
    });

    test("opened at 844 px, narrowed to 390 px: Escape still closes it and focus returns to the button", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 844, height: 780 });
        await page.goto("/how-it-works");
        await page.waitForLoadState("networkidle");
        await button(page).click();
        await expect(page.getByRole("dialog", { name: "Display" })).toBeVisible();
        await page.setViewportSize({ width: 390, height: 780 });
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog")).toBeHidden();
        await expect(button(page)).toBeFocused();
    });
});
