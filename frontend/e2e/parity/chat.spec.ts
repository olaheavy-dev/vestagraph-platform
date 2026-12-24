import { expect, test, type Page } from "@playwright/test";

// The chat page, Sourced Split-Pane AI Workspace (#600): computed values and states measured in the browser against the approved
// review (docs/reviews/2026-12-12-chat-review.md). Run once per project: light and dark at 390 and 1440 px. The chat's server is
// not built, so the page here is what a visitor gets today: "Chat unavailable right now" in place of the consent card, with no bot
// check (WCHAT-123; the service fails closed). The consent card, the opened conversation, its widgets and limits are covered by
// Vitest with a stand-in service (components/chat/ChatWorkspace.test.tsx).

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

test("on arrival the unavailable line shows in place of the consent card, takes focus and carries In development (WCHAT-123)", async ({
    page,
}) => {
    const card = page.getByRole("region", { name: "Chat unavailable right now" });
    await expect(card).toBeVisible();
    await expect(card.getByRole("heading", { level: 2 })).toBeFocused();
    // A heading focused by script shows no ring, in light or dark (visual review P3-1); the region is not also an alert (P3-3).
    const ring = await card.getByRole("heading", { level: 2 }).evaluate((el) => {
        const s = getComputedStyle(el);
        // A transparent 2 px outline stays for forced-colours mode (FE-130), so nothing is painted.
        const painted = s.outlineStyle !== "none" && s.outlineColor !== "rgba(0, 0, 0, 0)";
        return [painted, s.boxShadow];
    });
    expect(ring).toEqual([false, "none"]);
    await expect(page.locator("[data-chat-pause]")).not.toHaveAttribute("role", "alert");
    await expect(card).toContainText("The area check still works.");
    await expect(card.getByText("In development")).toBeVisible();
    await expect(card.getByRole("link", { name: "Back to the area check" })).toHaveAttribute(
        "href",
        "/area",
    );
    await expect(page.getByRole("button", { name: "Agree and start chat" })).toHaveCount(0);
    await expect(page.locator(".chat-consent")).toHaveCount(0);
    const box = page.getByRole("textbox", { name: "Message" });
    await expect(box).toBeDisabled();
    // No instruction to tap a button that is not there.
    await expect(box).toHaveAttribute("placeholder", "");
    await expect(page.locator(".chat-chip")).toHaveCount(0);
    // The card's top rule is the forest, and the card sits on the warm paper.
    expect(await style(page, ".chat-card", "border-top-width")).toBe("4px");
    expect(await style(page, ".chat-app", "background-color")).toBe(
        (await isDark(page)) ? "rgb(13, 17, 23)" : "rgb(250, 248, 242)",
    );
});

test("the strip's Privacy notice link opens in a new tab and says so in its name (WCHAT-164)", async ({
    page,
}) => {
    const link = page.locator(".chat-strip").getByRole("link", {
        name: "Privacy notice, opens in a new tab",
    });
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("href", "/privacy");
    await expect(link).toHaveText("Privacy notice ↗");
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

test("nothing about the chat is kept in the browser or the address (WCHAT-75)", async ({
    page,
}) => {
    await expect(page.getByRole("region", { name: "Chat unavailable right now" })).toBeVisible();
    const stored = await page.evaluate(async () => ({
        local: window.localStorage.length,
        session: window.sessionStorage.length,
        cookie: document.cookie,
        address: window.location.href,
        databases:
            typeof indexedDB.databases === "function" ? (await indexedDB.databases()).length : 0,
    }));
    expect(stored).toEqual({
        local: 0,
        session: 0,
        cookie: "",
        address: expect.stringMatching(/\/chat$/),
        databases: 0,
    });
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
    // Below 1024 px the disabled dock stays in the flow under the card, so it never covers the card's words.
    expect(await style(page, ".chat-dock", "position")).toBe(
        width(page) >= 1024 ? "sticky" : "static",
    );
    // The phone gutter (tokens.css --space-6): the card starts 16 px from the left edge below 768 px.
    if (width(page) < 768) {
        expect((await page.locator(".chat-card").boundingBox())!.x).toBe(16);
    }
});

// Captures for the visual review, only when CHAT_SHOTS names a folder: the page a visitor gets today (the unavailable line) at this
// project's width, and at 768 px (the tablet render) from the desktop projects. The consent card and the opened chat need a
// connected service, so they are not captured here.
test("captures for the visual review", async ({ page }) => {
    const folder = process.env.CHAT_SHOTS;
    test.skip(!folder, "CHAT_SHOTS is not set");
    const theme = (await isDark(page)) ? "dark" : "light";
    const widths = width(page) >= 1024 ? [width(page), 768] : [width(page)];
    for (const w of widths) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.goto("/chat");
        await expect(
            page.getByRole("region", { name: "Chat unavailable right now" }),
        ).toBeVisible();
        await page.screenshot({
            path: `${folder}/chat-unavailable-${theme}-${w}.png`,
            fullPage: true,
        });
    }
});
