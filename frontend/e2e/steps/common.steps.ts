import { expect } from "@playwright/test";
import { checkPage } from "../support/a11y";
import { Given, Then, When } from "../support/fixtures";

// Steps shared by the shell's scenarios. Every "on the ... page" step ends with checkPage, so each page a scenario
// opens is checked with axe, target sizes, the skip link and sideways scroll in the project's theme and width.

Given("the user is on the landing page", async ({ page, theme, width }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await checkPage(page, { theme, width });
});

When("the user reaches the footer", async ({ page }) => {
    const footer = page.getByRole("contentinfo");
    await footer.scrollIntoViewIfNeeded();
    await expect(footer).toBeVisible();
});

// LAND-25. The pages themselves are built by later tasks, so this step checks where each footer link points
// (its address), not the page it opens.
Then(
    /^"([^"]+)" opens "([^"]+)" \([A-Z0-9-]+\), "([^"]+)" opens "([^"]+)" \([A-Z0-9-]+\) and "([^"]+)" opens "([^"]+)" \([A-Z0-9-]+\)$/,
    async ({ page }, l1: string, h1: string, l2: string, h2: string, l3: string, h3: string) => {
        for (const [name, href] of [
            [l1, h1],
            [l2, h2],
            [l3, h3],
        ] as const) {
            const link = page.getByRole("contentinfo").getByRole("link", { name, exact: true });
            await expect(link, `footer link "${name}"`).toHaveAttribute("href", href);
        }
    },
);

Then("the links carry no postcode, no search text and no certificate number", async ({ page }) => {
    const hrefs = await page
        .getByRole("contentinfo")
        .getByRole("link")
        .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));
    expect(hrefs.length).toBeGreaterThan(0);
    // A plain path: no query string, no fragment, no digits or capitals that could be a postcode or certificate number.
    for (const href of hrefs) expect(href, href).toMatch(/^\/[a-z-]+$/);
});
