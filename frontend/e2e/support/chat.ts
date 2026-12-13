import { expect, type Page } from "@playwright/test";

/**
 * WCHAT-164: chooses the chat page's first "Privacy notice" link, checks that it opened /privacy in a new tab, and closes that tab.
 * Called from the shared step `the visitor chooses "…"` (recent-postcodes.steps.ts) when the page is the chat.
 */
export async function choosePrivacyNotice(page: Page): Promise<void> {
    const [opened] = await Promise.all([
        page.context().waitForEvent("page"),
        page.getByRole("link", { name: "Privacy notice, opens in a new tab" }).first().click(),
    ]);
    await opened.waitForLoadState("domcontentloaded");
    expect(new URL(opened.url()).pathname).toBe("/privacy");
    await opened.close();
}
