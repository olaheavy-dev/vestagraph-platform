import { expect, test, type Page } from "@playwright/test";

// Board parity for the landing's showcase sections (Task 6, review IDs L-15 to L-17, L-19 to L-22, the dark part of L-27, and
// Review Focus 5): How to read a result, Use in ChatGPT or Claude, and Coming next. Computed values measured in the browser
// against the boards' (docs/superpowers/specs/2026-12-01-board-parity-design.md). Run once per project: light and dark at 390
// and 1440 px, plus the landing's drawn width, 1280 px. The boards are not read here.

const width = (page: Page) => page.viewportSize()!.width;
const wide = (page: Page) => width(page) >= 1280;
const isDark = (page: Page) =>
    page.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches);

// The Larger text size, chosen through the real control: the Menu on the landing at phone width, else the Display button.
async function chooseLarger(page: Page) {
    const useMenu = width(page) < 768;
    await page
        .getByRole(
            "button",
            useMenu ? { name: "Menu", exact: true } : { name: "Display: theme and text size" },
        )
        .click();
    await page.getByRole("radio", { name: "Larger" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-text-size", "larger");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
}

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
    await expect(card(page).locator("[data-stamp]")).toContainText("Ofsted");
    // No stale word and no overall score (FE-33; the board).
    await expect(card(page)).not.toContainText(/stale|out of date|score/i);
});

test("L-19: the assistant panel has 24 px corners, a 1fr and 300 px grid from 768 px, and the glowing main button", async ({
    page,
}) => {
    await page.goto("/");
    const panel = assistant(page).locator(".surface-panel");
    await panel.scrollIntoViewIfNeeded();
    expect(await panel.evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe("24px");
    const columns = await panel.evaluate((el) =>
        getComputedStyle(el).gridTemplateColumns.split(" "),
    );
    if (width(page) >= 768) {
        expect(columns).toHaveLength(2);
        expect(columns[1]).toBe("300px");
    } else {
        expect(columns).toHaveLength(1);
    }
    // W5-4: the gradient and glow as drawn (the founder accepted a second glow on the landing).
    const button = assistant(page).getByRole("link", { name: "How to connect" });
    const cs = await button.evaluate((el) => {
        const s = getComputedStyle(el);
        return {
            image: s.backgroundImage,
            shadow: s.boxShadow,
            radius: s.borderTopLeftRadius,
            height: el.getBoundingClientRect().height,
        };
    });
    expect(cs.image).toContain("linear-gradient");
    expect(cs.shadow).not.toBe("none");
    expect(cs.radius).toBe("10px");
    expect(cs.height).toBeGreaterThanOrEqual(44);
    // The icon in the button is decoration.
    await expect(button.locator("svg[aria-hidden=true]")).toHaveCount(1);
});

test("L-21: Coming next has the same light panel edge as the assistant panel, not a slate outline (W5-3)", async ({
    page,
}) => {
    await page.goto("/");
    const panel = comingNext(page).locator(".surface-panel");
    await panel.scrollIntoViewIfNeeded();
    const edge = (locator: typeof panel) =>
        locator.evaluate((el) => {
            const s = getComputedStyle(el);
            return {
                width: s.borderTopWidth,
                colour: s.borderTopColor,
                image: s.backgroundImage,
                radius: s.borderTopLeftRadius,
            };
        });
    const next = await edge(panel);
    const other = await edge(assistant(page).locator(".surface-panel"));
    expect(next.width).toBe("1px");
    expect(next.radius).toBe("24px");
    // The edge is the surface edge image, the same as the other panel, and it is not the slate outline colour.
    expect(next.image).toBe(other.image);
    expect(next.image).not.toContain("rgb(102, 133, 153)");
    expect(next.image).not.toContain("rgb(147, 184, 206)");
    // The grid is the words and a 420 px scene (board: minmax(0, 1fr) 420px) from 1024 px.
    if (width(page) >= 1024) {
        const columns = await panel.evaluate((el) =>
            getComputedStyle(el).gridTemplateColumns.split(" "),
        );
        expect(columns).toHaveLength(2);
        expect(columns[1]).toBe("420px");
    }
});

test("L-20 and L-22: the school pin, the assistant scene and the Coming next scene are drawn, and the two scenes have names", async ({
    page,
}) => {
    await page.goto("/");
    const pin = showcase(page).locator("[data-school-pin] > svg");
    await expect(pin).toHaveCount(1);
    await expect(pin).toHaveAttribute("aria-hidden", "true");
    expect((await box(pin)).width).toBeGreaterThan(100);
    const assistantScene = assistant(page).getByRole("img", {
        name: "Your assistant app on the left, connected to Vestagraph’s public facts on the right",
    });
    await expect(assistantScene).toBeVisible();
    const nextScene = comingNext(page).getByRole("img", { name: /model street with one lit home/ });
    await expect(nextScene).toBeVisible();
    expect((await box(nextScene)).width).toBeGreaterThan(200);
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
    // The card's secondary words meet 4.5:1 on the card in dark too.
    const stamp = card(page).locator("[data-stamp]");
    const [text, ground] = await Promise.all([
        stamp.evaluate((el) => getComputedStyle(el).color),
        card(page).evaluate((el) => getComputedStyle(el).backgroundColor),
    ]);
    if (ground !== "rgba(0, 0, 0, 0)")
        expect(ratio(rgb(text), rgb(ground))).toBeGreaterThanOrEqual(4.5);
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
            for (const panel of [assistant(page), comingNext(page)]) {
                const p = panel.locator(".surface-panel");
                expect(await p.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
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
