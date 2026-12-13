import { expect, test, type Page } from "@playwright/test";

// The chat page, Sourced Split-Pane AI Workspace (#600): computed values and states measured in the browser against the approved
// review (docs/reviews/2026-12-12-chat-review.md). Run once per project: light and dark at 390 and 1440 px. The chat's server is
// not built, so the page here is what a visitor gets today: the consent card, and after the tap the "unavailable" pause card (the
// service fails closed). The opened conversation, its widgets and limits are covered by Vitest with a stand-in service
// (components/chat/ChatWorkspace.test.tsx).

const width = (page: Page) => page.viewportSize()!.width;
const isDark = (page: Page) =>
    page.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches);
const style = (page: Page, selector: string, property: string) =>
    page
        .locator(selector)
        .first()
        .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);

test.beforeEach(async ({ page }) => {
    await page.goto("/chat");
});

test("the topbar and the strip are Forest Atlas (#103229 light, #0C211C dark), with the AI badge and line", async ({
    page,
}) => {
    const forest = (await isDark(page)) ? "rgb(12, 33, 28)" : "rgb(16, 50, 41)";
    expect(await style(page, ".chat-topbar", "background-color")).toBe(forest);
    expect(await style(page, ".chat-strip", "background-color")).toBe(forest);
    const banner = page.getByRole("banner");
    await expect(banner.locator(".chat-ai-badge")).toHaveText("AI");
    await expect(banner).toContainText("Answers are written by AI from the sources below");
    await expect(banner.getByRole("link", { name: "Vestagraph home" })).toHaveAttribute(
        "href",
        "/",
    );
    await expect(banner.getByRole("button", { name: /Display/ })).toBeVisible();
    await expect(banner.getByRole("button", { name: /New chat/ })).toBeVisible();
    await expect(page.locator(".chat-strip")).toContainText(
        "Messages are kept 14 days to fix problems. Please don't share personal or health details.",
    );
});

test("there is no sidebar, no Main nav and no Menu button or drawer (WCHAT-01, WCHAT-03)", async ({
    page,
}) => {
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Menu" })).toHaveCount(0);
});

test("on arrival focus is on the consent card's heading and its approved words are shown (WCHAT-112, WCHAT-162)", async ({
    page,
}) => {
    const heading = page.getByRole("heading", { level: 2, name: /Ask about an area/ });
    await expect(heading).toBeFocused();
    const card = page.locator(".chat-card");
    await expect(card).toContainText(
        "Answers come from official sources, written by AI (Anthropic's Claude).",
    );
    await expect(card).toContainText("15 messages a day. A comparison uses up to 3.");
    await expect(card.getByText("In development")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Message" })).toBeDisabled();
    for (const start of [
        "Compare with another area",
        "What does flood data show?",
        "Summarise broadband & council tax",
    ]) {
        await expect(page.getByRole("button", { name: start })).toBeDisabled();
    }
    // The card's top rule is the forest, and the card sits on the warm paper.
    expect(await style(page, ".chat-card", "border-top-width")).toBe("4px");
    expect(await style(page, ".chat-app", "background-color")).toBe(
        (await isDark(page)) ? "rgb(13, 17, 23)" : "rgb(250, 248, 242)",
    );
});

test("each Privacy notice link opens in a new tab and says so in its name (WCHAT-164)", async ({
    page,
}) => {
    const links = page.getByRole("link", { name: "Privacy notice, opens in a new tab" });
    await expect(links).toHaveCount(2);
    for (const link of await links.all()) {
        await expect(link).toHaveAttribute("target", "_blank");
        await expect(link).toHaveAttribute("href", "/privacy");
        await expect(link).toHaveText("Privacy notice ↗");
    }
});

test("from 1024 px the area result is a labelled region on the quiet linen; below it, it is hidden", async ({
    page,
}) => {
    const side = page.getByRole("complementary", { name: "Area result" });
    if (width(page) >= 1024) {
        await expect(side).toBeVisible();
        await expect(side).toContainText("No area loaded yet");
        expect(await style(page, ".chat-side", "background-color")).toBe(
            (await isDark(page)) ? "rgb(18, 25, 34)" : "rgb(241, 237, 227)",
        );
        const main = (await page.locator(".chat-main").boundingBox())!;
        const panel = (await side.boundingBox())!;
        expect(panel.x).toBeGreaterThanOrEqual(main.x + main.width - 1);
    } else {
        await expect(side).toBeHidden();
    }
});

test("the tap fails closed while the server is not built: the unavailable line and the way back, nothing stored", async ({
    page,
}) => {
    await page.getByRole("button", { name: "Agree and start chat" }).click();
    const alert = page.getByRole("alert").filter({ hasText: "Chat unavailable right now" });
    await expect(alert).toBeVisible();
    await expect(alert).toContainText("The area check still works.");
    await expect(alert.getByRole("link", { name: "Back to the area check" })).toHaveAttribute(
        "href",
        "/area",
    );
    await expect(page.getByRole("textbox", { name: "Message" })).toBeDisabled();
    const stored = await page.evaluate(() => ({
        local: window.localStorage.length,
        session: window.sessionStorage.length,
        cookie: document.cookie,
        address: window.location.href,
    }));
    expect(stored.session).toBe(0);
    expect(stored.cookie).toBe("");
    expect(stored.address).toMatch(/\/chat$/);
    // The Display panel's own choice is the only thing a page may keep, and it holds nothing about the chat.
    const keys = await page.evaluate(() => Object.keys(window.localStorage));
    expect(keys.filter((key) => /chat|consent|postcode/i.test(key))).toEqual([]);
});

test("controls in the topbar and the composer are at least 44 px tall, and nothing scrolls sideways", async ({
    page,
}) => {
    for (const selector of [
        ".chat-topbar button",
        ".chat-composer button",
        ".chat-chip",
        ".chat-composer textarea",
    ]) {
        for (const control of await page.locator(selector).all()) {
            if (!(await control.isVisible())) continue;
            expect((await control.boundingBox())!.height, selector).toBeGreaterThanOrEqual(44);
        }
    }
    const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(sideways).toBeLessThanOrEqual(0);
    // Below 1024 px the disabled dock stays in the flow under the consent card, so it never covers the card's words.
    expect(await style(page, ".chat-dock", "position")).toBe(
        width(page) >= 1024 ? "sticky" : "static",
    );
    // The phone gutter (tokens.css --space-6): the card starts 16 px from the left edge below 768 px.
    if (width(page) < 768) {
        expect((await page.locator(".chat-card").boundingBox())!.x).toBe(16);
    }
});

// Captures for the visual review, only when CHAT_SHOTS names a folder: the consent card and the unavailable state at this
// project's width, and at 768 px (the tablet render) from the desktop projects.
test("captures for the visual review", async ({ page }) => {
    const folder = process.env.CHAT_SHOTS;
    test.skip(!folder, "CHAT_SHOTS is not set");
    const theme = (await isDark(page)) ? "dark" : "light";
    const widths = width(page) >= 1024 ? [width(page), 768] : [width(page)];
    for (const w of widths) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.goto("/chat");
        await expect(page.locator(".chat-card")).toBeVisible();
        await page.screenshot({ path: `${folder}/chat-consent-${theme}-${w}.png`, fullPage: true });
        await page.getByRole("button", { name: "Agree and start chat" }).click();
        await expect(page.getByRole("alert").filter({ hasText: "Chat unavailable" })).toBeVisible();
        await page.screenshot({
            path: `${folder}/chat-unavailable-${theme}-${w}.png`,
            fullPage: true,
        });
    }
});
