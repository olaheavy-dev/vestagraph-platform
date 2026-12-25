import { expect, test, type Page } from "@playwright/test";
import { splitWords } from "./support/split-words";

// FE-130 (#661): text that only script focuses shows no focus box (no outline, no halo) in either theme; a control keeps its ring.
// #682: the site header and the page content reflow at 320 px with the root text at 200% and with the Larger size on top (WCAG 2.2 1.4.10 Reflow and 1.4.4 Resize Text).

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
// Result states are reached the way the parity tests reach them. The chat cannot reply in the browser tests (its server is not built,
// so a visitor sees "Chat unavailable right now"); the opened conversation is covered by Vitest only.
const REFLOW_PAGES: { name: string; open: (page: Page) => Promise<void> }[] = [
    ...[
        "/",
        "/how-it-works",
        "/privacy",
        "/about-the-data",
        "/use-in-chatgpt-or-claude",
        "/energy-certificate",
        "/area",
        "/chat",
    ].map((path) => ({
        name: path,
        open: async (page: Page) => {
            await page.goto(path);
            await page.waitForLoadState("networkidle");
        },
    })),
    {
        name: "area result for NB1 4XY",
        open: async (page) => {
            await page.goto("/area#sample");
            await expect(page.getByRole("heading", { level: 1, name: "NB1 4XY" })).toBeVisible();
            await page.waitForLoadState("networkidle");
        },
    },
    {
        name: "energy certificate result",
        open: async (page) => {
            await page.goto("/energy-certificate");
            await page.waitForLoadState("networkidle");
            await page.getByLabel("Certificate number").fill("0000-0000-0000-0000-0001");
            await page.getByRole("button", { name: "Search" }).click();
            await expect(page.locator("[data-epc-result='shown']")).toBeVisible();
        },
    },
];

test.describe("page content reflow", () => {
    test.use({ viewport: { width: 320, height: 800 } });

    for (const size of ["200%", "275%"]) {
        for (const { name, open } of REFLOW_PAGES) {
            test(`${name} does not scroll sideways at 320 px with ${size} text`, async ({
                page,
            }) => {
                await open(page);
                await page.addStyleTag({ content: `html { font-size: ${size} !important; }` });
                if (size === "275%")
                    await page.evaluate(() =>
                        document.documentElement.setAttribute("data-text-size", "larger"),
                    );
                const result = await page.evaluate(() => {
                    const viewport = document.documentElement.clientWidth;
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
                    // Text wider than its own box (clipped or spilling), for block elements that hold text directly.
                    const clipped = [...document.querySelectorAll("main *")]
                        .filter(
                            (e) =>
                                e instanceof HTMLElement &&
                                [...e.childNodes].some(
                                    (n) => n.nodeType === 3 && (n.textContent ?? "").trim() !== "",
                                ) &&
                                e.clientWidth > 1 &&
                                !e.closest(".sr-only") &&
                                e.scrollWidth > e.clientWidth + 1 &&
                                getComputedStyle(e).display !== "inline",
                        )
                        .slice(0, 8)
                        .map(
                            (e) =>
                                `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 40)} scroll=${e.scrollWidth} client=${e.clientWidth} "${(e.textContent ?? "").trim().slice(0, 24)}"`,
                        );
                    // A box that scrolls sideways on its own is allowed only when a keyboard user can reach it and it has a name
                    // (WCAG 2.2 2.1.1 Keyboard). The energy rating scale is exempt: it is a picture hidden from assistive
                    // technology (aria-hidden), and the same ratings are given as text in the headline above it.
                    const scrollers = [...document.querySelectorAll("main *")]
                        .filter(
                            (e) =>
                                e instanceof HTMLElement &&
                                ["auto", "scroll"].includes(getComputedStyle(e).overflowX) &&
                                e.scrollWidth > e.clientWidth + 1 &&
                                !e.closest("[aria-hidden='true']"),
                        )
                        .filter(
                            (e) =>
                                !(
                                    e.getAttribute("tabindex") === "0" &&
                                    e.getAttribute("role") === "region" &&
                                    (e.hasAttribute("aria-labelledby") ||
                                        e.hasAttribute("aria-label"))
                                ),
                        )
                        .map(
                            (e) =>
                                `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 40)} scroll=${e.scrollWidth} client=${e.clientWidth}`,
                        );
                    return {
                        viewport,
                        scrollWidth: document.documentElement.scrollWidth,
                        offenders,
                        clipped,
                        scrollers,
                    };
                });
                expect(result.scrollWidth, result.offenders.join("; ")).toBeLessThanOrEqual(
                    result.viewport,
                );
                expect(result.clipped, "text wider than its own box").toEqual([]);
                expect(
                    result.scrollers,
                    "a box that scrolls sideways but is not focusable and labelled",
                ).toEqual([]);
            });
        }
    }
});

// #682: the result's postcode may wrap at its space only when the screen cannot hold it; at 390 px with default text it stays on one line.
test.describe("postcode heading at normal size", () => {
    test.use({ viewport: { width: 390, height: 900 } });

    test("the area result's postcode stays on one line at 390 px with default text", async ({
        page,
    }) => {
        await page.goto("/area#sample");
        const heading = page.getByRole("heading", { level: 1, name: "NB1 4XY" });
        await expect(heading).toBeVisible();
        const lines = await heading.evaluate((el) => {
            const lineHeight = parseFloat(getComputedStyle(el).lineHeight);
            return el.getBoundingClientRect().height / lineHeight;
        });
        expect(lines).toBeLessThan(1.5);
    });
});

// #682: no word is split across two lines on the result states at 320 and 390 px with the site's Large and Larger text sizes.
test.describe("result states keep words whole", () => {
    const states = REFLOW_PAGES.filter((p) => p.name.includes("result"));
    for (const width of [320, 390]) {
        for (const size of ["large", "larger"]) {
            for (const { name, open } of states) {
                test(`${name}: no word splits at ${width} px with ${size} text`, async ({
                    page,
                }) => {
                    await page.setViewportSize({ width, height: 900 });
                    await open(page);
                    await page.evaluate(
                        (s) => document.documentElement.setAttribute("data-text-size", s),
                        size,
                    );
                    expect(await splitWords(page, { root: "main" })).toEqual([]);
                });
            }
        }
    }
});

// #682: the energy figures move under the name only at 320 px with 200% text or more; at 390 px with the Larger size they keep their
// own column (the container query is in em).
test("energy result: at 390 px with Larger text the improvement figures stay in column 2", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 900 });
    const energy = REFLOW_PAGES.find((p) => p.name === "energy certificate result")!;
    await energy.open(page);
    await page.evaluate(() => document.documentElement.setAttribute("data-text-size", "larger"));
    const columns = await page
        .locator(".epc-improvement .epc-figure")
        .evaluateAll((els) => els.map((e) => getComputedStyle(e).gridColumnStart));
    expect(columns.length).toBeGreaterThan(0);
    for (const column of columns) expect(column).toBe("2");
});
