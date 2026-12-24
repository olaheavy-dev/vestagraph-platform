import { expect, test, type Page } from "@playwright/test";
import { foundAnswerFor, NON_SAMPLE_POSTCODE } from "../support/area-answers";
import { installAreaApi, type FoundAnswer } from "../support/area-api";

// The Places panel on a real postcode (batch 6, 6D): the kind words, the distance bars and the licence line are the answer's own, quoted by
// the page. The API is mocked (there is none in the e2e run): the answer is the sample's under another postcode, with the place records
// changed to look like real ones (a `kindLabel` and an `attribution`), and eleven transport rows. Every figure below is an input to the
// mock (the percent and distance the answer gives), and the checks say the page draws exactly those. Light at 390 px is what
// `make check-fast` runs; the other variants run in CI.

const OGL = "Contains public sector information licensed under the Open Government Licence v3.0.";
const STOP_KINDS = [
    ["bus-stop", "Bus stop"],
    ["hail-and-ride", "Hail-and-ride section"],
    ["flexible-zone", "Flexible bus zone"],
    ["street-stop", "Bus, coach or tram stop"],
    ["tram-metro-stop", "Tram, metro or underground stop"],
    ["ferry-terminal", "Ferry terminal"],
    ["rail-station", "Railway station"],
    ["bus-station", "Bus or coach station"],
    ["bus-stop", "Bus stop"],
    ["bus-stop", "Bus stop"],
    ["bus-stop", "Bus stop"],
] as const;

type Loose = {
    id: string;
    topic: string;
    value: Record<string, unknown>;
    source: Record<string, unknown>;
    [key: string]: unknown;
};

/** A real-looking answer: 11 transport stops (nearest first, 100 m apart) and the sample's schools, each with kindLabel and attribution. */
function realAnswer(): { answer: FoundAnswer; stopIds: string[] } {
    const answer = foundAnswerFor(NON_SAMPLE_POSTCODE);
    const records = answer.records as unknown as Loose[];
    const template = records.find((r) => r.topic === "transport-stop")!;
    const schools = records.filter((r) => r.topic === "school");
    const rest = records.filter((r) => r.topic !== "transport-stop" && r.topic !== "school");
    const stops: Loose[] = STOP_KINDS.map(([stopType, kindLabel], i) => ({
        ...structuredClone(template),
        id: `REAL-STOP-${i + 1}`,
        label: `Stop ${i + 1}`,
        value: {
            stopName: `Stop ${i + 1}`,
            stopType,
            kindLabel,
            distanceMetres: (i + 1) * 100,
            distanceMethod: "straight-line from the postcode centre",
        },
        source: {
            origin: "official-dataset",
            label: "NaPTAN",
            date: "2026-12-01",
            synthetic: false,
            attribution: OGL,
        },
    }));
    schools.forEach((school) => {
        school.value.kindLabel = school.id.endsWith("1") ? "Primary school, academy" : "School";
        school.source = { ...school.source, attribution: OGL };
    });
    answer.records = [...rest, ...stops, ...schools] as unknown as FoundAnswer["records"];
    const result = answer.result as unknown as {
        distances: Record<string, unknown>[];
        heldPlaces: {
            count: number;
            farthestMetres: number | null;
            bars: { recordId: string; percent: number }[];
        };
    };
    const ids = new Set(records.map((r) => r.id));
    result.distances = result.distances.filter((d) => ids.has(d.recordId as string));
    stops.forEach((stop, i) =>
        result.distances.push({
            recordId: stop.id,
            metres: (i + 1) * 100,
            display: `${(i + 1) * 100} m`,
            walkingMinutes: i + 2,
        }),
    );
    // The answer's own figures for the mock: the places held are the stops and the schools, the farthest is the 11th stop.
    result.heldPlaces = {
        count: stops.length + schools.length,
        farthestMetres: 1100,
        bars: [
            ...stops.map((stop, i) => ({
                recordId: stop.id,
                percent: Math.round(((i + 1) * 100) / 11),
            })),
            // Inputs to the mock: the percents the answer gives the schools (the page draws them as given).
            ...schools.map((school, i) => ({ recordId: school.id, percent: 40 + i * 15 })),
        ],
    };
    return { answer, stopIds: stops.map((s) => s.id) };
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

test.describe("the Places panel on a real postcode (6D)", () => {
    test("eleven stops and the schools show the answer's kind words, bars and one licence line under the list", async ({
        page,
    }) => {
        const { answer, stopIds } = realAnswer();
        const { finish, places } = await open(page, answer);
        for (const [i, id] of stopIds.entries()) {
            const item = places.locator(`li[data-place="${id}"]`);
            await expect(item).toContainText(STOP_KINDS[i]![1]);
            await expect(item).not.toContainText(/hail-and-ride —|Tram-metro/);
        }
        await expect(places.locator('li[data-place^="REAL-STOP-"]')).toHaveCount(11);
        await expect(places.getByText("Primary school, academy").first()).toBeVisible();
        // Each bar is the answer's percent.
        for (const bar of (
            answer.result as unknown as {
                heldPlaces: { bars: { recordId: string; percent: number }[] };
            }
        ).heldPlaces.bars) {
            await expect(
                places.locator(`li[data-place="${bar.recordId}"] [data-distance-bar]`),
            ).toHaveAttribute("data-distance-bar", String(bar.percent));
        }
        const schoolBar = places.locator('li[data-place*="SCHOOL"] [data-distance-bar]');
        await expect(schoolBar.first()).toHaveAttribute("data-distance-bar", "40");
        // The licence line is the answer's, once, after the list.
        const line = places.locator("[data-places-attribution]");
        await expect(line).toHaveCount(1);
        await expect(line).toHaveText(OGL);
        const below = await places.evaluate(
            (el) =>
                el.querySelector("[data-places-attribution]")!.getBoundingClientRect().top >=
                el.querySelector("ul")!.getBoundingClientRect().bottom - 1,
        );
        expect(below).toBe(true);
        // The count is the answer's.
        const count = (answer.result as unknown as { heldPlaces: { count: number } }).heldPlaces
            .count;
        await expect(page.locator("[data-coverage-plaque] [data-places-held]")).toHaveText(
            `${count} nearby places held`,
        );
        // The licence line is small print, not body text, and nothing scrolls sideways.
        const size = await line.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
        expect(size).toBeLessThanOrEqual(12.5);
        expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        ).toBe(true);
        finish();
    });

    test("a source that is missing leaves its category and the count out, never a zero", async ({
        page,
    }) => {
        const { answer } = realAnswer();
        const records = answer.records as unknown as Loose[];
        // As 6C sends it: one gap record for the topic, with the wording file's gap label and no licence line.
        const [first] = records.filter((r) => r.topic === "school");
        const gap: Loose = {
            ...structuredClone(first!),
            id: "REAL-SCHOOL-GAP",
            status: "source-failed",
        };
        delete (gap as Partial<Loose>).value;
        gap.label = "Schools not known right now";
        delete gap.source.attribution;
        answer.records = [
            ...records.filter((r) => r.topic !== "school"),
            gap,
        ] as unknown as FoundAnswer["records"];
        // The topic's outcome, as the API gives it when its only source failed.
        const topics = (answer.result as unknown as { topics: { key: string; outcome: string }[] })
            .topics;
        topics.find((t) => t.key === "schools")!.outcome = "not-known";
        // The answer, as the API gives it, holds no count when a place source failed.
        delete (answer.result as unknown as { heldPlaces?: unknown }).heldPlaces;
        const { finish, places } = await open(page, answer);
        await expect(places.locator('li[data-place^="REAL-STOP-"]')).toHaveCount(11);
        await expect(places.locator('li[data-place*="SCHOOL"]')).toHaveCount(0);
        // The Schools row says the source failed in the page's own words (the gap record's label is not quoted by the row), never "none nearby".
        await expect(page.locator("#topic-schools")).toContainText("Not known right now");
        await expect(page.locator("#topic-schools")).not.toContainText(/none nearby/i);
        await expect(places.locator("[data-places-attribution]")).toHaveCount(1);
        await expect(page.locator("[data-places-held]")).toHaveCount(0);
        await expect(page.getByText(/^0 nearby places held$/)).toHaveCount(0);
        finish();
    });

    test("a late stops source shows its one stale line under the list and in the topic's detail (DA-54)", async ({
        page,
    }) => {
        const { answer } = realAnswer();
        // DRAFT words for the founder's wording review (B8-01): the page quotes the line the answer's records carry.
        const line = "This list may be out of date. NaPTAN data is from 1 December 2026.";
        for (const record of answer.records as unknown as Loose[]) {
            if (record.topic === "transport-stop") {
                record.staleNote = line;
                record.status = "stale";
            }
        }
        const { finish, places } = await open(page, answer);
        // Once under the list, however many stops carry it, and still 11 stop rows with the count the answer gives.
        await expect(places.locator("[data-places-stale]")).toHaveCount(1);
        await expect(places.locator("[data-places-stale]")).toHaveText(line);
        await expect(places.locator('li[data-place^="REAL-STOP-"]')).toHaveCount(11);
        const row = page.locator("#topic-getting-around").getByRole("button").first();
        await row.focus();
        await page.keyboard.press("Enter");
        const detail = page.locator('[data-topic-detail="getting-around"]');
        await expect(detail).toContainText(line);
        expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        ).toBe(true);
        finish();
    });

    test("no licence line without one in the answer (the sample)", async ({ page }) => {
        const answer = foundAnswerFor(NON_SAMPLE_POSTCODE);
        const { finish, places } = await open(page, answer);
        await expect(places.locator("li[data-place]").first()).toBeVisible();
        await expect(places.locator("[data-places-attribution]")).toHaveCount(0);
        finish();
    });

    test("a topic's detail opens by keyboard, says the answer's kind words, and Escape closes it with focus back on the row", async ({
        page,
    }) => {
        const { answer } = realAnswer();
        const { finish } = await open(page, answer);
        const row = page.locator("#topic-getting-around").getByRole("button").first();
        await row.focus();
        await expect(row).toBeFocused();
        await page.keyboard.press("Enter");
        const detail = page.locator('[data-topic-detail="getting-around"]');
        await expect(detail).toBeVisible();
        await expect(detail).toContainText("Hail-and-ride section");
        await page.keyboard.press("Escape");
        await expect(detail).toHaveCount(0);
        await expect(row).toBeFocused();
        finish();
    });
});
