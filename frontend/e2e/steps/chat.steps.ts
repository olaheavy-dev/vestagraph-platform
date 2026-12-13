import { expect } from "@playwright/test";
import { Given, Then, When } from "../support/fixtures";

// The chat page (#600). Only the scenario that needs no chat server runs here: the server (the AI gateway, the bot check and the
// limiter; decisions 0063, 0064) is not built, so the page opens on "Chat unavailable right now", and the other @ui scenarios need
// the server with its fake AI provider. The consent card's scenarios (WCHAT-112 to WCHAT-117, WCHAT-162 to WCHAT-164) are covered
// by Vitest with a stand-in service until then.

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
        // The card and the box can do nothing without scripts, so they are not shown (review P2-2).
        await expect(
            noScriptPage.getByRole("button", { name: "Agree and start chat" }),
        ).toHaveCount(0);
        await expect(noScriptPage.locator(".chat-dock")).toBeHidden();
        // "Back to the area check" shows once: the pause card's own link is hidden (visual review P3-4).
        await expect(noScriptPage.locator(".chat-pause-back")).toBeHidden();
        await link.click();
        await expect(noScriptPage).toHaveURL(/\/area$/);
        await expect(noScriptPage.getByRole("heading", { level: 1 })).toHaveCount(1);
    },
);
