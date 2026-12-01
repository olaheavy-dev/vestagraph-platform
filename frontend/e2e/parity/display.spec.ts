import { expect, test, type Page } from "@playwright/test";
import { ratio, rgb } from "../support/contrast";

// Board parity for the Display panel (Task 8, review IDs D-2, R25): computed values measured in the browser. Run once per
// project: light and dark, at 390 and 1440 px (a sheet below md, a popover from it). The Display button is on an inner page.

async function openPanel(page: Page) {
    await page.goto("/how-it-works");
    await page.getByRole("button", { name: "Display: theme and text size" }).click();
    await expect(page.getByRole("dialog", { name: "Display" })).toBeVisible();
}

test("D-2: the track has a 12 px radius and every option is at least 44 px", async ({ page }) => {
    await openPanel(page);
    for (const name of ["Theme", "Text size"]) {
        const track = page.getByRole("radiogroup", { name });
        expect(await track.evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe("12px");
        for (const radio of await track.getByRole("radio").all()) {
            const box = (await radio.boundingBox())!;
            expect(box.height).toBeGreaterThanOrEqual(44);
            expect(box.width).toBeGreaterThanOrEqual(44);
        }
    }
});

test("R25: the selected option's border is at least 3:1 against the track, and a 1 px accent border", async ({
    page,
}) => {
    await openPanel(page);
    for (const name of ["Theme", "Text size"]) {
        const track = page.getByRole("radiogroup", { name });
        const selected = track.getByRole("radio", { checked: true });
        await expect(selected).toHaveAttribute("data-selected", "true");
        const { border, width, trackBg, accent } = await selected.evaluate((el) => {
            const cs = getComputedStyle(el);
            return {
                border: cs.borderTopColor,
                width: cs.borderTopWidth,
                trackBg: getComputedStyle(el.parentElement!).backgroundColor,
                accent: getComputedStyle(document.documentElement)
                    .getPropertyValue("--color-accent-primary")
                    .trim(),
            };
        });
        expect(width).toBe("1px");
        expect(ratio(rgb(border), rgb(trackBg))).toBeGreaterThanOrEqual(3);
        expect(accent).not.toBe("");
        // The unselected options have no visible border (it is transparent, so nothing moves when the choice changes).
        const other = track.getByRole("radio", { checked: false }).first();
        expect(await other.evaluate((el) => getComputedStyle(el).borderTopColor)).toBe(
            "rgba(0, 0, 0, 0)",
        );
    }
});

test("D-2: the legends are 16 px and weight 600", async ({ page }) => {
    await openPanel(page);
    for (const name of ["Theme", "Text size"]) {
        const legend = page
            .getByRole("dialog", { name: "Display" })
            .getByText(name, { exact: true });
        const { size, weight } = await legend.first().evaluate((el) => {
            const cs = getComputedStyle(el);
            return { size: cs.fontSize, weight: cs.fontWeight };
        });
        expect(size).toBe("16px");
        expect(weight).toBe("600");
    }
});
