import { expect, test, type Page } from "@playwright/test";

// FE-130 (#661): text that only script focuses shows no focus box (no outline, no halo) in either theme; a control keeps its ring.
// #682: the site header reflows at 320 px with the root text at 200% (WCAG 2.2 1.4.10 Reflow and 1.4.4 Resize Text).

const focusLook = (page: Page, selector: string) =>
    page.evaluate((sel) => {
        const el = document.querySelector(sel);
        if (!(el instanceof HTMLElement)) throw new Error(`no element for ${sel}`);
        el.focus();
        const style = getComputedStyle(el);
        return {
            focused: document.activeElement === el,
            focusVisible: el.matches(":focus-visible"),
            outlineStyle: style.outlineStyle,
            outlineColor: style.outlineColor,
            boxShadow: style.boxShadow,
        };
    }, selector);

for (const colorScheme of ["light", "dark"] as const) {
    test.describe(`script focus, ${colorScheme} theme`, () => {
        test.use({ colorScheme });

        test("a script-focused heading and the main landmark show no outline and no halo", async ({
            page,
        }) => {
            await page.goto("/how-it-works");
            await page.waitForLoadState("networkidle");
            // A key press first, so script focus counts as :focus-visible, as it does for a keyboard user.
            await page.keyboard.press("Shift");
            await page.evaluate(() => document.querySelector("h1")?.setAttribute("tabindex", "-1"));
            for (const selector of ["h1", "#main"]) {
                const look = await focusLook(page, selector);
                expect(look.focused, selector).toBe(true);
                expect(look.focusVisible, selector).toBe(true);
                // A transparent outline stays for forced-colours mode, so nothing is painted.
                expect(
                    look.outlineStyle === "none" || look.outlineColor === "rgba(0, 0, 0, 0)",
                    selector,
                ).toBe(true);
                expect(look.boxShadow, selector).toBe("none");
            }
        });

        test("a control keeps its focus ring", async ({ page }) => {
            await page.goto("/how-it-works");
            await page.waitForLoadState("networkidle");
            await page.keyboard.press("Shift");
            const look = await focusLook(page, "a.brand-link");
            expect(look.focusVisible).toBe(true);
            expect(look.outlineStyle).toBe("solid");
            expect(look.outlineColor).not.toBe("rgba(0, 0, 0, 0)");
            if (colorScheme === "dark") expect(look.boxShadow).not.toBe("none");
        });
    });
}

test.describe("header reflow", () => {
    test.use({ viewport: { width: 320, height: 800 } });

    for (const [path, size, label] of <[string, string, string][]>[
        ["/", "200%", "200% text"],
        ["/how-it-works", "200%", "200% text"],
        ["/area", "200%", "200% text"],
        ["/chat", "200%", "200% text"],
        ["/", "275%", "200% text and the Larger size"],
        ["/how-it-works", "275%", "200% text and the Larger size"],
    ]) {
        test(`the site header at 320 px with ${label} is no wider than the screen on ${path}`, async ({
            page,
        }) => {
            await page.goto(path);
            await page.waitForLoadState("networkidle");
            // 200% is the browser's text size; 275% adds the site's own Larger size (137.5%) on top: the widest case.
            await page.addStyleTag({ content: `html { font-size: ${size} !important; }` });
            if (size === "275%")
                await page.evaluate(() =>
                    document.documentElement.setAttribute("data-text-size", "larger"),
                );
            const widths = await page.evaluate(() => {
                const header = document.querySelector("header.site-header, header.chat-topbar");
                if (!header) throw new Error("no site header");
                const right = Math.max(
                    ...[...header.querySelectorAll("*")].map(
                        (e) => e.getBoundingClientRect().right,
                    ),
                );
                return {
                    viewport: document.documentElement.clientWidth,
                    header: header.scrollWidth,
                    right,
                };
            });
            expect(widths.header).toBeLessThanOrEqual(widths.viewport);
            expect(widths.right).toBeLessThanOrEqual(widths.viewport);
        });
    }
});

// #682: no page scrolls sideways at 320 px with 200% text, or with the site's Larger size on top (WCAG 2.2 1.4.10 Reflow and 1.4.4 Resize Text).
test.describe("page content reflow", () => {
    test.use({ viewport: { width: 320, height: 800 } });

    for (const size of ["200%", "275%"]) {
        for (const path of [
            "/",
            "/how-it-works",
            "/privacy",
            "/about-the-data",
            "/use-in-chatgpt-or-claude",
            "/energy-certificate",
            "/area",
            "/chat",
        ]) {
            test(`${path} does not scroll sideways at 320 px with ${size} text`, async ({
                page,
            }) => {
                await page.goto(path);
                await page.waitForLoadState("networkidle");
                await page.addStyleTag({ content: `html { font-size: ${size} !important; }` });
                if (size === "275%")
                    await page.evaluate(() =>
                        document.documentElement.setAttribute("data-text-size", "larger"),
                    );
                const result = await page.evaluate(() => {
                    const viewport = window.innerWidth;
                    // Elements that reach past the screen and are not inside a box that scrolls on its own.
                    const offenders = [...document.body.querySelectorAll("*")]
                        .filter((e) => {
                            if (e.getBoundingClientRect().right <= viewport + 0.5) return false;
                            for (
                                let p = e.parentElement;
                                p && p !== document.body;
                                p = p.parentElement
                            ) {
                                const o = getComputedStyle(p).overflowX;
                                if (o === "auto" || o === "scroll") return false;
                            }
                            return true;
                        })
                        .slice(0, 8)
                        .map(
                            (e) =>
                                `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 40)} right=${Math.round(e.getBoundingClientRect().right)} "${(e.textContent ?? "").trim().slice(0, 24)}"`,
                        );
                    return {
                        viewport,
                        scrollWidth: document.documentElement.scrollWidth,
                        offenders,
                    };
                });
                expect(result.scrollWidth, result.offenders.join("; ")).toBeLessThanOrEqual(
                    result.viewport,
                );
            });
        }
    }
});
