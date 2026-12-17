import { expect, test, type Page } from "@playwright/test";

// Board parity for a topic's detail (B3, #153): computed values measured in the browser against the boards' TopicSheets (the phone sheet, 390 px)
// and TopicPanelFlood (the desktop panel, 1440 px) (docs/superpowers/specs/2026-12-01-board-parity-design.md). Run once per project: light and
// dark at 390 and 1440 px. The geometry and type are the same in both themes. The boards are not read here: their values are written in the
// comments. Maps and the priority line are not built this batch, so the boards' map section and "Your priority" line have no counterpart.

const width = (page: Page) => page.viewportSize()!.width;
const detail = (page: Page) => page.locator("[data-topic-detail]");
const style = (page: Page, selector: string, property: string) =>
    detail(page)
        .locator(selector)
        .first()
        .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);
const px = async (page: Page, selector: string, property: string) =>
    parseFloat(await style(page, selector, property));

test.describe("a topic's detail", () => {
    test.beforeEach(async ({ page }) => {
        await page.goto("/area#postcode=NB1%204XY&topic=flood");
        await expect(detail(page)).toBeVisible();
    });

    test("the title is an 18 px heading at 600, with a 36 px icon tile and a 44 px Close", async ({
        page,
    }) => {
        expect(await px(page, "h2", "font-size")).toBe(18);
        expect(await style(page, "h2", "font-weight")).toBe("600");
        expect(await px(page, "[aria-hidden='true']", "width")).toBe(36);
        const close = (await detail(page).getByRole("button", { name: "Close" }).boundingBox())!;
        expect(close.width).toBe(44);
        expect(close.height).toBe(44);
    });

    test("a section heading is 12 px at 600, uppercase, 0.04 em apart", async ({ page }) => {
        const next = detail(page).getByRole("heading", { name: "What to do next" });
        const css = await next.evaluate((el) => {
            const s = getComputedStyle(el);
            return { size: s.fontSize, weight: s.fontWeight, transform: s.textTransform };
        });
        expect(css).toEqual({ size: "12px", weight: "600", transform: "uppercase" });
        expect(
            parseFloat(await next.evaluate((el) => getComputedStyle(el).letterSpacing)),
        ).toBeCloseTo(0.48, 1);
    });

    test("a fact's rows are 14 px, the label left and the figure right at 500", async ({
        page,
    }) => {
        const rows = detail(page).locator("[data-fact] dl > div");
        expect(await rows.count()).toBeGreaterThan(3);
        const first = rows.first();
        expect(await first.evaluate((el) => getComputedStyle(el).fontSize)).toBe("14px");
        const label = (await first.locator("dt").boundingBox())!;
        const figure = (await first.locator("dd").boundingBox())!;
        expect(figure.x).toBeGreaterThan(label.x + label.width / 2);
        expect(await first.locator("dd").evaluate((el) => getComputedStyle(el).fontWeight)).toBe(
            "500",
        );
    });

    // FE-127 (founder, 16 Dec 2026: "Remove everywhere (Recommended)"): a stamp is text, not a control (FE-107), so it has no 44 px
    // target any more; it is 12 px at 500 on a 16 px line, never a Tab stop and never a link.
    test("a source stamp is 12 px at 500 on a 16 px line, not focusable and not a link", async ({
        page,
    }) => {
        const stamp = detail(page).locator("[data-stamp]").first();
        expect(await stamp.evaluate((el) => getComputedStyle(el).fontSize)).toBe("12px");
        expect(await stamp.evaluate((el) => getComputedStyle(el).fontWeight)).toBe("500");
        expect(await stamp.evaluate((el) => getComputedStyle(el).lineHeight)).toBe("16px");
        expect(await stamp.evaluate((el) => el.closest("a, button") === null)).toBe(true);
        expect(await stamp.locator("a, button, [tabindex]").count()).toBe(0);
        await stamp.focus();
        expect(await stamp.evaluate((el) => document.activeElement === el)).toBe(false);
    });

    test("on a phone it is a sheet at the bottom of the screen, with rounded top corners", async ({
        page,
    }) => {
        test.skip(width(page) >= 1184, "phone layout");
        const sheet = page.getByRole("dialog", { name: "Flood" });
        const box = (await sheet.locator("xpath=..").boundingBox())!;
        expect(Math.round(box.x + box.width)).toBe(width(page));
        expect(Math.round(box.y + box.height)).toBe(page.viewportSize()!.height);
        const radius = await sheet
            .locator("xpath=..")
            .evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
        expect(parseFloat(radius)).toBeGreaterThan(0);
        expect(
            await sheet
                .locator("xpath=..")
                .evaluate((el) => getComputedStyle(el).borderBottomLeftRadius),
        ).toBe("0px");
    });

    test("on desktop it is a panel in the right column, beside the topic list", async ({
        page,
    }) => {
        test.skip(width(page) < 1184, "desktop layout");
        const panel = page.getByRole("complementary", { name: "Flood" });
        const topics = (await page.locator("#topics").boundingBox())!;
        const box = (await panel.boundingBox())!;
        expect(box.x).toBeGreaterThan(topics.x + topics.width);
        expect(box.width).toBeGreaterThanOrEqual(340);
        // The panel takes the places' place: they are not drawn while it is open.
        await expect(page.getByRole("heading", { name: /^Places near / })).toHaveCount(0);
    });
});
