import { expect, type Page, type Request } from "@playwright/test";
import { Given, Then, When } from "../support/fixtures";
import { expectNoVerdictWords } from "../support/verdict-words";

// The landing page's own scenarios: the search box (LAND-01 to LAND-04). Page-wide checks run once per page in pages.spec.ts.

const BOX = "Postcode, town or city";
// Wide enough for the desktop board (the `md` breakpoint, 768 px).
const DESKTOP_MIN = 768;

// Requests made after the postcode was typed, per page, for the "never in a request" check (Review Focus 1 and 2).
const requestsAfterTyping = new WeakMap<Page, Request[]>();

Given("the user is not signed in", async () => {
    // The pilot has no sign-in, so a visitor is never signed in; nothing to set up.
});

When("the user opens the landing page", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
});

// LAND-01
Then(
    /^the first action is a field with a persistent "([^"]+)" label, the placeholder "([^"]+)" meeting 4\.5:1 contrast, no example hint under it, and a "([^"]+)" button$/,
    async ({ page }, label: string, placeholder: string, button: string) => {
        const field = page.getByLabel(label, { exact: true });
        await expect(field).toBeVisible();
        await expect(field).toHaveAttribute("placeholder", placeholder);
        // The first control in the page's main content is the box.
        const firstControl = await page
            .locator("main")
            .locator("a[href], button, input, select, textarea, [tabindex]:not([tabindex='-1'])")
            .first()
            .getAttribute("id");
        expect(firstControl).toBe(await field.getAttribute("id"));
        await expect(page.getByRole("button", { name: button, exact: true })).toBeVisible();
        // No example hint: the form holds only the label, the field and the button.
        const formText = (await page.locator("form", { has: field }).innerText()).replace(
            /\s+/g,
            " ",
        );
        expect(formText).toBe(`${label} ${button}`);
        // The placeholder's colour against the field's background, as the browser paints them (any CSS colour, via a canvas).
        const ratio = await field.evaluate((input) => {
            const toRgb = (css: string): [number, number, number] => {
                const context = document.createElement("canvas").getContext("2d");
                if (!context) throw new Error("No canvas");
                context.fillStyle = "#000";
                context.fillStyle = css;
                context.fillRect(0, 0, 1, 1);
                const [r = 0, g = 0, b = 0] = context.getImageData(0, 0, 1, 1).data;
                return [r, g, b];
            };
            const luminance = ([r, g, b]: [number, number, number]) => {
                const lin = (v: number) => {
                    const c = v / 255;
                    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
                };
                return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
            };
            const text = luminance(toRgb(getComputedStyle(input, "::placeholder").color));
            const back = luminance(toRgb(getComputedStyle(input).backgroundColor));
            return (Math.max(text, back) + 0.05) / (Math.min(text, back) + 0.05);
        });
        expect(ratio, "placeholder contrast").toBeGreaterThanOrEqual(4.5);
    },
);

// LAND-02
Then(
    /^"([^"]+)" is shown under the search box, and on desktop it continues "([^"]+)"$/,
    async ({ page, width }, first: string, second: string) => {
        const field = page.getByLabel(BOX, { exact: true });
        const line = page.locator("main p", { hasText: first });
        await expect(line).toBeVisible();
        const [fieldBox, lineBox] = [await field.boundingBox(), await line.boundingBox()];
        expect(lineBox?.y ?? 0, "under the box").toBeGreaterThan(
            (fieldBox?.y ?? 0) + (fieldBox?.height ?? 0),
        );
        const continuation = line.getByText(second);
        if (width >= DESKTOP_MIN) await expect(continuation).toBeVisible();
        else await expect(continuation).toBeHidden();
    },
);

// LAND-03
When("the user checks a complete postcode", async ({ page }) => {
    const seen: Request[] = [];
    requestsAfterTyping.set(page, seen);
    const field = page.getByLabel(BOX, { exact: true });
    // Listen before typing, so a request sent while the text is typed is caught too; the page itself was loaded already.
    page.on("request", (request) => seen.push(request));
    await field.fill(" nb1  4xy ");
    await field.press("Enter");
    await page.waitForURL(/\/area#postcode=/);
});

Then(
    /^Check an area opens with the postcode after "#postcode=", and the query string holds no postcode$/,
    async ({ page }) => {
        const url = new URL(page.url());
        expect(url.pathname).toBe("/area");
        expect(url.hash).toBe("#postcode=NB1%204XY");
        expect(url.search).toBe("");
        await expect(page.getByText("NB1 4XY")).toBeVisible();
        // The fragment never reaches a server: no request after typing holds the postcode, in either case.
        // The URL, the body and every header (the Referer among them) are checked.
        for (const request of requestsAfterTyping.get(page) ?? []) {
            const sent = `${request.url()} ${request.postData() ?? ""} ${JSON.stringify(await request.allHeaders())}`;
            expect(sent, request.url()).not.toMatch(/4XY|4xy/);
        }
    },
);

// LAND-04
When(/^the user chooses "([^"]+)"$/, async ({ page }, name: string) => {
    await page.getByRole("link", { name, exact: true }).click();
});

Then(
    /^Check an area opens on the sample postcode, labelled "([^"]+)"$/,
    async ({ page }, label: string) => {
        await expect(page).toHaveURL(/\/area#sample$/);
        await expect(page.getByText(label, { exact: true })).toBeVisible();
    },
);

// LAND-05
Then(
    /^the cost estimate, compare, and tracking questions and answers per home appear only in a "([^"]+)" panel labelled "([^"]+)", with no active control$/,
    async ({ page }, title: string, label: string) => {
        const panel = page.locator("section", {
            has: page.getByRole("heading", { name: new RegExp(`^${title}`) }),
        });
        await expect(panel).toBeVisible();
        await expect(panel.getByText(label).first()).toBeVisible();
        for (const item of [
            "Cost estimate",
            "Compare",
            "Tracking questions and answers per home",
        ]) {
            await expect(panel.getByText(item, { exact: true })).toBeVisible();
        }
        await expect(panel.locator("a, button, input, select, textarea, [tabindex]")).toHaveCount(
            0,
        );
        // Those words appear nowhere else as a control: no button or link anywhere offers them.
        await expect(
            page.getByRole("button", { name: /cost estimate|compare|track/i }),
        ).toHaveCount(0);
        await expect(page.getByRole("link", { name: /cost estimate|^compare|track/i })).toHaveCount(
            0,
        );
    },
);

// LAND-08
Then(
    /^each "Data from" card shows a source's name and what it covers, with no logo and no "can't tell you" line, and links to About the data, where the source's limits are$/,
    async ({ page }) => {
        const section = page.locator("section", {
            has: page.getByRole("heading", { name: "Data from" }),
        });
        const cards = section.getByRole("listitem");
        // Exactly the 13 sources of the information architecture, in order; the words on what a source covers
        // (written out here, not read from the page's own list) are on every card that has them.
        const expected: readonly [string, string?][] = [
            ["Environment Agency", "Flood risk by postcode"],
            ["police.uk"],
            ["HM Land Registry"],
            ["Department for Education"],
            ["Ofsted"],
            ["NaPTAN"],
            ["OpenStreetMap"],
            ["Ofcom"],
            ["Planning Data"],
            ["MHCLG", "Neighbourhood deprivation rank, English Indices of Deprivation 2025"],
            ["Department for Transport", "Transport connectivity"],
            ["Natural England", "Access to green space"],
            ["Office for National Statistics", "Housing affordability by council"],
        ];
        await expect(cards).toHaveCount(13);
        for (const [index, [name, covers]] of expected.entries()) {
            const card = cards.nth(index);
            await expect(card).toContainText(name);
            if (covers) await expect(card).toContainText(covers);
        }
        for (const card of await cards.all()) {
            await expect(card.locator("img, svg, picture")).toHaveCount(0);
            await expect(card.getByRole("link")).toHaveAttribute("href", "/about-the-data");
            await expect(card).not.toContainText(/can.t tell you/i);
        }
        // The Flood risk source shows its words on what it covers beside its name (the first card; five sources have such words).
        await expect(section.getByRole("listitem").first()).toContainText("Flood risk by postcode");
    },
);

// LAND-09
Then(
    /^the Schools card in "([^"]+)" is labelled "([^"]+)"$/,
    async ({ page }, section: string, label: string) => {
        const card = page
            .locator("section", { has: page.getByRole("heading", { name: section }) })
            .getByRole("article", { name: /schools/i });
        await expect(card.getByText(label, { exact: true })).toBeVisible();
    },
);

// LAND-10 (the check itself is shared with HOW-10)
Then(
    /^no text calls an area or a home "safe", "verified" or "approved" \(AGENTS\.md rule 4\)$/,
    async ({ page }) => {
        await expectNoVerdictWords(page);
    },
);

// LAND-13
When(/^the user views "([^"]+)"$/, async ({ page }, name: string) => {
    await page.goto("/");
    await page.getByRole("heading", { name }).scrollIntoViewIfNeeded();
});

Then(
    /^the sample card carries no "How we got this" row, and callout 4 reads "([^"]+)" with "([^"]+)"$/,
    async ({ page }, title: string, text: string) => {
        const section = page.locator("section", {
            has: page.getByRole("heading", { name: "How to read a result" }),
        });
        const card = section.getByRole("article", { name: /schools/i });
        await expect(card.getByText(/how we got this/i)).toHaveCount(0);
        const callout = section.getByRole("listitem").filter({ hasText: title });
        await expect(callout).toContainText(text);
    },
);

// LAND-18 and LAND-26
When(/^the user reads "([^"]+)"(?: \([A-Z]+-\d+\))?$/, async ({ page }, name: string) => {
    // The How it works and Privacy notice scenarios (HOW-03, PRIV-04 and others) read a section of the page they already opened.
    if (!["/how-it-works", "/privacy"].includes(new URL(page.url()).pathname)) await page.goto("/");
    await page.getByRole("heading", { name, exact: true }).scrollIntoViewIfNeeded();
});

Then(
    /^step 1 is titled "([^"]+)" with "([^"]+)"$/,
    async ({ page }, title: string, text: string) => {
        const steps = howItWorks(page).getByRole("listitem");
        await expect(steps.nth(0)).toContainText(title);
        await expect(steps.nth(0)).toContainText(text);
    },
);

Then(/^step 2, "([^"]+)", reads "([^"]+)"$/, async ({ page }, title: string, text: string) => {
    const step = howItWorks(page).getByRole("listitem").nth(1);
    await expect(step).toContainText(title);
    await expect(step).toContainText(text);
});

Then(
    /^it offers a link "([^"]+)" \(proposed wording\) that opens "([^"]+)" \([A-Z]+-\d+\)$/,
    async ({ page }, name: string, href: string) => {
        await expect(howItWorks(page).getByRole("link", { name, exact: true })).toHaveAttribute(
            "href",
            href,
        );
    },
);

Then("the link carries no postcode or search text", async ({ page }) => {
    const hrefs = await howItWorks(page)
        .getByRole("link")
        .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) expect(href, href).toMatch(/^\/[a-z-]+$/);
});

// LAND-19
When(/^the user opens "([^"]+)" in Questions$/, async ({ page }, question: string) => {
    await page.goto("/");
    await page.getByText(question, { exact: true }).click();
});

Then(/^it reads "([^"]+)"$/, async ({ page }, answer: string) => {
    await expect(page.getByText(answer, { exact: true })).toBeVisible();
});

function howItWorks(page: Page) {
    return page.locator("section", {
        has: page.getByRole("heading", { name: "How it works", exact: true }),
    });
}
