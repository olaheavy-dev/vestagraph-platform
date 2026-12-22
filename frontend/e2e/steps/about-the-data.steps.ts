import { readFileSync } from "node:fs";
import { expect, type Locator, type Page } from "@playwright/test";
import { checkPage } from "../support/a11y";
import { Given, Then, When } from "../support/fixtures";
import { visibleText } from "../support/verdict-words";

// About the data (docs/specs/pilot/about-the-data.feature, ABOUT-01 to ABOUT-09). The expectations are read from the same bundled copies
// of the sample data the page reads, but worked out here from the raw records (not by the page's module), so a wrong grouping can't
// confirm itself (rule 2). No label, date or sentence is typed here.

const PATH = "/about-the-data";

interface Topic {
    key: string;
    name: string;
    recordTopics: string[];
    recordSubtypes?: string[];
}
interface Record {
    topic: string;
    subtype?: string;
    coverage: string;
    doesNotEstablish: string;
    link?: { url: string; text: string };
    value?: { distanceMethod?: string; walkingMethod?: string };
    source: { label: string; date: string };
}
const read = <T>(name: string) =>
    JSON.parse(readFileSync(`src/lib/generated/${name}.json`, "utf8")) as T;

/** The topics that have at least one record, in pilot-topics.json order, each with its records. */
function expectedTopics(): { topic: Topic; records: Record[] }[] {
    const { topics } = read<{ topics: Topic[] }>("pilot-topics");
    const { area } = read<{ area: Record[] }>("postcode-area");
    return topics
        .map((topic) => ({
            topic,
            records: area.filter(
                (record) =>
                    topic.recordTopics.includes(record.topic) &&
                    (!topic.recordSubtypes ||
                        !record.subtype ||
                        topic.recordSubtypes.includes(record.subtype)),
            ),
        }))
        .filter((entry) => entry.records.length > 0);
}

const topicsWith = (key: string) => {
    const found = expectedTopics().find((entry) => entry.topic.key === key);
    if (!found) throw new Error(`The sample data has no records for ${key}`);
    return found;
};

const rowNamed = (page: Page, name: string): Locator =>
    page
        .locator("details")
        .filter({ has: page.getByRole("heading", { level: 3, name, exact: true }) });

const MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];
/** The reading of a recorded date, worked out here: YYYY, YYYY-MM or YYYY-MM-DD. */
const readDate = (date: string): string => {
    const [year, month, day] = date.split("-");
    if (!month) return year!;
    const name = MONTHS[Number(month) - 1]!;
    return day ? `${Number(day)} ${name} ${year}` : `${name} ${year}`;
};

Given('the user has opened "About the data"', async ({ page }) => {
    await page.goto(PATH);
    await expect(page.getByRole("heading", { level: 1, name: "About the data" })).toHaveCount(1);
});

// ABOUT-01
Then(/^the page shows the label "([^"]+)" under its heading$/, async ({ page }, label: string) => {
    const heading = page.getByRole("heading", { level: 1 });
    const intro = heading.locator("xpath=following-sibling::p[1]");
    await expect(intro).toBeVisible();
    // The label comes after the heading and its intro line, before the first topic row.
    const labelBox = page.getByText(label, { exact: true });
    await expect(labelBox).toBeVisible();
    const [h, l, first] = await Promise.all([
        heading.boundingBox(),
        labelBox.boundingBox(),
        page.locator("details").first().boundingBox(),
    ]);
    expect(l!.y).toBeGreaterThan(h!.y);
    expect(l!.y).toBeLessThan(first!.y);
});

Then(
    /^the label says the sources and dates are those of the made-up sample town \(proposed wording: "([^"]+)"\)$/,
    async ({ page }, sentence: string) => {
        await expect(page.getByText(sentence, { exact: true })).toBeVisible();
    },
);

// ABOUT-02
Then(
    /^there is one row for each topic in "pilot-topics\.json" that has a record in "postcode-area\.json", in the file's order$/,
    async ({ page }) => {
        const names = expectedTopics().map((entry) => entry.topic.name);
        const shown = await page.locator("details > summary h3").allTextContents();
        expect(shown).toEqual(names);
    },
);

Then(
    /^each row shows the topic's name and "Data from" with its dates, quoted from the records$/,
    async ({ page }) => {
        for (const { topic, records } of expectedTopics()) {
            const dates = [...new Set(records.map((record) => record.source.date))]
                .sort()
                .map(readDate);
            const joined =
                dates.length > 1
                    ? `${dates.slice(0, -1).join(", ")} and ${dates[dates.length - 1]}`
                    : dates.join("");
            await expect(rowNamed(page, topic.name).locator("summary")).toContainText(
                `Data from ${joined}`,
            );
        }
    },
);

// ABOUT-03, ABOUT-04 and ABOUT-05 open a row first.
When(/^the user opens the "([^"]+)" row$/, async ({ page }, name: string) => {
    const row = rowNamed(page, name);
    await row.locator("summary").click();
    await expect(row).toHaveAttribute("open", "");
});

When(/^the user opens the "([^"]+)" row with the keyboard$/, async ({ page }, name: string) => {
    const row = rowNamed(page, name);
    const summary = row.locator("summary");
    for (let i = 0; i < 60; i++) {
        await page.keyboard.press("Tab");
        if (await summary.evaluate((el) => el === document.activeElement)) break;
    }
    await expect(summary).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(row).toHaveAttribute("open", "");
});

Then(
    /^it lists each source as "Synthetic sample, shaped like …", quoted from the records$/,
    async ({ page }) => {
        const { records } = topicsWith("getting-around");
        const labels = [...new Set(records.map((record) => record.source.label))];
        expect(labels.length).toBeGreaterThan(0);
        const row = rowNamed(page, "Getting around");
        for (const label of labels) {
            expect(label).toMatch(/^Synthetic sample, shaped like /);
            // Each label shows in the closed row too, so look in the open source list.
            await expect(row.locator("ul").getByText(label, { exact: true })).toBeVisible();
        }
    },
);

Then("no source is named only by the real dataset's short name", async ({ page }) => {
    const row = rowNamed(page, "Getting around");
    for (const name of ["NaPTAN", "Bus Open Data Service"])
        await expect(row.getByText(name, { exact: true })).toHaveCount(0);
});

// ABOUT-04
Then(
    /^each source says "Link not recorded yet", "Licence not recorded yet" and "Attribution not recorded yet"$/,
    async ({ page }) => {
        const row = rowNamed(page, "Getting around");
        const count = new Set(topicsWith("getting-around").records.map((r) => r.source.label)).size;
        for (const line of [
            "Link not recorded yet",
            "Licence not recorded yet",
            "Attribution not recorded yet",
        ])
            await expect(row.getByText(line, { exact: true })).toHaveCount(count);
    },
);

Then(
    "no licence name and no link to an official dataset page is shown for a source",
    async ({ page }) => {
        const row = rowNamed(page, "Getting around");
        await expect(row.getByRole("link")).toHaveCount(0);
        await expect(row.getByText(/licen[cs]e/i)).toHaveCount(
            new Set(topicsWith("getting-around").records.map((r) => r.source.label)).size,
        );
        await expect(row).not.toContainText(/Open Government|OGL|Creative Commons/i);
    },
);

// ABOUT-05
Then(
    /^it shows "What it can't tell you" and "Coverage", quoted from the records$/,
    async ({ page }) => {
        const row = rowNamed(page, "Getting around");
        const { records } = topicsWith("getting-around");
        await expect(row.getByRole("heading", { name: "What it can’t tell you" })).toBeVisible();
        await expect(row.getByRole("heading", { name: "Coverage" })).toBeVisible();
        for (const text of new Set(records.flatMap((r) => [r.doesNotEstablish, r.coverage])))
            await expect(row.getByText(text, { exact: true })).toBeVisible();
    },
);

Then(
    /^it shows "Method" with the distance and walking methods quoted from the records$/,
    async ({ page }) => {
        const row = rowNamed(page, "Getting around");
        await expect(row.getByRole("heading", { name: "Method" })).toBeVisible();
        const methods = topicsWith("getting-around").records.flatMap((record) =>
            [record.value?.distanceMethod, record.value?.walkingMethod].filter(
                (m): m is string => m !== undefined,
            ),
        );
        expect(methods.length).toBeGreaterThan(0);
        // The record's own words, first letter capitalised for display only.
        for (const method of new Set(methods))
            await expect(
                row.getByText(method.charAt(0).toUpperCase() + method.slice(1), { exact: true }),
            ).toBeVisible();
    },
);

// B7-12: the line comes from the wording data's edgeDistanceMethod (read here from the file, worked into the sentence B7-06 approved).
Then(
    /^each topic that lists parks, "([^"]+)" and "([^"]+)", adds "([^"]+)", the method taken from the wording data/,
    async ({ page }, first: string, second: string, sentence: string) => {
        const { topics } = read<{ topics: { amenity: { edgeDistanceMethod: string } } }>(
            "area-record-wording",
        );
        expect(sentence).toBe(`Some distances are measured ${topics.amenity.edgeDistanceMethod}.`);
        for (const name of [first, second]) {
            const row = rowNamed(page, name);
            await row.locator("summary").click();
            await expect(row.getByText(sentence, { exact: true })).toBeVisible();
        }
    },
);

Then(
    /^a row whose record carries a link shows that link, "Radon" showing the record's own link$/,
    async ({ page }) => {
        const link = topicsWith("radon").records.find((record) => record.link)?.link;
        expect(link).toBeDefined();
        const row = rowNamed(page, "Radon");
        await row.locator("summary").click();
        const shown = row.getByRole("link", { name: new RegExp(link!.text.replace(/[()]/g, ".")) });
        await expect(shown).toHaveAttribute("href", link!.url);
        await expect(shown).toHaveAttribute("target", "_blank");
    },
);

// ABOUT-06
Then(
    /^the page shows none of "Cached", "Fallback", "Old", "Unavailable" or "Live"$/,
    async ({ page }) => {
        const text = await visibleText(page);
        for (const word of ["Cached", "Fallback", "Old", "Unavailable", "Live"])
            expect(text, word).not.toMatch(new RegExp(`\\b${word}\\b`));
    },
);

Then(
    /^it shows none of "verified", "safe" or "approved", except inside a record's own .+$/,
    async ({ page }) => {
        // visibleText leaves out data-never-statement paragraphs: the records' "What it can't tell you" sentences.
        const text = await visibleText(page);
        for (const word of ["verified", "safe", "approved"])
            expect(text, word).not.toMatch(new RegExp(`\\b${word}\\b`, "i"));
    },
);

// ABOUT-07
Then(
    /^the page lists no map layer, no energy certificate register entry, no City Explorer source, no "How priorities are checked" row and no "How At a glance is counted" row until At a glance ships$/,
    async ({ page }) => {
        const text = await visibleText(page);
        for (const absent of [
            "Noise",
            "Energy certificate register",
            "EPC register",
            "City Explorer",
            "How priorities are checked",
            "How At a glance is counted",
        ])
            expect(text, absent).not.toContain(absent);
    },
);

Then(/^no row says "We don't hold this yet"$/, async ({ page }) => {
    expect(await visibleText(page)).not.toMatch(/We don.t hold this yet/);
});

// ABOUT-08
When("the user works through About the data by keyboard", async ({ page }) => {
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const summaries = page.locator("details > summary");
    const count = await summaries.count();
    expect(count).toBe(expectedTopics().length);
    for (let i = 0; i < count; i++) {
        for (let tab = 0; tab < 80; tab++) {
            await page.keyboard.press("Tab");
            if (await summaries.nth(i).evaluate((el) => el === document.activeElement)) break;
        }
        await expect(summaries.nth(i)).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(page.locator("details").nth(i)).toHaveAttribute("open", "");
    }
});

Then(
    "every row can be reached and opened, and each target is at least 44 px high",
    async ({ page }) => {
        for (const summary of await page.locator("details > summary").all()) {
            const box = await summary.boundingBox();
            expect(box!.height).toBeGreaterThanOrEqual(44);
        }
    },
);

Then(
    /^the page content sits in the 1200 px rail and the register is one column at 390 px and two columns at 1440 px, with no sideways scroll$/,
    async ({ page }) => {
        const width = page.viewportSize()!.width;
        // The rail (updated 13 Dec 2026, #590): a 1200 px box including its gutters (20 px under 768, 32 px to 1023, 40 px from 1024), centred.
        const h1 = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
        const gutter = width < 768 ? 20 : width < 1024 ? 32 : 40;
        expect(Math.round(h1.x)).toBe(width > 1200 ? (width - 1200) / 2 + gutter : gutter);
        // The keyboard step above opened every row, and an open row spans the grid, so close them first.
        await page.evaluate(() => {
            for (const details of document.querySelectorAll("details")) details.open = false;
        });
        // Closed topic cards sit in one column on a phone and two from 768 px.
        const columns = await page
            .locator("details")
            .evaluateAll(
                (all) => new Set(all.map((el) => Math.round(el.getBoundingClientRect().x))).size,
            );
        expect(columns).toBe(width >= 768 ? 2 : 1);
        expect(
            await page.evaluate(
                () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
            ),
        ).toBe(true);
    },
);

Then("the dark theme keeps WCAG 2.2 AA contrast", async ({ page, theme, width }) => {
    // checkPage runs axe with WCAG 2.2 A and AA (its colour contrast rule included), the target sizes and the sideways scroll, in the run's theme.
    await page.evaluate(() => {
        for (const details of document.querySelectorAll("details")) details.open = true;
    });
    await checkPage(page, { theme, width });
    if (theme === "dark")
        expect(await page.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches)).toBe(
            true,
        );
});

// ABOUT-09
Then(/^the page shows no placeholder box and no draft marker \(OP-06\)$/, async ({ page }) => {
    await expect(page.locator("[data-placeholder-box], [data-placeholder]")).toHaveCount(0);
    await expect(page.getByText(/^Placeholder/)).toHaveCount(0);
});

// ABOUT-10 and ABOUT-11 (added 13 Dec 2026, #590). The chapters are the approved design's grouping, written out here as the reviewed example.
const CHAPTER_KEYS: { [chapter: string]: string[] } = {
    "Daily life": [
        "getting-around",
        "everyday-places",
        "places-of-worship",
        "schools",
        "family-view",
        "transport-connectivity",
        "green-space",
    ],
    "Safety & flood": ["planning-nearby", "flood", "crime", "radon"],
    "Homes & costs": ["sold-nearby", "broadband", "council-tax-by-band", "housing-affordability"],
    "Wider context": ["deprivation"],
};

When(/^the user chooses the "([^"]+)" tab with the keyboard$/, async ({ page }, name: string) => {
    const tabs = page.getByRole("tab");
    const first = tabs.first();
    for (let i = 0; i < 40; i++) {
        await page.keyboard.press("Tab");
        if (await first.evaluate((el) => el === document.activeElement)) break;
    }
    await expect(first).toBeFocused();
    const names = (await tabs.allTextContents()).map((text) => text.replace(/\s*\d+ topics$/, ""));
    const target = names.indexOf(name);
    expect(target).toBeGreaterThan(0);
    for (let i = 0; i < target; i++) await page.keyboard.press("ArrowRight");
});

Then(
    "the tab says it is selected and the register lists only the topics of that chapter, in the data's order",
    async ({ page }) => {
        await expect(page.getByRole("tab", { selected: true })).toContainText("Safety & flood");
        const wanted = expectedTopics()
            .filter((entry) => CHAPTER_KEYS["Safety & flood"]!.includes(entry.topic.key))
            .map((entry) => entry.topic.name);
        // Five in the approved design; four since air quality left Safety & flood (DA-52, #648).
        expect(wanted.length).toBe(4);
        await expect(page.locator("details > summary h3")).toHaveText(wanted);
    },
);

Then(
    'each chapter tab shows how many topics it holds, and "All" shows every topic',
    async ({ page }) => {
        const all = expectedTopics();
        await expect(
            page.getByRole("tab", { name: `All ${all.length} topics`, exact: true }),
        ).toBeVisible();
        for (const [chapter, keys] of Object.entries(CHAPTER_KEYS)) {
            const count = all.filter((entry) => keys.includes(entry.topic.key)).length;
            await expect(
                page.getByRole("tab", { name: `${chapter} ${count} topics`, exact: true }),
            ).toBeVisible();
        }
    },
);

When(
    /^the user chooses the stage "([^"]+)" with the keyboard$/,
    async ({ page }, label: string) => {
        const stage = page.locator(".about-stages button").filter({ hasText: label });
        for (let i = 0; i < 40; i++) {
            await page.keyboard.press("Tab");
            if (await stage.evaluate((el) => el === document.activeElement)) break;
        }
        await expect(stage).toBeFocused();
        await page.keyboard.press("Enter");
    },
);

Then("that stage says it is chosen and the other two do not", async ({ page }) => {
    const stages = page.locator(".about-stages button");
    await expect(stages).toHaveCount(3);
    await expect(stages.nth(2)).toHaveAttribute("aria-pressed", "true");
    await expect(stages.nth(0)).toHaveAttribute("aria-pressed", "false");
    await expect(stages.nth(1)).toHaveAttribute("aria-pressed", "false");
});

Then(
    /^the page still shows none of "verified", "safe" or "approved" outside a record's own denying sentence$/,
    async ({ page }) => {
        const text = await visibleText(page);
        for (const word of ["verified", "safe", "approved"])
            expect(text, word).not.toMatch(new RegExp(`\\b${word}\\b`, "i"));
    },
);
