import { expect, test, type Page } from "@playwright/test";
import { foundAnswerFor, NON_SAMPLE_POSTCODE } from "../support/area-answers";
import { installAreaApi, type FoundAnswer } from "../support/area-api";

// The OpenStreetMap places on a real postcode (batch 7, 7D; #133, DA-51): AREA-59 to AREA-64 in docs/specs/screens/14-check-an-area.feature.
// The API is mocked (there is none in the e2e run), as batch 6's area-places-real.spec.ts does: the answer is the sample's under another
// postcode, with the amenity records changed to look like the reader's (7C): the register's credit line on each (7R), no childcare row,
// one park measured to its nearest edge and with no name, and a hospital with none inside the limit. Every figure below is an input to the
// mock (the count, the distances and the search distance the answer gives), and the checks say the page draws exactly those. Light at
// 390 px is what `make check-fast` runs; the other variants run in CI.

// The register's attribution for `openstreetmap-england` (packages/fixtures/reference/source-register.json), as the reader sends it.
const OSM =
    "© OpenStreetMap contributors. The data is available under the Open Database Licence (ODbL). https://www.openstreetmap.org/copyright";
const COPYRIGHT = "https://www.openstreetmap.org/copyright";
// The wording file's amenity methods (packages/fixtures/reference/area-record-wording.json).
const STRAIGHT = "straight-line from the postcode centre";
const EDGE = "to the nearest edge of the park, straight line from the postcode centre";
// The records' own limit for health places (the same wording file's amenity doesNotEstablish).
const HEALTH_LIMIT =
    "A location in a volunteer-mapped source does not establish that the place is open, complete, or accepting new customers or patients.";

type Loose = {
    id: string;
    topic: string;
    subtype?: string;
    status: string;
    label: string;
    value?: Record<string, unknown>;
    source: Record<string, unknown>;
    [key: string]: unknown;
};
type Result = {
    topics: { key: string; outcome: string }[];
    distances: { recordId: string }[];
    searchDistances: { recordId: string; metres: number | string; display: string }[];
    glance: { questions: { recordId: string }[] };
    heldPlaces?: { count: number };
};

const PARK_ID = "REAL-OSM-PARK";
const HOSPITAL_GAP = "REAL-OSM-HOSPITAL-GAP";

/** A real-looking answer: the sample's amenity records as the reader sends them, with no childcare row. */
function realAnswer(): FoundAnswer {
    const answer = foundAnswerFor(NON_SAMPLE_POSTCODE);
    const records = answer.records as unknown as Loose[];
    const result = answer.result as unknown as Result;
    const kept = records.filter((r) => !(r.topic === "amenity" && r.subtype === "childcare"));
    for (const record of kept) {
        if (record.topic !== "amenity") continue;
        record.source = {
            origin: "official-dataset",
            label: "OpenStreetMap places (England extract)",
            date: "2026-12-01",
            synthetic: false,
            citationUrl: COPYRIGHT,
            attribution: OSM,
        };
        if (record.value) {
            record.value.distanceMethod = STRAIGHT;
            record.label = String(record.value.name).replace(/ \(synthetic\)$/, "");
            record.value.name = record.label;
        }
    }
    // The park: no name in OpenStreetMap (the job's plain label, DA-51) and measured to its nearest edge (7C).
    const park = kept.find((r) => r.subtype === "park")!;
    const oldParkId = park.id;
    park.id = PARK_ID;
    park.label = "Park (no name recorded)";
    park.value = { ...park.value, name: "Park (no name recorded)", distanceMethod: EDGE };
    for (const list of [
        result.distances,
        (result.heldPlaces as { bars?: { recordId: string }[] })?.bars ?? [],
    ])
        for (const entry of list) if (entry.recordId === oldParkId) entry.recordId = PARK_ID;
    // A hospital with none inside the limit: the reader's per-subtype label (7D), and the answer's own search distance (an input).
    const template = kept.find((r) => r.subtype === "supermarket")!;
    const gap: Loose = {
        ...structuredClone(template),
        id: HOSPITAL_GAP,
        subtype: "hospital",
        status: "no-record-in-source",
        label: "No hospital recorded in this source",
        doesNotEstablish: "No matching record in this source does not mean none exists.",
    };
    delete gap.value;
    kept.push(gap);
    const ids = new Set(kept.map((r) => r.id));
    result.searchDistances = [
        ...result.searchDistances.filter((entry) => ids.has(entry.recordId)),
        { recordId: HOSPITAL_GAP, metres: 5000, display: "3.1 miles" },
    ];
    result.glance.questions = result.glance.questions.filter((q) => ids.has(q.recordId));
    answer.records = kept as unknown as FoundAnswer["records"];
    return answer;
}

async function open(page: Page, answer: FoundAnswer) {
    const { api, finish } = installAreaApi(page);
    api.answer(200, answer);
    await page.goto(`/area#postcode=${encodeURIComponent(NON_SAMPLE_POSTCODE)}`);
    await expect(page.getByRole("heading", { level: 1, name: NON_SAMPLE_POSTCODE })).toBeVisible();
    return {
        finish,
        places: page.getByRole("complementary", { name: `Places near ${NON_SAMPLE_POSTCODE}` }),
    };
}

async function openTopic(page: Page, key: string) {
    const row = page.locator(`#topic-${key}`).getByRole("button").first();
    await row.focus();
    await page.keyboard.press("Enter");
    const detail = page.locator(`[data-topic-detail="${key}"]`);
    await expect(detail).toBeVisible();
    return { row, detail };
}

test.describe("OpenStreetMap places on a real postcode (7D)", () => {
    test("AREA-59 AREA-60 AREA-63: the new subtypes, the no-name label, the park's method and the credit with its link", async ({
        page,
    }) => {
        const answer = realAnswer();
        const { finish, places } = await open(page, answer);
        // The kinds are the registry's subtype names (pilot-topics.json subtypeNames), capitalised.
        await expect(places.locator('li[data-place="NB1-4XY-AREA-AMENITY-5"]')).toContainText(
            "Police station",
        );
        await expect(places.locator('li[data-place="NB1-4XY-AREA-AMENITY-7"]')).toContainText(
            "Place of worship",
        );
        // AREA-60: the plain label, never left out.
        const park = places.locator(`li[data-place="${PARK_ID}"]`);
        await expect(park).toContainText("Park (no name recorded)");
        await expect(park).toContainText("Park — ");
        // AREA-63: the park's own method on its row, and the caption.
        await expect(park.locator("[data-place-method]")).toHaveText(`Measured ${EDGE}`);
        await expect(places.locator("[data-place-method]")).toHaveCount(1);
        await expect(places).toContainText(
            "Distances are straight-line from the postcode centre unless a place says otherwise",
        );
        await expect(page.locator("#how-we-got-this")).toContainText(
            `Some distances are measured ${EDGE}.`,
        );
        // AREA-59: the credit, once, under the list, with its copyright page as a link in a new tab.
        const line = places.locator("[data-places-attribution]");
        await expect(line).toHaveCount(1);
        await expect(line).toHaveText(OSM);
        const below = await places.evaluate(
            (el) =>
                el.querySelector("[data-places-attribution]")!.getBoundingClientRect().top >=
                el.querySelector("ul")!.getBoundingClientRect().bottom - 1,
        );
        expect(below).toBe(true);
        const link = line.getByRole("link", { name: COPYRIGHT });
        await expect(link).toHaveAttribute("href", COPYRIGHT);
        await expect(link).toHaveAttribute("target", "_blank");
        await expect(link).toHaveAttribute("rel", "noopener noreferrer");
        // Reached by keyboard: Tab from the panel's heading moves through the panel and lands on it.
        await places.locator("h2").evaluate((el: HTMLElement) => {
            el.tabIndex = -1;
            el.focus();
        });
        for (let i = 0; i < 60; i++) {
            if (await link.evaluate((el) => el === document.activeElement)) break;
            await page.keyboard.press("Tab");
        }
        await expect(link).toBeFocused();
        // Nothing scrolls sideways at this width, even with the long address.
        expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        ).toBe(true);
        finish();
    });

    test("AREA-61: no childcare row, and the places-held count is the answer's", async ({
        page,
    }) => {
        const answer = realAnswer();
        const { finish } = await open(page, answer);
        const count = (answer.result as unknown as Result).heldPlaces!.count;
        await expect(page.locator("[data-coverage-plaque] [data-places-held]")).toHaveText(
            `${count} nearby places held`,
        );
        await expect(page.locator("#topic-everyday-places")).not.toContainText(/childcare/i);
        await expect(page.locator("#topic-family-view")).not.toContainText(/Childcare:/);
        finish();
    });

    test("AREA-62 AREA-64: Everyday places by keyboard says the hospital none line with its distance and the health limit once", async ({
        page,
    }) => {
        const { finish } = await open(page, realAnswer());
        const { row, detail } = await openTopic(page, "everyday-places");
        await expect(detail).toContainText("No hospital recorded within 3.1 miles in this source");
        await expect(detail).not.toContainText(/none nearby/i);
        await expect(detail.getByText(HEALTH_LIMIT, { exact: true })).toHaveCount(1);
        // The park's fact says its method too.
        await expect(detail).toContainText(`Measured ${EDGE}`);
        await page.keyboard.press("Escape");
        await expect(detail).toHaveCount(0);
        await expect(row).toBeFocused();
        finish();
    });

    test("a missing OpenStreetMap source hides its places, its credit and the count, never a zero", async ({
        page,
    }) => {
        const answer = realAnswer();
        // As 7C sends a source that is not live: each subtype source-failed, with the wording's label and no value or credit.
        for (const record of answer.records as unknown as Loose[]) {
            if (record.topic !== "amenity") continue;
            record.status = "source-failed";
            record.label = "Nearby places not known right now";
            delete record.value;
            delete record.source.attribution;
        }
        const result = answer.result as unknown as Result & { heldPlaces?: unknown };
        for (const topic of result.topics)
            if (topic.key === "everyday-places" || topic.key === "places-of-worship")
                topic.outcome = "not-known";
        // The answer, as the API gives it, holds no count when a place source failed.
        delete result.heldPlaces;
        const { finish, places } = await open(page, answer);
        await expect(places.locator('li[data-place*="AMENITY"]')).toHaveCount(0);
        await expect(places.locator(`li[data-place="${PARK_ID}"]`)).toHaveCount(0);
        await expect(places.locator("li[data-place]").first()).toBeVisible();
        await expect(places.locator("[data-places-attribution]")).toHaveCount(0);
        await expect(page.locator("[data-places-held]")).toHaveCount(0);
        await expect(page.getByText(/^0 nearby places held$/)).toHaveCount(0);
        await expect(page.locator("#topic-everyday-places")).toContainText("Not known right now");
        await expect(page.locator("#topic-everyday-places")).not.toContainText(/none nearby/i);
        finish();
    });

    test("the sample keeps its look: no credit line and no method line", async ({ page }) => {
        const { finish, places } = await open(page, foundAnswerFor(NON_SAMPLE_POSTCODE));
        await expect(places.locator("li[data-place]").first()).toBeVisible();
        await expect(places.locator("[data-places-attribution]")).toHaveCount(0);
        await expect(places.locator("[data-place-method]")).toHaveCount(0);
        await expect(places).toContainText(
            "Nearest first. Distances are straight-line from the postcode centre; a walking time shows only where we hold one.",
        );
        finish();
    });
});
