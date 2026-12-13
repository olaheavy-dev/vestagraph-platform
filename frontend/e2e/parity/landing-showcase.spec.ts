import { expect, test, type Page } from "@playwright/test";
import postcodeArea from "../../src/lib/generated/postcode-area.json";
import { radioBox } from "../support/radio";

// Board parity for the landing's showcase sections (Task 6, review IDs L-15 to L-17, L-19 to L-22, the dark part of L-27, and
// Review Focus 5): How to read a result, Use in ChatGPT or Claude, and Coming next. Rewritten for the last two on 12 Dec 2026 for the
// approved v2 design (docs/reviews/2026-12-11-landing-page-review.md; founder decision FE-111; issue #581): borderless rows on the
// showcase band. Computed values measured in the browser. Run once per project: light and dark at 390
// and 1440 px, plus the landing's drawn width, 1280 px. The boards are not read here.

const width = (page: Page) => page.viewportSize()!.width;
const wide = (page: Page) => width(page) >= 1280;
const isDark = (page: Page) =>
    page.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches);

// A text size, chosen through the real control: the Menu on the landing at phone width, else the Display button.
async function chooseSize(page: Page, size: "Large" | "Larger") {
    const useMenu = width(page) < 768;
    await page
        .getByRole(
            "button",
            useMenu ? { name: "Menu", exact: true } : { name: "Display: theme and text size" },
        )
        .click();
    await radioBox(page, size).click();
    await expect(page.locator("html")).toHaveAttribute("data-text-size", size.toLowerCase());
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
}
const chooseLarger = (page: Page) => chooseSize(page, "Larger");

const showcase = (page: Page) =>
    page.locator("section", {
        has: page.getByRole("heading", { name: "Every fact comes with its context" }),
    });
const card = (page: Page) => showcase(page).getByRole("article", { name: /schools/i });
const callouts = (page: Page) => showcase(page).locator("[data-callout]");
const assistant = (page: Page) =>
    page.locator("section", {
        has: page.getByRole("heading", { name: "Use Vestagraph in ChatGPT or Claude" }),
    });
const comingNext = (page: Page) =>
    page.locator("section", { has: page.getByRole("heading", { name: "Found a home you like?" }) });

const box = (locator: ReturnType<Page["locator"]>) =>
    locator.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width };
    });

function rgb(colour: string): [number, number, number] {
    const m = /rgba?\(([^)]+)\)/.exec(colour);
    if (m === null) throw new Error(`not a colour: ${colour}`);
    const [r, g, b] = m[1]!.split(/[ ,/]+/).map(Number);
    return [r!, g!, b!];
}
function ratio(a: [number, number, number], b: [number, number, number]): number {
    const lum = ([r, g, b]: [number, number, number]) => {
        const f = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi! + 0.05) / (lo! + 0.05);
}

test("L-15: at 1280 and up the card is 520 px with callouts 2 and 3 on its left and 1 and 4 on its right; at 390 they stack under it", async ({
    page,
}) => {
    await page.goto("/");
    await card(page).scrollIntoViewIfNeeded();
    await expect(callouts(page)).toHaveCount(4);
    const c = await box(card(page));
    const [one, two, three, four] = await Promise.all(
        [0, 1, 2, 3].map((i) => box(callouts(page).nth(i))),
    );
    if (wide(page)) {
        expect(c.width).toBe(520);
        expect(two!.right).toBeLessThan(c.left);
        expect(three!.right).toBeLessThan(c.left);
        expect(one!.left).toBeGreaterThan(c.right);
        expect(four!.left).toBeGreaterThan(c.right);
        // The leader lines are drawn, and are decoration.
        const lines = showcase(page).locator("svg[data-leaders]");
        await expect(lines).toBeVisible();
        await expect(lines).toHaveAttribute("aria-hidden", "true");
    } else {
        for (const callout of [one!, two!, three!, four!]) {
            expect(callout.top).toBeGreaterThanOrEqual(c.bottom);
            expect(callout.left).toBeGreaterThanOrEqual(c.left - 1);
        }
        await expect(showcase(page).locator("svg[data-leaders]")).toBeHidden();
        // A numbered marker sits beside each value inside the card.
        await expect(card(page).locator("[data-marker]")).toHaveCount(3);
    }
    // The four callouts read 1 to 4 in order.
    for (const [i, text] of ["1", "2", "3", "4"].entries()) {
        await expect(callouts(page).nth(i)).toContainText(text);
    }
});

test("L-16: the card header is 64 px high and the school's icon tile has 12 px corners", async ({
    page,
}) => {
    await page.goto("/");
    await card(page).scrollIntoViewIfNeeded();
    const header = card(page).getByRole("heading", { name: "Schools" }).locator("xpath=../..");
    const h = await header.evaluate((el) => el.getBoundingClientRect().height);
    if (wide(page)) expect(h).toBe(64);
    else expect(h).toBeGreaterThanOrEqual(64);
    const tile = card(page).locator("span.size-10").first();
    expect(await tile.evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe("12px");
    expect(await tile.evaluate((el) => el.getBoundingClientRect().width)).toBe(40);
    // The card is a 16 px card, and the well under the school row has 10 px corners.
    expect(await card(page).evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe(
        "16px",
    );
    expect(
        await card(page)
            .locator("[data-well]")
            .evaluate((el) => getComputedStyle(el).borderTopLeftRadius),
    ).toBe("10px");
});

test("L-17: the school row shows the name, the inspection date, the distance, the quality judgement and a source stamp, all from the data", async ({
    page,
}) => {
    await page.goto("/");
    await expect(card(page).getByText(/^Inspected [A-Z][a-z]+ \d{4}/)).toBeVisible();
    await expect(card(page).getByText(/^\d[\d,]* m$/)).toBeVisible();
    await expect(card(page).locator("[data-well]")).toContainText("Quality of education");
    await expect(card(page).locator("[data-well]")).not.toContainText("Not known");
    // The stamp is the inspection record's own source label, read from the data file (not typed here).
    const inspection = postcodeArea.area.find(
        (item) =>
            item.topic === "school-inspection" &&
            (item.value as { schoolItemId?: string }).schoolItemId === "NB1-4XY-AREA-SCHOOL-1",
    );
    expect(inspection?.source.label).toBeTruthy();
    await expect(card(page).locator("[data-stamp]")).toHaveText(inspection!.source.label);
    // The school's name carries no "synthetic" (the stamp's own words say "Synthetic sample", R29).
    await expect(card(page).locator("[data-school-name]")).not.toContainText(/synthetic/i);
    // No stale word and no overall score (FE-33; the board).
    await expect(card(page)).not.toContainText(/stale|out of date|score/i);
});

test("L-19: the assistant row is borderless, with a quiet outline button, an In development note and a transparent picture on the band", async ({
    page,
}) => {
    await page.goto("/");
    const row = assistant(page);
    await row.scrollIntoViewIfNeeded();
    // No panel: nothing in the row has a card shell.
    await expect(row.locator(".surface-panel, .surface-card")).toHaveCount(0);
    const button = row.getByRole("link", { name: "How to connect" });
    const cs = await button.evaluate((el) => {
        const s = getComputedStyle(el);
        return {
            image: s.backgroundImage,
            shadow: s.boxShadow,
            border: s.borderTopWidth,
            radius: s.borderTopLeftRadius,
            height: el.getBoundingClientRect().height,
        };
    });
    // A quiet outline: a border, no gradient and no glow, at least 44 px tall.
    expect(cs.image).toBe("none");
    expect(cs.shadow).toBe("none");
    expect(parseFloat(cs.border)).toBeGreaterThanOrEqual(1);
    expect(cs.height).toBeGreaterThanOrEqual(44);
    await expect(button.locator("svg[aria-hidden=true]")).toHaveCount(1);
    await expect(row.getByText("In development", { exact: true })).toBeVisible();
    // The picture floats on the band: transparent WebP, no box, no background, no border.
    const img = row.getByRole("img", { name: /miniature terraced street/ });
    await expect(img).toBeVisible();
    await expect(img).toHaveAttribute("src", "/images/speaking-street.webp");
    const picture = await img.evaluate((el) => {
        const s = getComputedStyle(el);
        const parent = getComputedStyle(el.closest("div")!);
        return {
            back: s.backgroundColor,
            parentBack: parent.backgroundColor,
            radius: parent.borderTopLeftRadius,
            border: parent.borderTopWidth,
            loaded: (el as HTMLImageElement).naturalWidth,
        };
    });
    expect(picture.back).toBe("rgba(0, 0, 0, 0)");
    expect(picture.parentBack).toBe("rgba(0, 0, 0, 0)");
    expect(picture.radius).toBe("0px");
    expect(picture.border).toBe("0px");
    await expect
        .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
        .toBeGreaterThan(0);
    // Words on the left and the picture on the right from 768 px; stacked on a phone.
    const [words, art] = [
        (await row.getByRole("heading").boundingBox())!,
        (await img.boundingBox())!,
    ];
    if (width(page) >= 768) expect(art.x).toBeGreaterThan(words.x + 100);
    else expect(art.y).toBeGreaterThan(words.y);
});

test("L-21: Coming next is a second borderless row, mirrored: the notebook on the left, the words on the right", async ({
    page,
}) => {
    await page.goto("/");
    const row = comingNext(page);
    await row.scrollIntoViewIfNeeded();
    await expect(row.locator(".surface-panel, .surface-card")).toHaveCount(0);
    await expect(row.getByText("Coming next — not available yet", { exact: true })).toBeVisible();
    await expect(row.locator("a, button, input, select, textarea, [tabindex]")).toHaveCount(0);
    const img = row.getByRole("img", { name: /viewing notebook/ });
    await expect(img).toBeVisible();
    await expect(img).toHaveAttribute("src", "/images/viewing-notebook.webp");
    await expect
        .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
        .toBeGreaterThan(0);
    const parent = await img.evaluate((el) => {
        const s = getComputedStyle(el.closest("div")!);
        return { back: s.backgroundColor, radius: s.borderTopLeftRadius };
    });
    expect(parent).toEqual({ back: "rgba(0, 0, 0, 0)", radius: "0px" });
    const [words, art] = [
        (await row.getByRole("heading").boundingBox())!,
        (await img.boundingBox())!,
    ];
    if (width(page) >= 768) expect(art.x + art.width).toBeLessThanOrEqual(words.x + 1);
    else expect(art.y).toBeGreaterThan(words.y);
});

test("L-20: the school pin is drawn, and the assistant and Coming next pictures have names", async ({
    page,
}) => {
    await page.goto("/");
    const pin = showcase(page).locator("[data-school-pin] > svg");
    await expect(pin).toHaveCount(1);
    await expect(pin).toHaveAttribute("aria-hidden", "true");
    expect((await box(pin)).width).toBeGreaterThan(100);
    await expect(assistant(page).getByRole("img")).toHaveAccessibleName(/.{20,}/);
    await expect(comingNext(page).getByRole("img")).toHaveAccessibleName(/.{20,}/);
});

test("L-27 (dark): the callout markers read in both themes", async ({ page }) => {
    await page.goto("/");
    await callouts(page).first().scrollIntoViewIfNeeded();
    const marker = callouts(page).first().locator("span[aria-hidden]").first();
    const { background, colour } = await marker.evaluate((el) => {
        const s = getComputedStyle(el);
        return { background: s.backgroundColor, colour: s.color };
    });
    expect(background).toBe((await isDark(page)) ? "rgb(147, 184, 206)" : "rgb(58, 96, 121)");
    expect(ratio(rgb(background), rgb(colour))).toBeGreaterThanOrEqual(4.5);
    // The card's secondary words meet 4.5:1 against every colour stop of the card's sheen, in this theme.
    const stamp = card(page).locator("[data-stamp]");
    const { text, sheen } = await stamp.evaluate((el) => ({
        text: getComputedStyle(el).color,
        sheen: getComputedStyle(el.closest("article")!).getPropertyValue("--surface-sheen"),
    }));
    const stops = sheen.match(/#[0-9a-f]{6}/gi) ?? [];
    expect(stops.length).toBeGreaterThanOrEqual(2);
    for (const stop of stops) {
        const n = parseInt(stop.slice(1), 16);
        expect(ratio(rgb(text), [n >> 16, (n >> 8) & 255, n & 255])).toBeGreaterThanOrEqual(4.5);
    }
});

for (const size of [768, 1024]) {
    test(`Review Focus 5: the showcase, assistant panel and Coming next fit at ${size} px, and with Larger text`, async ({
        page,
    }) => {
        await page.setViewportSize({ width: size, height: 900 });
        await page.goto("/");
        const overflow = () =>
            page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        const check = async () => {
            expect(await overflow()).toBeLessThanOrEqual(0);
            // Stacked under the card here: no callout crosses the card, and none is cut off.
            const c = await box(card(page));
            for (const callout of await callouts(page).all()) {
                expect((await box(callout)).top).toBeGreaterThanOrEqual(c.bottom);
                expect(await callout.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(
                    true,
                );
            }
            for (const row of [assistant(page), comingNext(page)]) {
                expect(await row.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
            }
        };
        await check();
        await chooseLarger(page);
        await check();
    });
}

test("Larger text at this width: no sideways scroll, and the callouts do not overlap the card", async ({
    page,
}) => {
    await page.goto("/");
    await chooseLarger(page);
    await card(page).scrollIntoViewIfNeeded();
    expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
    const c = await box(card(page));
    const boxes = await Promise.all([0, 1, 2, 3].map((i) => box(callouts(page).nth(i))));
    for (const b of boxes) {
        const overlapsAcross = b.left < c.right && b.right > c.left;
        const overlapsDown = b.top < c.bottom;
        expect(overlapsAcross && overlapsDown).toBe(false);
    }
});

// No word is split across two lines (review F3): each word's Range is measured, and a word whose line boxes sit at different
// heights has been broken in the middle. A break after a hyphen is a real break point, so words end at a hyphen.
async function splitWords(page: Page): Promise<string[]> {
    return page.evaluate(
        ({ headings }) => {
            const split: string[] = [];
            for (const name of headings) {
                const heading = [...document.querySelectorAll("h2")].find(
                    (h) => h.textContent === name,
                );
                const section = heading?.closest("section");
                if (!section) throw new Error(`no section for ${name}`);
                const walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
                for (let node = walker.nextNode(); node; node = walker.nextNode()) {
                    const parent = node.parentElement;
                    if (!parent?.checkVisibility()) continue;
                    const text = node.textContent ?? "";
                    for (const m of text.matchAll(/[^\s-]+-?/g)) {
                        const range = document.createRange();
                        range.setStart(node, m.index);
                        range.setEnd(node, m.index + m[0].length);
                        const tops = new Set(
                            [...range.getClientRects()]
                                .filter((r) => r.width > 0)
                                .map((r) => Math.round(r.top)),
                        );
                        // Rects of one line can differ by a pixel or two (glyph boxes); a real split is a whole line apart.
                        const sorted = [...tops].sort((a, b) => a - b);
                        if (sorted.length > 1 && sorted[sorted.length - 1]! - sorted[0]! > 8)
                            split.push(`${name}: "${m[0]}"`);
                    }
                }
            }
            return split;
        },
        {
            headings: [
                "Every fact comes with its context",
                "Use Vestagraph in ChatGPT or Claude",
                "Found a home you like?",
            ],
        },
    );
}

for (const size of ["Large", "Larger"] as const) {
    for (const viewport of [320, 390, 1024, 1280]) {
        test(`F3: no word splits across lines at ${viewport} px with ${size} text`, async ({
            page,
        }) => {
            await page.setViewportSize({ width: viewport, height: 900 });
            await page.goto("/");
            await chooseSize(page, size);
            await showcase(page).scrollIntoViewIfNeeded();
            expect(await splitWords(page)).toEqual([]);
        });
    }
}

test("P2-5: stacked at 1200 px the school pin sits at the card's top-right corner, not the section's", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1200, height: 900 });
    await page.goto("/");
    await card(page).scrollIntoViewIfNeeded();
    const c = await box(card(page));
    const pin = await box(showcase(page).locator("[data-school-pin]"));
    expect(c.width).toBeLessThanOrEqual(520);
    expect(pin.right).toBeLessThanOrEqual(c.right);
    expect(c.right - pin.right).toBeLessThanOrEqual(16);
    // It rises from behind the card's top edge.
    expect(pin.top).toBeLessThan(c.top);
});
