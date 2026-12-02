import { expect, test, type Page } from "@playwright/test";
import { radioBox } from "../support/radio";

// Board parity for the landing's sections (Task 5, review IDs L-7 to L-14, L-23 to L-26, Review Focus 5): computed values
// measured in the browser against the boards' (docs/superpowers/specs/2026-12-01-board-parity-design.md). Run once per
// project: light and dark at 390 and 1440 px, plus the landing's drawn width, 1280 px. The boards are not read here.

const width = (page: Page) => page.viewportSize()!.width;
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
    await radioBox(page, "Larger").click();
    await expect(page.locator("html")).toHaveAttribute("data-text-size", "larger");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
}

const dataFrom = (page: Page) =>
    page.locator("section", {
        has: page.getByRole("heading", { name: "Official and open sources, named on every fact" }),
    });

test("L-9: the source cards sit in 3 columns from 1280, 1 at 390, with 16 px corners", async ({
    page,
}) => {
    await page.goto("/");
    const list = dataFrom(page).getByRole("list");
    const columns = await list.evaluate(
        (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
    );
    expect(columns).toBe(width(page) >= 1280 ? 3 : 1);
    const card = dataFrom(page).getByRole("listitem").first().getByRole("link");
    expect(await card.evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe("16px");
    // 13 cards, none hidden or cut off.
    await expect(dataFrom(page).getByRole("listitem")).toHaveCount(13);
});

test("L-12: a step's number is 28 px in slate and the step has no card border", async ({
    page,
}) => {
    await page.goto("/");
    const step = page
        .locator("ol", { has: page.getByText("Type a postcode or town") })
        .locator("> li");
    await expect(step).toHaveCount(3);
    const number = step.first().locator("span[aria-hidden]").first();
    const slate = await page.evaluate(() => {
        const probe = document.createElement("span");
        probe.style.color = "var(--color-accent-complement)";
        document.body.append(probe);
        const colour = getComputedStyle(probe).color;
        probe.remove();
        return colour;
    });
    expect(await number.evaluate((el) => getComputedStyle(el).fontSize)).toBe("28px");
    expect(await number.evaluate((el) => getComputedStyle(el).color)).toBe(slate);
    expect(await step.first().evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("0px");
    // Each step has its drawing, with a name for a screen reader.
    for (const li of await step.all()) await expect(li.getByRole("img")).toHaveCount(1);
});

test("L-13: the How it works band is cream with a hairline above and below", async ({ page }) => {
    await page.goto("/");
    const band = page.locator("[data-band=cream]").first();
    const cs = await band.evaluate((el) => {
        const s = getComputedStyle(el);
        return {
            background: s.backgroundColor,
            top: s.borderTopWidth,
            bottom: s.borderBottomWidth,
        };
    });
    expect(cs.background).toBe((await isDark(page)) ? "rgb(17, 22, 29)" : "rgb(244, 241, 234)");
    expect(cs.top).toBe("1px");
    expect(cs.bottom).toBe("1px");
    await expect(band.getByRole("heading", { name: "How it works", exact: true })).toBeVisible();
});

test("L-14: the street photo is 440 px high with 24 px corners (260 and 16 on a phone) and says it is illustrative", async ({
    page,
}) => {
    await page.goto("/");
    const figure = page
        .locator("[data-band=cream]")
        .first()
        .locator("figure")
        .filter({ has: page.getByRole("img") });
    await figure.scrollIntoViewIfNeeded();
    const phone = width(page) < 768;
    const box = await figure.evaluate((el) => ({
        height: el.getBoundingClientRect().height,
        radius: getComputedStyle(el).borderTopLeftRadius,
    }));
    expect(box.height).toBe(phone ? 260 : 440);
    expect(box.radius).toBe(phone ? "16px" : "24px");
    const img = figure.getByRole("img");
    expect(await img.getAttribute("alt")).toMatch(/^Illustrative photo: /);
    await expect(img).toHaveCSS("object-fit", "cover");
    // The photo loads, and the band has no AI line of its own (the footer's line is the site's, FE-94).
    await expect
        .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
        .toBeGreaterThan(0);
    await expect(figure.locator("figcaption")).toHaveCount(0);
});

test("L-23, L-25: Questions has five items with a plus or minus sign and no browser triangle", async ({
    page,
}) => {
    await page.goto("/");
    const section = page.locator("section", {
        has: page.getByRole("heading", { name: "Questions", exact: true }),
    });
    const items = section.locator("details");
    await expect(items).toHaveCount(5);
    for (const summary of await items.locator("summary").all()) {
        expect(await summary.evaluate((el) => getComputedStyle(el).listStyleType)).toBe("none");
        expect(await summary.evaluate((el) => getComputedStyle(el, "::marker").content)).not.toBe(
            '"▶"',
        );
        expect(
            await summary.evaluate((el) => el.getBoundingClientRect().height),
        ).toBeGreaterThanOrEqual(56);
    }
    // A closed item shows "+", an open one "−", and choosing the question flips it.
    const second = items.nth(1);
    await expect(second.locator("summary [aria-hidden=true] span:visible")).toHaveText("+");
    await second.locator("summary").click();
    await expect(second.locator("summary [aria-hidden=true] span:visible")).toHaveText("−");
});

test("L-24: the kitchen photo is beside the questions from 768 px and hidden on a phone", async ({
    page,
}) => {
    await page.goto("/");
    const figure = page
        .locator("section", { has: page.getByRole("heading", { name: "Questions", exact: true }) })
        .locator("figure");
    if (width(page) < 768) {
        await expect(figure).toBeHidden();
        return;
    }
    await figure.scrollIntoViewIfNeeded();
    await expect(figure).toBeVisible();
    expect(await figure.evaluate((el) => el.getBoundingClientRect().height)).toBe(300);
    expect(await figure.evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe("16px");
    expect(await figure.getByRole("img").getAttribute("alt")).toMatch(/^Illustrative photo: /);
    await expect
        .poll(() => figure.getByRole("img").evaluate((el: HTMLImageElement) => el.naturalWidth))
        .toBeGreaterThan(0);
});

test("L-26: the bands run page, cream, page, page, cream, and the first sits on the page colour", async ({
    page,
}) => {
    await page.goto("/");
    const bands = page.locator("main > [data-band]");
    await expect(bands).toHaveCount(5);
    expect(await bands.evaluateAll((els) => els.map((el) => el.getAttribute("data-band")))).toEqual(
        ["page", "cream", "page", "page", "cream"],
    );
    const cream = (await isDark(page)) ? "rgb(17, 22, 29)" : "rgb(244, 241, 234)";
    const backgrounds = await bands.evaluateAll((els) =>
        els.map((el) => getComputedStyle(el).backgroundColor),
    );
    expect(backgrounds[1]).toBe(cream);
    expect(backgrounds[4]).toBe(cream);
    // The page bands paint nothing of their own: the shell's page colour shows through.
    for (const i of [0, 2, 3]) expect(backgrounds[i]).toBe("rgba(0, 0, 0, 0)");
    // Data from sits in the first band, under the hero.
    await expect(bands.first().getByText("DATA FROM")).toBeVisible();
    await expect(bands.first().getByRole("heading", { level: 1 })).toBeVisible();
});

for (const size of [768, 1024]) {
    test(`Review Focus 5: no sideways scroll at ${size} px, and with Larger text`, async ({
        page,
    }) => {
        await page.setViewportSize({ width: size, height: 900 });
        await page.goto("/");
        const overflow = () =>
            page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(await overflow()).toBeLessThanOrEqual(0);
        await chooseLarger(page);
        expect(await overflow()).toBeLessThanOrEqual(0);
        // Larger text must not cut a card's words: nothing inside a source card is wider than the card.
        const cut = await dataFrom(page)
            .getByRole("listitem")
            .evaluateAll(
                (items) => items.filter((el) => el.scrollWidth > el.clientWidth + 1).length,
            );
        expect(cut).toBe(0);
    });
}
