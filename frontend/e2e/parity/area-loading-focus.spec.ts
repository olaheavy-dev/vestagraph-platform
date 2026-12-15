import { expect, test } from "@playwright/test";

// #653 item 4: the "Checking <postcode>…" line takes focus when a check starts (keyboard access, `tabIndex={-1}`). In dark mode the
// global focus style added a dark-green halo (`--focus-halo`, a box-shadow) around it, while light mode shows no box at all. The line
// is a status line, not a control, so it shows no focus box in either theme. Runs once per parity project (light and dark).
test("the focused 'Checking' line shows no focus box in light or dark", async ({ page }) => {
    // Hold the answer back so the page stays in its loading state.
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/api/area-check", async (route) => {
        await held;
        await route.abort("failed").catch(() => undefined);
    });

    await page.goto("/area#postcode=NB2%202AA");
    const line = page.locator("[data-state-heading]");
    await expect(line).toBeFocused();
    const style = await line.evaluate((el) => {
        const s = getComputedStyle(el);
        return { shadow: s.boxShadow, outlineColor: s.outlineColor, outlineStyle: s.outlineStyle };
    });
    // Tailwind's `shadow-none` computes to five fully transparent layers; the dark halo was a visible mint colour.
    expect(style.shadow.replace(/rgba\(0, 0, 0, 0\)/g, "")).not.toMatch(/rgba?\(/);
    // `outline-none` leaves a transparent outline (kept for forced-colours mode), so nothing is painted.
    expect(["none", "rgba(0, 0, 0, 0)"]).toContain(
        style.outlineStyle === "none" ? "none" : style.outlineColor,
    );
    release();
});
