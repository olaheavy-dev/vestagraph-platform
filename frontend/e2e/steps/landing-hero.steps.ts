import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { Given, Then, When } from "../support/fixtures";

// The landing hero: LAND-06 (the card), LAND-07 (the static map), LAND-11 (the phone) and LAND-21 (the energy link). The expected
// values are read from the generated area result in this file, not from the page's own code, so the page cannot confirm itself.

type NearbyPlaces = {
    moreNearby: number;
    places: { recordId: string; display: string }[];
};
const nearby: NearbyPlaces = (
    JSON.parse(readFileSync("src/lib/generated/area-result.json", "utf8")) as {
        postcodes: { postcode: string; nearbyPlaces: NearbyPlaces }[];
    }
).postcodes.find((p) => p.postcode === "NB1 4XY")!.nearbyPlaces;

const noSpaces = (text: string) => text.replace(/\s+/g, "");
const card = (page: Page) => page.locator(".hero-list");

Given(/^the screen is (\d+) pixels wide$/, async ({ page }, pixels: string) => {
    await page.setViewportSize({ width: Number(pixels), height: 900 });
});

When("the user reads the landing page", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
});

// LAND-06
Then(
    /^the nearest place of each Nearby kind \(the four closest kinds, FE-95\), their distances and the "\+N more nearby" count come from the postcode-level sample data, the pin is labelled "([^"]+)", and the hero map and card carry a visible "([^"]+)" label/,
    async ({ page }, pin: string, label: string) => {
        const panel = card(page);
        await expect(panel).toBeVisible();
        // The rows: one for each generated place, in the generated order, each with a category word and the generated distance.
        const rows = panel.getByRole("list").first().getByRole("listitem");
        await expect(rows).toHaveCount(nearby.places.length);
        for (const [i, place] of nearby.places.entries()) {
            const row = rows.nth(i);
            await expect(row).toBeVisible();
            expect(noSpaces(await row.innerText()), `row ${i}`).toContain(noSpaces(place.display));
            expect((await row.innerText()).trim().length).toBeGreaterThan(place.display.length);
        }
        // The count, as the data has it.
        const more = panel.getByRole("link", { name: /more nearby/ });
        await expect(more).toHaveText(`+${nearby.moreNearby} more nearby →`);
        await expect(more).toHaveAttribute("href", "/area#sample");
        // The sheet's header names the sample and its postcode (v2 review, 12 Dec 2026), and the list sits outside the map.
        const sheet = page.locator(".land-sheet");
        await expect(sheet.getByText("Sample area", { exact: true })).toBeVisible();
        await expect(sheet.getByText("NB1 4XY", { exact: true })).toBeVisible();
        const [listBox, mapBox] = [
            await panel.boundingBox(),
            await page.locator("[data-map]").boundingBox(),
        ];
        const outside =
            listBox!.y >= mapBox!.y + mapBox!.height - 1 ||
            listBox!.x >= mapBox!.x + mapBox!.width - 1;
        expect(outside, "the list is outside the map").toBe(true);
        await expect(page.getByText(pin, { exact: true })).toBeVisible();
        await expect(page.getByText(label, { exact: true })).toBeVisible();
        await expect(page.getByText(/\+0\b/)).toHaveCount(0);
    },
);

// LAND-07
Then(
    "the hero map is a static image, and the live map library is not loaded",
    async ({ page, baseURL }) => {
        const urls: string[] = [];
        page.on("request", (request) => urls.push(request.url()));
        await page.reload({ waitUntil: "networkidle" });
        const map = page.locator("svg[role=img]:visible").first();
        await expect(map).toBeVisible();
        expect(((await map.getAttribute("aria-label")) ?? "").trim().length).toBeGreaterThan(0);
        await expect(page.locator("canvas, iframe, img[src*=map]")).toHaveCount(0);
        const origin = new URL(baseURL!).origin;
        for (const url of urls) {
            expect(url, url).not.toMatch(/maplibre/i);
            if (/^https?:/.test(url)) expect(new URL(url).origin, url).toBe(origin);
        }
    },
);

// LAND-11
Then(
    "the search box is the first control, and the hero's places and distances are readable as text, not only in the image",
    async ({ page }) => {
        const first = page
            .locator("main")
            .locator("a[href], button, input, select, textarea, [tabindex]:not([tabindex='-1'])")
            .first();
        await expect(first).toHaveAttribute("id", "landing-search");
        const panel = card(page);
        await expect(panel).toBeVisible();
        const text = noSpaces(await panel.innerText());
        for (const place of nearby.places) expect(text).toContain(noSpaces(place.display));
        // Text in the page, not drawn in the picture: the map holds no text element.
        await expect(page.locator("svg[role=img] text")).toHaveCount(0);
    },
);

// LAND-21
Then(
    /^it links "([^"]+)" to "([^"]+)", described as "([^"]+)"$/,
    async ({ page }, name: string, href: string, description: string) => {
        const link = page.getByRole("link", { name, exact: true });
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute("href", href);
        const apostrophe = /['’]/.source;
        const pattern = description
            .split(/['’]/)
            .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
            .join(apostrophe);
        await expect(link).toHaveAccessibleDescription(new RegExp(`^${pattern}$`));
    },
);

Then("the link carries no postcode, no search text and no certificate number", async ({ page }) => {
    const href = await page
        .getByRole("link", { name: "Check an energy certificate", exact: true })
        .getAttribute("href");
    expect(href).toMatch(/^\/[a-z-]+$/);
});
