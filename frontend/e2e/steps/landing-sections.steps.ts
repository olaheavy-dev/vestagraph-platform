import { expect, type Page } from "@playwright/test";
import { Then, When } from "../support/fixtures";
import { HOWTO_PATH, isHowtoPart, openPart } from "../support/howto";
import { openSection } from "../support/privacy-rows";
import { expectNoVerdictWords } from "../support/verdict-words";

// The landing page's sections: LAND-05, 08, 10, 18, 19, 25 and 26.

// LAND-05
Then(
    /^the cost estimate, compare and tracking questions appear only in the "([^"]+)" row headed "([^"]+)", described in one sentence \("([^"]+)"\), with no active control$/,
    async ({ page }, eyebrow: string, heading: string, sentence: string) => {
        // The row carries its status mark, "Coming next — not available yet", under its heading (W5-2; v2 review, 12 Dec 2026).
        const panel = page.locator("section", {
            has: page.getByRole("heading", { name: heading }),
        });
        await expect(panel).toBeVisible();
        await expect(panel.getByText(new RegExp(`^${eyebrow}$`, "i"))).toBeVisible();
        // The three features are named in one sentence (the founder's words, W5-2), not as a list.
        await expect(panel.getByText(sentence, { exact: true })).toBeVisible();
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
    /^each row of the sources ledger shows a source's name and what it covers, with no logo and no "can't tell you" line, and the section has one link to About the data, where the sources' limits are$/,
    async ({ page }) => {
        // The section's heading is the board's "Official and open sources, named on every fact"; the uppercase eyebrow is gone (v2 review).
        const section = page.locator("section", {
            has: page.getByRole("heading", {
                name: "Official and open sources, named on every fact",
            }),
        });
        await expect(section.getByText("DATA FROM", { exact: true })).toHaveCount(0);
        const cards = section.getByRole("listitem");
        // Exactly the 13 sources of the information architecture, in order, with the founder's words on what each covers
        // (W4-1; written out here, not read from the page's own list).
        const expected: readonly [string, string][] = [
            ["Environment Agency", "Flood risk by postcode"],
            ["police.uk", "Recorded crime"],
            ["HM Land Registry", "Sold prices"],
            ["Department for Education", "Schools"],
            ["Ofsted", "School inspections"],
            ["NaPTAN", "Transport stops"],
            ["OpenStreetMap", "Shops, parks, health and places of worship"],
            ["Ofcom", "Broadband"],
            ["Planning Data", "Planning applications"],
            ["MHCLG", "Official deprivation measures (English Indices of Deprivation 2025)"],
            ["Department for Transport", "Transport connectivity"],
            ["Natural England", "Access to green space"],
            ["Office for National Statistics", "Housing affordability by council"],
        ];
        await expect(cards).toHaveCount(13);
        for (const [index, [name, covers]] of expected.entries()) {
            const card = cards.nth(index);
            await expect(card).toContainText(name);
            await expect(card).toContainText(covers);
        }
        for (const card of await cards.all()) {
            // A line icon in a tile is not a logo: no picture of any kind.
            await expect(card.locator("img, picture")).toHaveCount(0);
            // One link for the whole ledger: a row repeats nothing in the tab order.
            await expect(card.getByRole("link")).toHaveCount(0);
            await expect(card).not.toContainText(/can.t tell you/i);
        }
        await expect(section.getByRole("link")).toHaveCount(1);
        await expect(
            section.getByRole("link", { name: "About the data: dates, coverage and limits" }),
        ).toHaveAttribute("href", "/about-the-data");
    },
);

// LAND-32 (12 Dec 2026, #581) is @withdrawn since 20 Dec 2026 (0071: step 3 is hidden until printing is built), so no run uses this step;
// it stays for when the scenario returns with the step.
Then(
    /^step 3, "([^"]+)", carries the mark "([^"]+)" and reads "([^"]+)"$/,
    async ({ page }, title: string, mark: string, text: string) => {
        const step = howItWorks(page).getByRole("listitem").nth(2);
        await expect(step).toContainText(title);
        await expect(step.getByText(mark, { exact: true })).toBeVisible();
        await expect(step).toContainText(text);
    },
);

// LAND-10 (the check itself is shared with HOW-10)
Then(
    /^no text calls an area or a home "safe", "verified" or "approved" \(AGENTS\.md rule 4\)$/,
    async ({ page }) => {
        await expectNoVerdictWords(page);
    },
);

// LAND-18 and LAND-26 (the two steps shown; the board's step 3, "Print or save it", is hidden, 0071)
When(/^the user reads "([^"]+)"(?: \([A-Z]+-\d+\))?$/, async ({ page }, name: string) => {
    // Use in ChatGPT or Claude (HOWTO-03 and others) keeps its parts in tabs and closed disclosures, so the part is opened first (#603).
    if (new URL(page.url()).pathname === HOWTO_PATH && isHowtoPart(name)) {
        await openPart(page, name);
        return;
    }
    // The How it works and Privacy notice scenarios (HOW-03, PRIV-04 and others) read a section of the page they already opened.
    const path = new URL(page.url()).pathname;
    if (!["/how-it-works", "/privacy"].includes(path)) await page.goto("/");
    await page.getByRole("heading", { name, exact: true }).scrollIntoViewIfNeeded();
    // The Privacy notice's sections 03 to 09 are closed rows (#605): the reader opens the row to read it.
    if (path === "/privacy") await openSection(page, name);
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
    // The board draws two items open; this opens the question only if it is closed.
    const item = page.locator("details", { has: page.getByText(question, { exact: true }) });
    if ((await item.getAttribute("open")) === null) {
        await page.getByText(question, { exact: true }).click();
    }
    await expect(item).toHaveAttribute("open", "");
});

Then(/^it reads "([^"]+)"$/, async ({ page }, answer: string) => {
    await expect(page.getByText(answer, { exact: true })).toBeVisible();
});

function howItWorks(page: Page) {
    return page.locator("section", {
        has: page.getByRole("heading", { name: "How it works", exact: true }),
    });
}
