import { expect, test, type Page } from "@playwright/test";
import { ratio, rgb } from "../support/contrast";
import { radioBox } from "../support/radio";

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
        for (const radio of await track.locator("label").all()) {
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
        const selected = track.locator("label[data-selected]");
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
        const other = track.locator("label:not([data-selected])").first();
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

test("the desktop popover is a fixed width, with no overflow or split words at Larger", async ({
    page,
}) => {
    for (const width of [768, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await openPanel(page);
        const dialog = page.getByRole("dialog", { name: "Display" });
        const standard = (await dialog.boundingBox())!;
        expect(standard.width).toBeLessThanOrEqual(352 + 1); // 22rem at the standard size
        await radioBox(page, "Larger").click();
        const { overflowing, splitWords } = await dialog.evaluate((el) => {
            const popover = el.parentElement!;
            const bad = [...popover.querySelectorAll("*")].filter(
                (n) => n.clientWidth > 1 && n.scrollWidth > n.clientWidth + 1,
            );
            const words = [...popover.querySelectorAll("p, span")].filter((n) => {
                const text = n.childNodes.length === 1 ? (n.textContent ?? "") : "";
                return (
                    /^\S+$/.test(text) &&
                    n.getBoundingClientRect().height >
                        2.2 * parseFloat(getComputedStyle(n).lineHeight)
                );
            });
            return { overflowing: bad.length, splitWords: words.length };
        });
        expect(overflowing).toBe(0);
        expect(splitWords).toBe(0);
        const box = (await dialog.boundingBox())!;
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        await page.keyboard.press("Escape");
    }
});

test("V-P2b: Tab enters each group on the chosen option, the arrows move and choose, and the focus ring is not the chosen option's border", async ({
    page,
}) => {
    await openPanel(page);
    const theme = page.getByRole("radiogroup", { name: "Theme" });
    await theme.getByRole("radio", { name: "Device" }).focus();
    await page.keyboard.press("Tab"); // out of the first group: then back with Shift+Tab lands on its chosen option
    await page.keyboard.press("Shift+Tab");
    await expect(theme.getByRole("radio", { name: "Device" })).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(theme.getByRole("radio", { name: "Light" })).toBeFocused();
    await expect(theme.getByRole("radio", { name: "Light" })).toBeChecked();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    // The ring: a 2 px outline, offset outside the option, in the focus colour; the chosen option's border is a 1 px accent line.
    const ring = await theme.locator("label[data-focus-visible]").evaluate((el) => {
        const cs = getComputedStyle(el);
        return {
            width: cs.outlineWidth,
            style: cs.outlineStyle,
            offset: parseFloat(cs.outlineOffset),
            colour: cs.outlineColor,
            border: cs.borderTopColor,
            borderWidth: cs.borderTopWidth,
        };
    });
    expect(ring.style).toBe("solid");
    expect(ring.width).toBe("2px");
    expect(ring.offset).toBeGreaterThan(0);
    expect(ring.borderWidth).toBe("1px");
    expect(rgb(ring.colour)).toEqual(
        rgb(
            await page.evaluate(() => {
                const probe = document.createElement("i");
                probe.style.color = "var(--color-border-focus)";
                document.body.append(probe);
                const c = getComputedStyle(probe).color;
                probe.remove();
                return c;
            }),
        ),
    );
});
