import { expect } from "@playwright/test";
import { Then, When } from "../support/fixtures";

// The landing page's showcase: the Schools card and How to read a result (LAND-09, 13).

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
