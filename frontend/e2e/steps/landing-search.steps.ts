import { expect, type Page, type Request } from "@playwright/test";
import { Given, Then, When } from "../support/fixtures";

// The landing page's search box (LAND-01 to LAND-04). Page-wide checks run once per page in pages.spec.ts.

const BOX = "Postcode, town or city";
// Wide enough for the desktop layout (the `md` breakpoint, 768 px).
const DESKTOP_MIN = 768;

// Requests made after the postcode was typed, per page, for the "never in a request" check (Review Focus 1 and 2).
export const requestsAfterTyping = new WeakMap<Page, Request[]>();

Given("the user is not signed in", async () => {
    // The pilot has no sign-in, so a visitor is never signed in; nothing to set up.
});

When("the user opens the landing page", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
});

// LAND-01
Then(
    /^the first action is a field with a persistent "([^"]+)" label, the placeholder "([^"]+)" meeting 4\.5:1 contrast, no example hint under it, and a "([^"]+)" button$/,
    async ({ page }, label: string, placeholder: string, button: string) => {
        const field = page.getByLabel(label, { exact: true });
        await expect(field).toBeVisible();
        await expect(field).toHaveAttribute("placeholder", placeholder);
        // The first control in the page's main content is the box.
        const firstControl = await page
            .locator("main")
            .locator("a[href], button, input, select, textarea, [tabindex]:not([tabindex='-1'])")
            .first()
            .getAttribute("id");
        expect(firstControl).toBe(await field.getAttribute("id"));
        await expect(page.getByRole("button", { name: button, exact: true })).toBeVisible();
        // No example hint: the form holds only the label, the field and the button.
        const formText = (await page.locator("form", { has: field }).innerText()).replace(
            /\s+/g,
            " ",
        );
        expect(formText).toBe(`${label} ${button}`);
        // The placeholder's colour against the field's background, as the browser paints them (any CSS colour, via a canvas).
        const ratio = await field.evaluate((input) => {
            const toRgb = (css: string): [number, number, number] => {
                const context = document.createElement("canvas").getContext("2d");
                if (!context) throw new Error("No canvas");
                context.fillStyle = "#000";
                context.fillStyle = css;
                context.fillRect(0, 0, 1, 1);
                const [r = 0, g = 0, b = 0] = context.getImageData(0, 0, 1, 1).data;
                return [r, g, b];
            };
            const luminance = ([r, g, b]: [number, number, number]) => {
                const lin = (v: number) => {
                    const c = v / 255;
                    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
                };
                return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
            };
            const text = luminance(toRgb(getComputedStyle(input, "::placeholder").color));
            const back = luminance(toRgb(getComputedStyle(input).backgroundColor));
            return (Math.max(text, back) + 0.05) / (Math.min(text, back) + 0.05);
        });
        expect(ratio, "placeholder contrast").toBeGreaterThanOrEqual(4.5);
    },
);

// LAND-02 (12 Dec 2026, #581): one sentence above the headline, the same on every width.
Then(
    /^"([^"]+)" is shown above the headline, before the search box, and on desktop it continues "([^"]+)"$/,
    async ({ page, width }, sentence: string, second: string) => {
        const field = page.getByLabel(BOX, { exact: true });
        const line = page.locator("main p", { hasText: sentence });
        await expect(line).toBeVisible();
        const headline = await page.getByRole("heading", { level: 1 }).boundingBox();
        const [fieldBox, lineBox] = [await field.boundingBox(), await line.boundingBox()];
        expect(lineBox?.y ?? 0, "above the headline").toBeLessThan(headline?.y ?? 0);
        expect(lineBox?.y ?? 0, "before the box").toBeLessThan(fieldBox?.y ?? 0);
        const continuation = line.getByText(second);
        if (width >= DESKTOP_MIN) await expect(continuation).toBeVisible();
        else await expect(continuation).toBeHidden();
    },
);

// LAND-03
// The same step serves Check an area (AREA-03, AREA-15): there the field is labelled "Postcode".
When("the user checks a complete postcode", async ({ page }) => {
    const seen: Request[] = [];
    requestsAfterTyping.set(page, seen);
    const onArea = new URL(page.url()).pathname === "/area";
    const field = page.getByLabel(onArea ? "Postcode" : BOX, { exact: true });
    // Listen before typing, so a request sent while the text is typed is caught too; the page itself was loaded already.
    page.on("request", (request) => seen.push(request));
    await field.fill(" nb1  4xy ");
    await field.press("Enter");
    await page.waitForURL(/\/area#postcode=/);
});

Then(
    /^Check an area opens with the postcode after "#postcode=", and the query string holds no postcode$/,
    async ({ page }) => {
        const url = new URL(page.url());
        expect(url.pathname).toBe("/area");
        expect(url.hash).toBe("#postcode=NB1%204XY");
        expect(url.search).toBe("");
        await expect(
            page.locator("main header").getByText("NB1 4XY", { exact: true }),
        ).toBeVisible();
        // The fragment never reaches a server: no request after typing holds the postcode, in either case.
        // The URL, the body and every header (the Referer among them) are checked. headers() is what the browser sent so far (the
        // Referer is among them); allHeaders() waits for the response's extra information and can stall on a request still in flight.
        for (const request of requestsAfterTyping.get(page) ?? []) {
            const sent = `${request.url()} ${request.postData() ?? ""} ${JSON.stringify(request.headers())}`;
            expect(sent, request.url()).not.toMatch(/4XY|4xy/);
        }
    },
);

// LAND-04
// LAND-04 chooses a link; DISP-01 chooses the header's "Display" button (named "Display: theme and text size").
When(/^the user chooses "([^"]+)"$/, async ({ page }, name: string) => {
    if (name === "Display") await page.getByRole("button", { name: /^Display/ }).click();
    else await page.getByRole("link", { name, exact: true }).click();
});

Then(
    /^Check an area opens on the sample postcode, labelled "([^"]+)"$/,
    async ({ page }, label: string) => {
        await expect(page).toHaveURL(/\/area#sample$/);
        // The label reads "Sample data: a made-up town" (FE-46, AREA-37), so the words are matched inside it.
        await expect(page.locator("main header").getByText(label)).toBeVisible();
    },
);

// LAND-30 (12 Dec 2026, #581)
When('the user chooses "Search" with nothing typed', async ({ page }) => {
    await page.getByRole("button", { name: "Search", exact: true }).click();
});

Then(
    /^"([^"]+)" is shown next to the field, described to the field, and focus returns to the field$/,
    async ({ page }, message: string) => {
        const field = page.getByLabel(BOX, { exact: true });
        const alert = page.getByRole("alert").filter({ hasText: message });
        await expect(alert).toBeVisible();
        await expect(field).toHaveAccessibleDescription(message);
        await expect(field).toBeFocused();
        // Next to the field: the message is directly under the search bar, within a line or two of it.
        const [fieldBox, alertBox] = [await field.boundingBox(), await alert.boundingBox()];
        expect(alertBox!.y).toBeGreaterThan(fieldBox!.y);
        expect(alertBox!.y - (fieldBox!.y + fieldBox!.height)).toBeLessThan(40);
    },
);

Then(
    "the page does not move to Check an area, and typing in the field clears the message",
    async ({ page }) => {
        expect(new URL(page.url()).pathname).toBe("/");
        await page.getByLabel(BOX, { exact: true }).fill("S");
        await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveCount(0);
    },
);

// LAND-31
When(
    /^the user types "([^"]+)" in the search box and chooses "Search"$/,
    async ({ page }, text: string) => {
        await page.getByLabel(BOX, { exact: true }).fill(text);
        await page.getByRole("button", { name: "Search", exact: true }).click();
    },
);

Then(
    /^the box still holds "([^"]+)", and the page says "([^"]+)"$/,
    async ({ page }, text: string, message: string) => {
        await expect(page.getByLabel(BOX, { exact: true })).toHaveValue(text);
        await expect(page.getByText(message)).toBeVisible();
        await expect(page.getByLabel(BOX, { exact: true })).toHaveAccessibleDescription(
            new RegExp(message.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
        );
    },
);

Then("the page does not move to Check an area", async ({ page }) => {
    expect(new URL(page.url()).pathname).toBe("/");
});
