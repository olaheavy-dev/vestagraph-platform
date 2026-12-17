import { expect, type Page } from "@playwright/test";
import { Given, Then, When } from "../support/fixtures";
import { NON_SAMPLE_POSTCODE, sampleFoundPostcode } from "../support/area-answers";
import type { AreaApi } from "../support/area-api";
import {
    COPYRIGHT,
    EDGE,
    HEALTH_LIMIT,
    OSM,
    PARK_ID,
    realOsmAnswer,
    type Result,
} from "../support/osm-answer";

// Check an area, batch 7 7D (#133, DA-51): AREA-59 to AREA-65, the OpenStreetMap places on a real postcode. Every scenario mocks one
// real-looking answer (support/osm-answer.ts: the sample's places as the area reader sends them, with the register's credit, no childcare
// row, a park with no name measured to its nearest edge and a hospital with none inside the limit) for NON_SAMPLE_POSTCODE. Every figure
// checked is an input to the mock; the page quotes it.

const places = (page: Page) =>
    page.getByRole("complementary", { name: `Places near ${NON_SAMPLE_POSTCODE}` });
const detail = (page: Page) => page.locator('[data-topic-detail="everyday-places"]');

async function openReal(page: Page, areaApi: AreaApi) {
    areaApi.answer(200, realOsmAnswer());
    await page.goto(`/area#postcode=${encodeURIComponent(NON_SAMPLE_POSTCODE)}`);
    await expect(page.getByRole("heading", { level: 1, name: NON_SAMPLE_POSTCODE })).toBeVisible();
}

// ---- Givens: each opens the same real answer; the scenario names the part of it that matters ----

Given(
    "the user has checked a real postcode whose answer holds OpenStreetMap places",
    async ({ page, areaApi }) => openReal(page, areaApi),
);
Given(
    "a real postcode's answer holds a place that OpenStreetMap records with no name, brand, operator or official name",
    async ({ page, areaApi }) => openReal(page, areaApi),
);
Given(
    /^a real postcode's answer holds no childcare record \(DA-51, founder: "Leave it out"\)$/,
    async ({ page, areaApi }) => openReal(page, areaApi),
);
Given(
    "a real postcode's answer holds no hospital inside the search limit",
    async ({ page, areaApi }) => openReal(page, areaApi),
);
Given(
    /^a real postcode's answer holds a park measured to the nearest edge of its outline \(DA-51\)$/,
    async ({ page, areaApi }) => openReal(page, areaApi),
);
Given(
    "a postcode's answer holds a pharmacy, GP surgery, hospital, clinic or dentist",
    async ({ page, areaApi }) => openReal(page, areaApi),
);
Given("a real postcode's answer holds OpenStreetMap places of worship", async ({ page, areaApi }) =>
    openReal(page, areaApi),
);

// ---- Whens ----

When("the user reads Places near the postcode", async ({ page }) => {
    await expect(places(page).locator("li[data-place]").first()).toBeVisible();
});

When("the user reads the result", async ({ page }) => {
    await expect(page.locator("#topic-everyday-places")).toBeVisible();
});

When("the user opens Everyday places", async ({ page }) => {
    const row = page.locator("#topic-everyday-places").getByRole("button").first();
    await row.focus();
    await page.keyboard.press("Enter");
    await expect(detail(page)).toBeVisible();
});

When(
    "the user reads Places near the postcode, the park's topic and How we got this",
    async ({ page }) => {
        await expect(places(page).locator(`li[data-place="${PARK_ID}"]`)).toBeVisible();
    },
);

// ---- AREA-59: the credit ----

Then(
    /^the credit line is quoted from the answer once, under the list, as the source register records it for "openstreetmap-england": "© OpenStreetMap contributors", that the data is available under the Open Database Licence \(ODbL\), and "https:\/\/www\.openstreetmap\.org\/copyright"$/,
    async ({ page }) => {
        const line = places(page).locator("[data-places-attribution]");
        await expect(line).toHaveCount(1);
        await expect(line).toHaveText(OSM);
        const below = await places(page).evaluate(
            (el) =>
                el.querySelector("[data-places-attribution]")!.getBoundingClientRect().top >=
                el.querySelector("ul")!.getBoundingClientRect().bottom - 1,
        );
        expect(below).toBe(true);
    },
);

Then(
    /^the address is a link that opens https:\/\/www\.openstreetmap\.org\/copyright in a new tab, reachable by keyboard$/,
    async ({ page }) => {
        const link = places(page)
            .locator("[data-places-attribution]")
            .getByRole("link", { name: COPYRIGHT });
        await expect(link).toHaveAttribute("href", COPYRIGHT);
        await expect(link).toHaveAttribute("target", "_blank");
        await expect(link).toHaveAttribute("rel", "noopener noreferrer");
        // Tab from the panel's heading moves through the panel and lands on the link.
        await places(page)
            .locator("h2")
            .evaluate((el: HTMLElement) => {
                el.tabIndex = -1;
                el.focus();
            });
        for (let i = 0; i < 60; i++) {
            if (await link.evaluate((el) => el === document.activeElement)) break;
            await page.keyboard.press("Tab");
        }
        await expect(link).toBeFocused();
    },
);

Then("a sample postcode shows no credit line", async ({ page }) => {
    // The bundled sample (no API call): its places carry no attribution, so the page shows no credit.
    const sample = sampleFoundPostcode();
    await page.goto(`/area#postcode=${encodeURIComponent(sample)}`);
    const panel = page.getByRole("complementary", { name: `Places near ${sample}` });
    await expect(panel.locator("li[data-place]").first()).toBeVisible();
    await expect(panel.locator("[data-places-attribution]")).toHaveCount(0);
});

// ---- AREA-60: the no-name label ----

Then(
    /^the place is listed with the plain label "<Subtype> \(no name recorded\)", for example "Park \(no name recorded\)", and its kind "Park", never left out$/,
    async ({ page }) => {
        const park = places(page).locator(`li[data-place="${PARK_ID}"]`);
        await expect(park).toContainText("Park (no name recorded)");
        await expect(park).toContainText("Park — ");
    },
);

// ---- AREA-61: no childcare row ----

Then("no childcare line is shown under Everyday places or Family view", async ({ page }) => {
    await expect(page.locator("#topic-everyday-places")).not.toContainText(/childcare/i);
    await expect(page.locator("#topic-family-view")).not.toContainText(/Childcare:/);
});

Then(
    "the places-held count is quoted from the answer, never hidden and never shown as 0 because childcare is missing",
    async ({ page }) => {
        const count = (realOsmAnswer().result as unknown as Result).heldPlaces!.count;
        expect(count).toBeGreaterThan(0);
        await expect(page.locator("[data-coverage-plaque] [data-places-held]")).toHaveText(
            `${count} nearby places held`,
        );
    },
);

// ---- AREA-62: a subtype with none inside the limit ----

Then(
    /^it reads "No hospital recorded within <search distance> in this source", with the answer's search distance \(TOPIC-09\)$/,
    async ({ page }) => {
        const answer = realOsmAnswer().result as unknown as Result;
        const searched = answer.searchDistances.find((entry) =>
            entry.recordId.includes("HOSPITAL"),
        )!.display;
        await expect(detail(page)).toContainText(
            `No hospital recorded within ${searched} in this source`,
        );
    },
);

Then(/^it never reads "none nearby" or "0"$/, async ({ page }) => {
    const gaps = detail(page).locator("[data-gap]");
    await expect(gaps.first()).toBeVisible();
    for (const gap of await gaps.all()) {
        await expect(gap).not.toContainText(/none nearby/i);
        await expect(gap).not.toContainText(/\b0 (miles|m)\b/);
    }
});

// ---- AREA-63: a park measured to its nearest edge ----

Then(
    /^the park's row and its fact read "Measured to the nearest edge of the park, straight line from the postcode centre", quoted from the record's distance method$/,
    async ({ page }) => {
        const park = places(page).locator(`li[data-place="${PARK_ID}"]`);
        await expect(park.locator("[data-place-method]")).toHaveText(`Measured ${EDGE}`);
        await expect(places(page).locator("[data-place-method]")).toHaveCount(1);
        const row = page.locator("#topic-everyday-places").getByRole("button").first();
        await row.focus();
        await page.keyboard.press("Enter");
        await expect(detail(page)).toContainText(`Measured ${EDGE}`);
        await page.keyboard.press("Escape");
        await expect(detail(page)).toHaveCount(0);
    },
);

Then(
    'the Places caption reads "Distances are straight-line from the postcode centre unless a place says otherwise"',
    async ({ page }) => {
        await expect(places(page)).toContainText(
            "Distances are straight-line from the postcode centre unless a place says otherwise",
        );
    },
);

Then(
    'How we got this adds "Some distances are measured to the nearest edge of the park, straight line from the postcode centre."',
    async ({ page }) => {
        await expect(page.locator("#how-we-got-this")).toContainText(
            `Some distances are measured ${EDGE}.`,
        );
    },
);

// ---- AREA-64: the health places' limit ----

Then(
    /^the topic quotes the records' own limit once: "A location in a volunteer-mapped source does not establish that the place is open, complete, or accepting new customers or patients\."$/,
    async ({ page }) => {
        await expect(detail(page).getByText(HEALTH_LIMIT, { exact: true })).toHaveCount(1);
    },
);

// ---- AREA-65: every topic listing OpenStreetMap places says the source is not complete ----

const WORSHIP_LIMIT =
    "A place in a volunteer-mapped source does not establish service times, which community it serves, or that the list of places is complete.";

When("the user opens Places of worship", async ({ page }) => {
    const row = page.locator("#topic-places-of-worship").getByRole("button").first();
    await row.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator('[data-topic-detail="places-of-worship"]')).toBeVisible();
});

Then(
    /^the topic quotes the places of worship's own limit once: "A place in a volunteer-mapped source does not establish service times, which community it serves, or that the list of places is complete\."$/,
    async ({ page }) => {
        await expect(
            page
                .locator('[data-topic-detail="places-of-worship"]')
                .getByText(WORSHIP_LIMIT, { exact: true }),
        ).toHaveCount(1);
    },
);
