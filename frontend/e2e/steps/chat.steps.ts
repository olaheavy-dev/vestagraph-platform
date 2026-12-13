import { expect } from "@playwright/test";
import { Given, Then, When } from "../support/fixtures";

// The chat page (#600). Only the scenarios that need no chat server run here: the server (the AI gateway, the bot check and the
// limiter; decisions 0063, 0064) is not built, and the other @ui scenarios need it with its fake AI provider. "the page has loaded"
// is the shared step in area-check.steps.ts.

// WCHAT-118.
Given("a visitor has JavaScript turned off", async ({ noScriptPage }) => {
    expect(noScriptPage).toBeTruthy();
});

When("the visitor opens the chat page", async ({ noScriptPage }) => {
    await noScriptPage.goto("/chat");
});

Then(
    /^the page says "([^"]+)" and links back with "([^"]+)", which works as before \(approved by the founder, 21 Nov 2026: "Approve as drafted \(Recommended\)"\)$/,
    async ({ noScriptPage }, says: string, back: string) => {
        // Playwright's text and role search skips <noscript>, so the notice is found by its class (with scripts off its words are
        // ordinary page content).
        const notice = noScriptPage.locator(".chat-notice");
        await expect(notice).toBeVisible();
        await expect(notice).toContainText(says);
        const link = notice.locator("a");
        await expect(link).toHaveText(back);
        await expect(link).toHaveAttribute("href", "/area");
        await link.click();
        await expect(noScriptPage).toHaveURL(/\/area$/);
        await expect(noScriptPage.getByRole("heading", { level: 1 })).toHaveCount(1);
    },
);

// WCHAT-162.
Given("a visitor arrives on the chat page by keyboard", async ({ page }) => {
    await page.goto("/chat");
});

Then("focus is on the card's heading, and a screen reader reads it first", async ({ page }) => {
    const card = page.locator(".chat-card");
    const heading = card.getByRole("heading", { level: 2 });
    await expect(heading).toBeFocused();
    await expect(heading).toHaveText(/Ask about/);
    await expect(card).toHaveAttribute("aria-labelledby", (await heading.getAttribute("id")) ?? "");
});

// WCHAT-164. With the chat's server not built only the consent card can be open, so the step uses the card. Its When is the shared
// step `the visitor chooses "…"` (recent-postcodes.steps.ts), which calls support/chat.ts on the chat page.
Given("a visitor has the consent card open, or a conversation", async ({ page }) => {
    await page.goto("/chat");
    await expect(page.locator(".chat-card")).toBeVisible();
});

Then(
    /^it opens in a new tab and its accessible name says so \("([^"]+)"\), while the visible text is "([^"]+)" \(approved by the founder, 21 Nov 2026: "Approve \(Recommended\)"\), and the first tab's card or conversation is as it was$/,
    async ({ page }, name: string, visible: string) => {
        const links = page.getByRole("link", { name });
        await expect(links.first()).toBeVisible();
        for (const link of await links.all()) {
            await expect(link).toHaveAttribute("target", "_blank");
            await expect(link).toHaveText(visible);
        }
        await expect(page.locator(".chat-card")).toBeVisible();
        await expect(page.getByRole("button", { name: "Agree and start chat" })).toBeVisible();
    },
);
