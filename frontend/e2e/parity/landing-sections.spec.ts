import { expect, test, type Page } from "@playwright/test";
import { radioBox } from "../support/radio";

// Parity for the landing's sections (Task 5, review IDs L-7 to L-14, L-23 to L-26, Review Focus 5), rewritten on 12 Dec 2026 for the
// approved v2 design (docs/reviews/2026-12-11-landing-page-review.md; founder decision FE-111; issue #581): computed values measured in
// the browser. Run once per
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

test("L-9: the source ledger sits in 3 columns from 1280, 1 at 390, with no card corners and 12 rows", async ({
    page,
}) => {
    await page.goto("/");
    const list = dataFrom(page).getByRole("list");
    const columns = await list.evaluate(
        (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
    );
    expect(columns).toBe(width(page) >= 1280 ? 3 : width(page) >= 768 ? 2 : 1);
    // No card shell: a row has no corner radius, no shadow and no background of its own.
    const row = dataFrom(page).getByRole("listitem").first();
    const look = await row.evaluate((el) => {
        const cs = getComputedStyle(el);
        return { radius: cs.borderTopLeftRadius, shadow: cs.boxShadow, back: cs.backgroundColor };
    });
    expect(look.radius).toBe("0px");
    expect(look.shadow).toBe("none");
    expect(look.back).toBe("rgba(0, 0, 0, 0)");
    // 12 rows (Natural England left with green space, DA-58), none hidden or cut off, and one link in the section.
    await expect(dataFrom(page).getByRole("listitem")).toHaveCount(12);
    await expect(dataFrom(page).getByRole("link")).toHaveCount(1);
});

test("L-12: a step's number is 28 px in slate and the step has no card border", async ({
    page,
}) => {
    await page.goto("/");
    const step = page
        .locator("ol", { has: page.getByText("Type a postcode or town") })
        .locator("> li");
    // Two steps since 20 Dec 2026: step 3, the print step, is hidden until printing is built (0071, FE-99).
    await expect(step).toHaveCount(2);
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
    for (const li of await step.all()) await expect(li.locator("svg[role=img]")).toHaveCount(1);
});

test("L-13: three surfaces, not stripes: forest hero, warm paper, linen or slate showcase (review colours)", async ({
    page,
}) => {
    await page.goto("/");
    const dark = await isDark(page);
    const back = (selector: string) =>
        page
            .locator(selector)
            .first()
            .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(await back(".land-hero")).toBe(dark ? "rgb(12, 33, 28)" : "rgb(16, 50, 41)");
    expect(await back("[data-surface=paper]")).toBe(
        dark ? "rgb(13, 17, 23)" : "rgb(250, 248, 242)",
    );
    expect(await back("[data-surface=showcase]")).toBe(
        dark ? "rgb(18, 25, 34)" : "rgb(241, 237, 227)",
    );
    // The old cream bands and their stripes are gone.
    await expect(page.locator("[data-band]")).toHaveCount(0);
    await expect(
        page.locator("[data-surface=paper]").first().getByRole("heading", {
            name: "How it works",
            exact: true,
        }),
    ).toBeVisible();
});

test("L-26: the surfaces run hero, paper, showcase, paper, and the sections keep the review's order", async ({
    page,
}) => {
    await page.goto("/");
    const order = await page.evaluate(() => {
        const root = document.querySelector("[data-landing]")!;
        return [...root.children].map(
            (el) => (el.matches(".land-hero") ? "hero" : el.getAttribute("data-surface")) ?? "?",
        );
    });
    expect(order).toEqual(["hero", "paper", "showcase", "paper"]);
    const headings = await page.locator("main h2").allTextContents();
    expect(headings.filter((h) => h !== "Remember postcodes on this device")).toEqual([
        "Every fact comes with its context",
        "Official and open sources, named on every fact",
        "How it works",
        "Use Vestagraph in ChatGPT or Claude",
        "Found a home you like?",
        "Questions",
    ]);
    // The uppercase eyebrows of the old design are gone.
    for (const eyebrow of [
        "HOW TO READ A RESULT",
        "DATA FROM",
        "IN YOUR OWN ASSISTANT",
        "COMING NEXT · NOT AVAILABLE YET",
    ])
        await expect(page.getByText(eyebrow, { exact: true })).toHaveCount(0);
});

test("L-park: the park bench is in 5 of 12 columns beside the steps from 1280, and inside step 2 below that", async ({
    page,
}) => {
    await page.goto("/");
    const steps = page.locator("ol", { has: page.getByText("Type a postcode or town") });
    const parks = page.locator("figure img[src*=park-bench]");
    await expect(parks).toHaveCount(2);
    const inStep = steps.locator("> li").nth(1).locator("figure");
    const beside = page.locator("section[aria-labelledby=how-it-works] > div > div > figure");
    if (width(page) >= 1280) {
        await expect(beside).toBeVisible();
        await expect(inStep).toBeHidden();
        const [list, photo] = [(await steps.boundingBox())!, (await beside.boundingBox())!];
        expect(photo.x).toBeGreaterThanOrEqual(list.x + list.width);
        // 7 and 5 of 12 columns, with a 48 px gap: 1120 wide (the 1200 px rail, FE-120; 1152 before 14 Dec 2026) gives 7/12 and
        // 5/12 of (1120 - 11 gaps) plus their own gaps, so the photo is about 439 px.
        expect(Math.round(photo.width)).toBeGreaterThan(430);
        expect(Math.round(photo.width)).toBeLessThan(500);
    } else {
        await expect(beside).toBeHidden();
        await inStep.scrollIntoViewIfNeeded();
        await expect(inStep).toBeVisible();
        const text = (await inStep.locator("xpath=..").boundingBox())!;
        const photo = (await inStep.boundingBox())!;
        expect(photo.y).toBeGreaterThan(text.y);
        expect(Math.abs(photo.width - text.width)).toBeLessThan(2);
    }
    for (const img of await parks.all())
        expect(await img.getAttribute("alt")).toMatch(/^Illustrative photo: /);
});

test("L-14: the street photo is 440 px high with 24 px corners (260 and 16 on a phone) and says it is illustrative", async ({
    page,
}) => {
    await page.goto("/");
    // The street is the last photo of How it works, a full-width band directly below the steps.
    const figure = page.locator("section[aria-labelledby=how-it-works] figure").last();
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

test("L-24: the kitchen photo is beside the questions from 768 px and above them on a phone", async ({
    page,
}) => {
    await page.goto("/");
    const section = page.locator("section", {
        has: page.getByRole("heading", { name: "Questions", exact: true }),
    });
    const figure = section.locator("figure");
    await figure.scrollIntoViewIfNeeded();
    await expect(figure).toBeVisible();
    const phone = width(page) < 768;
    expect(await figure.evaluate((el) => el.getBoundingClientRect().height)).toBe(
        phone ? 220 : 300,
    );
    expect(await figure.evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe("16px");
    expect(await figure.getByRole("img").getAttribute("alt")).toMatch(/^Illustrative photo: /);
    await expect
        .poll(() => figure.getByRole("img").evaluate((el: HTMLImageElement) => el.naturalWidth))
        .toBeGreaterThan(0);
    // Above the first question on a phone, beside the list otherwise.
    const [photo, first] = [
        (await figure.boundingBox())!,
        (await section.locator("details").first().boundingBox())!,
    ];
    if (phone) expect(photo.y + photo.height).toBeLessThanOrEqual(first.y + 1);
    else expect(photo.x + photo.width).toBeLessThanOrEqual(first.x + 1);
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
