import { expect, type Page } from "@playwright/test";
import { Given, Then, When } from "../support/fixtures";

// Display settings on Check an area (DISP-01, DISP-03, DISP-05, DISP-06; B1). DISP-02 and DISP-04 need the result layout (B2). The panel is
// the shell's (src/components/shell/DisplayPanel.tsx); these steps check it from this page.

const displayButton = (page: Page) => page.getByRole("button", { name: /^Display/ });
const panel = (page: Page) => page.getByRole("dialog", { name: "Display" });

Then(
    /^a panel opens with Theme \(Device, Light, Dark\) and Text size \(Standard, Large, Larger\)$/,
    async ({ page }) => {
        await expect(panel(page)).toBeVisible();
        const theme = panel(page).getByRole("radiogroup", { name: "Theme" });
        const size = panel(page).getByRole("radiogroup", { name: "Text size" });
        expect(
            await theme
                .getByRole("radio")
                .evaluateAll((all) => all.map((r) => r.closest("label")?.textContent?.trim())),
        ).toEqual(["Device", "Light", "Dark"]);
        expect(
            await size
                .getByRole("radio")
                .evaluateAll((all) => all.map((r) => r.closest("label")?.textContent?.trim())),
        ).toEqual(["Standard", "Large", "Larger"]);
    },
);

// DISP-06
When("the user uses only the keyboard", async ({ page }) => {
    // Tab from the top of the page until the Display button has focus (the skip link, the brand and the nav come first).
    for (let i = 0; i < 40; i++) {
        await page.keyboard.press("Tab");
        const name = await page.evaluate(
            () => document.activeElement?.getAttribute("aria-label") ?? "",
        );
        if (name.startsWith("Display")) return;
    }
    throw new Error("The Display button was not reached with Tab.");
});

Then(
    "the Display button and every choice in its panel can be reached and operated",
    async ({ page }) => {
        await expect(displayButton(page)).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(panel(page)).toBeVisible();
        for (const [group, expected] of [
            ["Theme", ["Device", "Light", "Dark"]],
            ["Text size", ["Standard", "Large", "Larger"]],
        ] as const) {
            const radios = panel(page).getByRole("radiogroup", { name: group }).getByRole("radio");
            // Tab reaches the group's chosen option; the arrow keys reach and choose each of the others.
            // (On a phone the sheet opens with focus on its Close button, so more than one Tab may be needed.)
            for (
                let i = 0;
                i < 6 && !(await radios.first().evaluate((el) => el === document.activeElement));
                i++
            ) {
                await page.keyboard.press("Tab");
            }
            await expect(radios.first()).toBeFocused();
            for (let i = 1; i < expected.length; i++) {
                await page.keyboard.press("ArrowRight");
                await expect(radios.nth(i)).toBeFocused();
                await expect(radios.nth(i)).toBeChecked();
            }
            await expect(radios).toHaveCount(expected.length);
        }
        // The choices were operated: Dark and Larger are now on the page.
        expect(await page.locator("html").getAttribute("data-theme")).toBe("dark");
        expect(await page.locator("html").getAttribute("data-text-size")).toBe("larger");
        await page.keyboard.press("Escape");
        await expect(panel(page)).toHaveCount(0);
        await expect(displayButton(page)).toBeFocused();
    },
);

// DISP-03 and DISP-05
Given("the user has chosen a theme and a text size", async ({ page }) => {
    await page.goto("/area");
    await displayButton(page).click();
    await panel(page)
        .getByRole("radiogroup", { name: "Theme" })
        .getByText("Dark", { exact: true })
        .click();
    await panel(page)
        .getByRole("radiogroup", { name: "Text size" })
        .getByText("Larger", { exact: true })
        .click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator("html")).toHaveAttribute("data-text-size", "larger");
});

When("the user leaves the page and returns on a later visit", async ({ page }) => {
    await page.goto("about:blank");
    await page.goto("/area");
    await expect(page.getByRole("heading", { level: 1, name: "Check an area" })).toBeVisible();
});

Then("the page opens with Device theme and Standard text size", async ({ page }) => {
    await expect(page.locator("html")).not.toHaveAttribute("data-theme", /.*/);
    await expect(page.locator("html")).not.toHaveAttribute("data-text-size", /.*/);
    await displayButton(page).click();
    await expect(
        panel(page)
            .getByRole("radiogroup", { name: "Theme" })
            .getByRole("radio", { name: "Device" }),
    ).toBeChecked();
    await expect(
        panel(page)
            .getByRole("radiogroup", { name: "Text size" })
            .getByRole("radio", { name: "Standard" }),
    ).toBeChecked();
});

Then(
    /^nothing about the choices has been stored in the browser \(no cookie, local storage or session storage\)$/,
    async ({ page, context }) => {
        expect(
            await page.evaluate(() => ({
                local: window.localStorage.length,
                session: window.sessionStorage.length,
                cookie: document.cookie,
            })),
        ).toEqual({ local: 0, session: 0, cookie: "" });
        expect(await context.cookies()).toEqual([]);
    },
);
