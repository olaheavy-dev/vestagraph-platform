import { expect, type Locator, type Page } from "@playwright/test";
import { Then, When } from "../support/fixtures";

// The landing page's showcase: the Schools card and How to read a result (LAND-09, 13).

// The showcase's heading is the founder's "Every fact comes with its context" (W5-1); the specifications name the section "How to read a
// result", which the v2 design (12 Dec 2026) writes as the sentence under that heading instead of an uppercase eyebrow. So a section is
// found by its heading, or by the section that holds a sentence starting with its name.
function sectionNamed(page: Page, name: string): Locator {
    if (name === "How to read a result")
        return page.locator("section[aria-labelledby=how-to-read]");
    return page.locator("section", { has: page.getByRole("heading", { name }) });
}

// The specifications write straight apostrophes; the page has curly ones (LW-11).
const plain = (text: string) => text.replaceAll("’", "'");

// LAND-09
Then(
    /^the Schools card in "([^"]+)" is labelled "([^"]+)"$/,
    async ({ page }, section: string, label: string) => {
        const card = sectionNamed(page, section).getByRole("article", { name: /schools/i });
        await expect(card.getByText(label, { exact: true })).toBeVisible();
    },
);

// LAND-13
When(/^the user views "([^"]+)"$/, async ({ page }, name: string) => {
    await page.goto("/");
    await sectionNamed(page, name).scrollIntoViewIfNeeded();
});

Then(
    /^the sample card carries no "How we got this" row, and callout 4 reads "([^"]+)" with "([^"]+)"$/,
    async ({ page }, title: string, text: string) => {
        const section = sectionNamed(page, "How to read a result");
        const card = section.getByRole("article", { name: /schools/i });
        await expect(card.getByText(/how we got this/i)).toHaveCount(0);
        const callout = section.getByRole("listitem").filter({ hasText: title });
        await expect(callout).toHaveCount(1);
        expect(plain((await callout.textContent()) ?? "")).toContain(plain(text));
    },
);

// LAND-13 (12 Dec 2026, #581): the sentence under the heading replaces the old eyebrow. The founder chose its wording (FE-112 copy review).
Then(/^the line under the heading reads "([^"]+)"$/, async ({ page }, line: string) => {
    const section = sectionNamed(page, "How to read a result");
    await expect(section.getByText(line, { exact: true })).toBeVisible();
});
