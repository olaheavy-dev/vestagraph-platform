import { expect, type Page } from "@playwright/test";
import { Then, When } from "../support/fixtures";
import { expectNoVerdictWords } from "../support/verdict-words";

// The landing page's sections: LAND-05, 08, 10, 18, 19, 25 and 26.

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

// LAND-10 (the check itself is shared with HOW-10)
Then(
    /^no text calls an area or a home "safe", "verified" or "approved" \(AGENTS\.md rule 4\)$/,
    async ({ page }) => {
        await expectNoVerdictWords(page);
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
