import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

// WCAG 2.2 A and AA, as axe tags them.
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

// Our design brief sets 44 CSS px for a touch target (WCAG 2.5.8 only asks for 24).
const MIN_TARGET = 44;

// The controls measured: links, buttons, form fields, summaries and anything with an interactive role or a tab stop.
const CONTROLS =
    'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="radio"], [role="checkbox"], [role="tab"], [role="menuitem"], [tabindex]:not([tabindex="-1"])';

/**
 * The checks every page of the shell must pass, in light or dark and at a phone's or desktop's width:
 * 1. axe, WCAG 2.2 A and AA: zero violations.
 * 2. Every visible control is at least 44 x 44 CSS px, measured with boundingBox(). Exempt: only a link inside
 *    running text (a `p` or `li` that has other words besides the link's own), which WCAG 2.5.8 exempts as inline
 *    text. A standalone link (a lone link in a
 *    paragraph, a list of links, a footer link) is measured. The skip link is hidden (1 x 1 px) until focused, so it
 *    is measured in step 3, when it has focus.
 * 3. The first Tab from the top focuses the skip link, and Enter moves focus to `#main`.
 * 4. No sideways scroll at 320 px wide, and none at the "Larger" text size (set with data-text-size="larger" on
 *    <html>, as the Display panel does; theme.spec.ts covers choosing it through the panel).
 * 0. A CSP violation or an uncaught page error while the page loads fails the check.
 * The page must already be loaded; `shell: false` (a page outside the shared shell) skips step 3. The page's width, theme and text size are put back afterwards.
 */
export async function checkPage(
    page: Page,
    opts: { theme: "light" | "dark"; width: 390 | 1440; shell?: boolean },
): Promise<void> {
    const { theme, width, shell = true } = opts;
    const label = `(${theme}, ${width} px)`;

    // 0. Reload with listeners on, so a CSP violation or an uncaught error while the page loads fails the check.
    const problems: string[] = [];
    page.on("pageerror", (error) => problems.push(`error: ${error.message}`));
    await page.addInitScript(() => {
        document.addEventListener("securitypolicyviolation", (event) => {
            console.error(`CSP ${event.violatedDirective} ${event.blockedURI}`);
        });
    });
    page.on("console", (message) => {
        if (message.type() === "error" && message.text().startsWith("CSP ")) {
            problems.push(message.text());
        }
    });
    await page.reload();
    await page.waitForLoadState("networkidle");
    expect(problems, `CSP violations and page errors ${label}`).toEqual([]);

    // 1. axe.
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(
        violations.map(({ id, help, nodes }) => ({ id, help, nodes: nodes.length })),
        `axe ${label}`,
    ).toEqual([]);

    // 2. Target size.
    const small: string[] = [];
    for (const control of await page.locator(CONTROLS).all()) {
        if (!(await control.isVisible())) continue;
        const inRunningText = await control.evaluate((element) => {
            if (element.tagName !== "A") return false;
            const block = element.closest("p, li");
            if (block === null) return false;
            // The block's words other than those of its links: a lone link has none, a sentence has some.
            const clone = block.cloneNode(true) as Element;
            clone.querySelectorAll("a").forEach((link) => link.remove());
            return /[\p{L}\p{N}]/u.test(clone.textContent ?? "");
        });
        if (inRunningText) continue;
        const box = await control.boundingBox();
        // A visually hidden control (the skip link, 1 x 1 px until focused) is measured when it has focus, in step 3.
        if (box && box.width <= 1 && box.height <= 1) continue;
        if (box && (box.width < MIN_TARGET || box.height < MIN_TARGET)) {
            const name = (await control.textContent())?.trim().slice(0, 40) ?? "";
            small.push(`${name} ${Math.round(box.width)}x${Math.round(box.height)}`);
        }
    }
    expect(small, `controls under ${MIN_TARGET}x${MIN_TARGET} px ${label}`).toEqual([]);

    // 3. Skip link: first Tab from the top, then Enter.
    if (shell) {
        await page.evaluate(() => {
            window.scrollTo(0, 0);
            (document.activeElement as HTMLElement | null)?.blur();
        });
        await page.keyboard.press("Tab");
        await expect(
            page.getByRole("link", { name: "Skip to main content" }),
            `first Tab focuses the skip link ${label}`,
        ).toBeFocused();
        const skipBox = await page
            .getByRole("link", { name: "Skip to main content" })
            .boundingBox();
        expect(skipBox?.width, `skip link width when focused ${label}`).toBeGreaterThanOrEqual(
            MIN_TARGET,
        );
        expect(skipBox?.height, `skip link height when focused ${label}`).toBeGreaterThanOrEqual(
            MIN_TARGET,
        );
        await page.keyboard.press("Enter");
        await expect(
            page.locator("#main"),
            `Enter on the skip link focuses #main ${label}`,
        ).toBeFocused();
    }

    // 4. No sideways scroll at 320 px, and at the Larger text size (at this width and at 320 px).
    const sideways = () =>
        page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
    const previousSize = await page.evaluate(() =>
        document.documentElement.getAttribute("data-text-size"),
    );
    try {
        await page.setViewportSize({ width: 320, height: 640 });
        expect(await sideways(), `sideways scroll at 320 px ${label}`).toBeLessThanOrEqual(0);

        await page.evaluate(() =>
            document.documentElement.setAttribute("data-text-size", "larger"),
        );
        expect(
            await sideways(),
            `sideways scroll at 320 px, Larger text ${label}`,
        ).toBeLessThanOrEqual(0);
        await page.setViewportSize({ width, height: 900 });
        expect(
            await sideways(),
            `sideways scroll at ${width} px, Larger text ${label}`,
        ).toBeLessThanOrEqual(0);
    } finally {
        await page.evaluate((size) => {
            if (size === null) document.documentElement.removeAttribute("data-text-size");
            else document.documentElement.setAttribute("data-text-size", size);
        }, previousSize);
        await page.setViewportSize({ width, height: 900 });
    }
}
