import { expect, type Locator, type Page } from "@playwright/test";
import { Given, Then, When } from "../support/fixtures";
import {
    areaResultFor,
    sampleData,
    sampleFoundPostcode,
    topicRegistry,
} from "../support/area-answers";

// Check an area, B3 (#153): each topic's sheet or panel. Samples are answered from the bundled copies, so no request is made. Every
// expected figure and sentence is read from the records in postcode-area.json and the answers in area-result.json (rule 2); the way a
// value is worded is written out here from the specifications, not copied from the page's own code. The open detail is the element
// marked `data-topic-detail`: a bottom sheet at 390 px and a panel at 1440 px.

const NB1 = "NB1 4XY";
const NB7 = "NB7 1RR";
const PHONE = { width: 390, height: 900 };

type Rec = {
    id: string;
    postcode: string;
    topic: string;
    subtype?: string;
    status: string;
    label: string;
    value?: { [field: string]: unknown };
    doesNotEstablish: string;
    level: { kind: string; areaName?: string };
    source: { label: string };
};
const records = (postcode: string): Rec[] =>
    (sampleData().area as unknown as Rec[]).filter((record) => record.postcode === postcode);
const record = (id: string): Rec => {
    const found = (sampleData().area as unknown as Rec[]).find((entry) => entry.id === id);
    if (!found) throw new Error(`No record ${id}`);
    return found;
};
const values = (id: string) => record(id).value ?? {};
const text = (value: unknown) => String(value);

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
// "2026-07" as "July 2026".
const month = (value: unknown) => {
    const [year, number] = String(value).split("-");
    return `${MONTHS[Number(number) - 1]} ${year}`;
};
const grouped = (value: number | string) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
// The sample data's own tags, which the "Sample data" label already says.
const untagged = (value: unknown) =>
    String(value).replace(/\s*\((synthetic|synthetic example|to confirm from the download)\)/g, "");
const capital = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

const registry = () => topicRegistry();
const keyOf = (name: string) => {
    const topic = registry().find((entry) => entry.name === name);
    if (!topic) throw new Error(`No topic called ${name}`);
    return topic.key;
};
const row = (page: Page, key: string) => page.locator(`#topic-${key}`);
const rowButton = (page: Page, name: string) =>
    row(page, keyOf(name)).getByRole("button", { name, exact: true });
const detail = (page: Page) => page.locator("[data-topic-detail]");
const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const glance = (page: Page) => region(page, "At a glance");
const factOf = (page: Page, recordId: string): Locator =>
    detail(page).locator(`[data-record="${recordId}"]`);

const open = async (page: Page, postcode: string) => {
    await page.goto(`/area#postcode=${encodeURIComponent(postcode)}`);
    await expect(page.getByRole("heading", { level: 1, name: postcode })).toBeVisible();
};
const isSheet = (page: Page) => page.viewportSize()!.width < 1184;

/** Closes the open topic, as a visitor does. */
async function closeTopic(page: Page) {
    await detail(page).getByRole("button", { name: "Close" }).click();
    await expect(detail(page)).toHaveCount(0);
}
/** Opens a topic from its row (closing another first: on a phone the sheet covers the rows). */
async function openTopic(page: Page, name: string) {
    const heading = detail(page).getByRole("heading", { level: 2, name, exact: true });
    if (await heading.isVisible()) return;
    if (await detail(page).count()) await closeTopic(page);
    await rowButton(page, name).click();
    await expect(heading).toBeVisible();
}

// ---- Givens ----

Given("the result for a sample postcode is open on a phone", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await open(page, sampleFoundPostcode());
});
Given("a topic sheet is open on a phone", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await open(page, sampleFoundPostcode());
    await openTopic(page, "Flood");
    await expect(page.getByRole("dialog", { name: "Flood" })).toBeVisible();
});
Given("a topic is open", async ({ page }) => {
    await open(page, NB1);
    await openTopic(page, "Flood");
});
Given("a topic with no reviewed explanation text is open", async ({ page }) => {
    // None of the topics has one yet (the registry's reviewed texts are not written, AI-12).
    await open(page, NB1);
    await openTopic(page, "Deprivation");
});
Given("a topic has a gap and fixed check-in-person items", async ({ page }) => {
    // NB1 4XY's Everyday places has the childcare gap (AMENITY-6) and three check-in-person items.
    await open(page, NB1);
});

// ---- When ----

When(/^the visitor opens "((?!Things to check|\/)[^"]+)"$/, async ({ page }, name: string) => {
    await openTopic(page, name);
});
When(
    /^the visitor opens "([^"]+)" and then "([^"]+)"$/,
    async ({ page }, first: string, second: string) => {
        await openTopic(page, first);
        await openTopic(page, second);
    },
);
When("the visitor opens a topic", async ({ page }) => {
    await openTopic(page, "Schools");
});
When("the visitor opens the topic", async ({ page }) => {
    await openTopic(page, "Everyday places");
});
// "Then it reads "Explanation not yet available"" is the shared "it reads" step (landing-sections.steps.ts): it needs that exact text on the
// page. Here the text sits under the Explain this heading, and no "Ask more about this" link is offered under it (TOPIC-24).
When("the visitor looks at Explain this", async ({ page }) => {
    const section = detail(page).getByRole("heading", { name: "Explain this" }).locator("..");
    await expect(section).toContainText("Explanation not yet available");
    await expect(detail(page).getByText(/ask more about this/i)).toHaveCount(0);
});
When("the visitor presses Escape or the phone's Back", async ({ page }) => {
    // Escape closes the sheet and returns focus to its row; Back closes it again (it is one history entry).
    await page.keyboard.press("Escape");
    await expect(detail(page)).toHaveCount(0);
    await expect(rowButton(page, "Flood")).toBeFocused();
    await rowButton(page, "Flood").click();
    await expect(page.getByRole("dialog", { name: "Flood" })).toBeVisible();
    await page.goBack();
    await expect(detail(page)).toHaveCount(0);
});
When("the visitor opens a count", async ({ page }) => {
    // The Found count: "N found →" in the desktop counts line, "See them →" on the Found tile on a phone.
    await glance(page)
        .getByRole("button", { name: /^(\d+ found|See them)/ })
        .first()
        .click();
    await expect(region(page, "Topics with facts")).toBeVisible();
});

// ---- TOPIC-02, TOPIC-15, TOPIC-16, GLANCE-07, TOPIC-24 ----

Then(/^a bottom sheet opens with a "Close" control$/, async ({ page }) => {
    const sheet = page.getByRole("dialog", { name: "Schools" });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Close" })).toBeVisible();
    // It sits at the bottom of the screen and spans its width.
    // The sheet's own box (its bordered container), not the dialog inside it.
    // The sheet rises when it opens (#585, 250 ms), so wait for every animation in it to finish before measuring: mid-rise it sits a few px low.
    await sheet
        .locator("xpath=..")
        .evaluate((el) =>
            Promise.all(el.getAnimations({ subtree: true }).map((animation) => animation.finished)),
        );
    const box = (await sheet.locator("xpath=..").boundingBox())!;
    expect(Math.round(box.x + box.width)).toBe(PHONE.width);
    expect(Math.round(box.y + box.height)).toBe(PHONE.height);
});
Then("the sheet closes", async ({ page }) => {
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page).not.toHaveURL(/&topic=/);
});
Then("focus returns to the row that opened it", async ({ page }) => {
    await expect(rowButton(page, "Flood")).toBeFocused();
});
Then(
    /^the "#" part of the address names that topic, as it does the postcode \(AREA-03\), so the link opens the result with that topic open \(B14\)$/,
    async ({ page }) => {
        await expect(page).toHaveURL(/#postcode=NB1%204XY&topic=flood$/);
        const link = page.url();
        // A new visit to the same link opens the result with the topic open.
        await page.goto("about:blank");
        await page.goto(link);
        await expect(page.locator("h1", { hasText: NB1 })).toBeVisible();
        await expect(detail(page).getByRole("heading", { level: 2, name: "Flood" })).toBeVisible();
        // The postcode is not in the page's own address outside the fragment.
        expect(new URL(link).search).toBe("");
        expect(new URL(link).pathname).toBe("/area");
        // On desktop it is one topic at a time, and a second one replaces the first.
        if (!isSheet(page)) {
            await rowButton(page, "Schools").click();
            await expect(detail(page)).toHaveCount(1);
            await expect(page).toHaveURL(/&topic=schools$/);
            // The panel stays in view as the page scrolls (Codex P2 on #499): its column fills the grid row, so `sticky` has room. Scroll
            // until the end of the list-and-panel row meets the bottom of the window; the panel should then sit 1rem (16 px) from the top.
            await detail(page).evaluate((panel) => {
                const grid = panel.closest(".grid") as HTMLElement;
                window.scrollTo(
                    0,
                    grid.getBoundingClientRect().bottom + window.scrollY - window.innerHeight,
                );
            });
            const panel = detail(page).locator("xpath=ancestor::aside[1]");
            await expect
                .poll(async () => Math.round((await panel.boundingBox())?.y ?? -1))
                .toBe(16);
        }
    },
);
Then(/^the list of that count's items opens, each item opening its topic$/, async ({ page }) => {
    const list = region(page, "Topics with facts");
    const names = await list.getByRole("link").allTextContents();
    expect(names.length).toBeGreaterThan(0);
    // Each item opens its own topic: the first and the last, one after the other.
    for (const name of [names[0]!, names[names.length - 1]!]) {
        await list.getByRole("link", { name, exact: true }).click();
        await expect(
            detail(page).getByRole("heading", { level: 2, name, exact: true }),
        ).toBeVisible();
        await expect(page).toHaveURL(new RegExp(`&topic=${keyOf(name)}$`));
        await closeTopic(page);
        if (!(await list.isVisible())) await glance(page).getByRole("button").first().click();
    }
});

// ---- TOPIC-04, TOPIC-13, TOPIC-23, TOPIC-46: Schools ----

Then(
    /^each school is listed with its phase and type quoted from its school record in `postcode-area\.json` \(`NB1-4XY-AREA-SCHOOL-1` and `-2`\), and its distance and walking time quoted from `area-result\.json`$/,
    async ({ page }) => {
        const distances = areaResultFor(NB1).distances;
        for (const id of ["NB1-4XY-AREA-SCHOOL-1", "NB1-4XY-AREA-SCHOOL-2"]) {
            const school = values(id);
            const distance = distances.find((entry) => entry.recordId === id)!;
            const fact = factOf(page, id);
            await expect(
                fact.getByRole("heading", { name: untagged(school.name), exact: true }),
            ).toBeVisible();
            await expect(fact).toContainText(
                `${capital(text(school.phase))} school · ${distance.display} · ${text(school.walkingMinutes)} min walk`,
            );
            await expect(fact).toContainText(capital(text(school.schoolType)));
        }
    },
);
Then("each school shows its inspection date and framework", async ({ page }) => {
    for (const id of ["NB1-4XY-AREA-SCHOOL-INSPECTION-1", "NB1-4XY-AREA-SCHOOL-INSPECTION-2"]) {
        const inspection = values(id);
        await expect(factOf(page, id)).toContainText(
            `Inspected ${month(inspection.inspectionDate)} · ${untagged(inspection.framework)}`,
        );
    }
});
Then(
    /^the admissions figures are quoted from records "NB1-4XY-AREA-SCHOOL-DEMAND-1" and "NB1-4XY-AREA-SCHOOL-DEMAND-2"$/,
    async ({ page }) => {
        for (const id of ["NB1-4XY-AREA-SCHOOL-DEMAND-1", "NB1-4XY-AREA-SCHOOL-DEMAND-2"]) {
            const demand = values(id);
            await expect(factOf(page, id)).toContainText(
                `${text(demand.applications)} applications, ${text(demand.placesOffered)} places offered, ${text(demand.publishedPlaceNumber)} places published`,
            );
        }
    },
);
Then(
    /^each school's admissions line names the admission year and quotes the applications, the places offered and the published place number from its record \("NB1-4XY-AREA-SCHOOL-DEMAND-1" and "-2"\), as facts about a past year$/,
    async ({ page }) => {
        for (const id of ["NB1-4XY-AREA-SCHOOL-DEMAND-1", "NB1-4XY-AREA-SCHOOL-DEMAND-2"]) {
            const demand = values(id);
            await expect(factOf(page, id)).toContainText(
                `Admissions ${text(demand.admissionYear)}: ${text(demand.applications)} applications, ${text(demand.placesOffered)} places offered, ${text(demand.publishedPlaceNumber)} places published`,
            );
        }
    },
);
Then(
    /^it says these figures describe a past year and do not establish a place or the chance of one \(part of the fact's own words, PD-16\)$/,
    async ({ page }) => {
        for (const id of ["NB1-4XY-AREA-SCHOOL-DEMAND-1", "NB1-4XY-AREA-SCHOOL-DEMAND-2"]) {
            await expect(factOf(page, id)).toContainText(record(id).doesNotEstablish);
        }
    },
);
Then(
    /^no "chance", "likelihood", "likely", "good chance" or "competitive" label, no percentage and no ratio of applications to places is shown \(rule 2, rule 4\)$/,
    async ({ page }) => {
        for (const id of ["NB1-4XY-AREA-SCHOOL-DEMAND-1", "NB1-4XY-AREA-SCHOOL-DEMAND-2"]) {
            // The record's own limit says a past year "does not establish ... the chance of a place": it is the record's words, not a label of ours.
            const fact = factOf(page, id);
            const shown = (await fact.innerText()).replace(record(id).doesNotEstablish, "");
            expect(shown).not.toMatch(/chance|likelihood|likely|competitive|%|ratio/i);
        }
        const demands = ["NB1-4XY-AREA-SCHOOL-DEMAND-1", "NB1-4XY-AREA-SCHOOL-DEMAND-2"].map((id) =>
            values(id),
        );
        for (const demand of demands) {
            // A ratio of applications to places would be one of these figures divided: none is on the page.
            const ratio = (Number(demand.applications) / Number(demand.placesOffered)).toFixed(2);
            expect(await detail(page).innerText()).not.toContain(ratio);
        }
    },
);
Then(
    /^the inspection date of record "NB1-4XY-AREA-SCHOOL-INSPECTION-1" stays shown as the fact$/,
    async ({ page }) => {
        expect(record("NB1-4XY-AREA-SCHOOL-INSPECTION-1").status).toBe("stale");
        await expect(factOf(page, "NB1-4XY-AREA-SCHOOL-INSPECTION-1")).toContainText(
            `Inspected ${month(values("NB1-4XY-AREA-SCHOOL-INSPECTION-1").inspectionDate)}`,
        );
    },
);
Then(
    /^no status word or badge \(such as Old or stale\) is shown beside it; the source's date is on About the data \(FE-33, FE-35\)$/,
    async ({ page }) => {
        const inspection = factOf(page, "NB1-4XY-AREA-SCHOOL-INSPECTION-1");
        const shown = await inspection.innerText();
        expect(shown).not.toMatch(/\b(old|stale|out of date|outdated|expired|cached|fallback)\b/i);
        await expect(inspection.locator("[data-badge]")).toHaveCount(0);
        // Report a problem keeps an empty live region in each fact (C2) so screen readers announce its answer; only a status with
        // words in it would be a status word.
        await expect(inspection.locator("[role='status']").filter({ hasText: /\S/ })).toHaveCount(
            0,
        );
    },
);

// ---- TOPIC-06, TOPIC-21, TOPIC-22: Recorded crime ----

const CRIME_CATEGORIES: { [category: string]: string } = {
    "anti-social-behaviour": "Anti-social behaviour",
    shoplifting: "Shoplifting",
    burglary: "Burglary",
    "bicycle-theft": "Bicycle theft",
    "vehicle-crime": "Vehicle crime",
};
Then(
    /^counts by month and category are quoted from records "NB1-4XY-AREA-CRIME-1" and "NB1-4XY-AREA-CRIME-2"$/,
    async ({ page }) => {
        for (const id of ["NB1-4XY-AREA-CRIME-1", "NB1-4XY-AREA-CRIME-2"]) {
            const crime = values(id);
            const counts = crime.counts as { category: string; count: number }[];
            const fact = factOf(page, id).first();
            await expect(
                fact.getByRole("heading", { name: month(crime.month), exact: true }),
            ).toBeVisible();
            expect(await fact.getByRole("term").allTextContents()).toEqual(
                counts.map((entry) => CRIME_CATEGORIES[entry.category]),
            );
            expect(await fact.getByRole("definition").allTextContents()).toEqual(
                counts.map((entry) => String(entry.count)),
            );
        }
    },
);
Then(/^the area covered reads "within 1 mile"$/, async ({ page }) => {
    await expect(detail(page)).toContainText(/within 1 mile/i);
    await expect(factOf(page, "NB1-4XY-AREA-CRIME-1").first()).toContainText("Within 1 mile");
});
Then("the neighbourhood team is named", async ({ page }) => {
    const team = values("NB1-4XY-AREA-CRIME-1").neighbourhoodTeam as {
        name: string;
        force: string;
    };
    await expect(detail(page)).toContainText(`${untagged(team.name)}, ${untagged(team.force)}`);
});
Then(/^no map is shown for the topic \(B5\)$/, async ({ page }) => {
    await expect(detail(page).getByRole("img")).toHaveCount(0);
    await expect(detail(page).locator("canvas, iframe, [data-map]")).toHaveCount(0);
    await expect(detail(page).getByText(/\bmap\b/i)).toHaveCount(0);
});
Then(
    /^the Flood panel draws no map of its own; flood outlines are on the Map screen's 2D map \(MAP-19\)$/,
    async ({ page }) => {
        await expect(detail(page).getByRole("img")).toHaveCount(0);
        await expect(detail(page).locator("canvas, iframe, [data-map]")).toHaveCount(0);
        await expect(detail(page).getByText(/\bmap\b/i)).toHaveCount(0);
    },
);

// ---- TOPIC-07: Deprivation ----

Then(
    /^one sentence quotes the decile and rank from record "NB1-4XY-AREA-DEPRIVATION-RANK-1"$/,
    async ({ page }) => {
        const rank = values("NB1-4XY-AREA-DEPRIVATION-RANK-1");
        await expect(detail(page)).toContainText(
            `Decile ${text(rank.decile)} of 10 for ${text(rank.domain)} deprivation (${text(rank.edition)})`,
        );
        await expect(detail(page)).toContainText(
            `${grouped(text(rank.rank))} of ${grouped(text(rank.ofAreas))}`,
        );
    },
);
Then("the sentence says which end is most deprived", async ({ page }) => {
    await expect(detail(page)).toContainText(
        "where 1 is the most deprived tenth of neighbourhoods in England",
    );
});
Then(/^it says "compared with other neighbourhoods"$/, async ({ page }) => {
    await expect(detail(page)).toContainText("compared with other neighbourhoods");
});
Then(
    /^it says it describes the neighbourhood, not this street or home \(decision 0054, DA-17\)$/,
    async ({ page }) => {
        await expect(detail(page)).toContainText("not a measure of this street or home");
        await expect(detail(page)).toContainText(
            `Neighbourhood: ${untagged(record("NB1-4XY-AREA-DEPRIVATION-RANK-1").level.areaName)}`,
        );
    },
);

// ---- TOPIC-08, TOPIC-17, TOPIC-18, TOPIC-25, TOPIC-50: Flood ----

Then(
    /^it reads "Flood warnings change hour by hour, so we don't keep a copy\." followed by the link "Check GOV\.UK flood warnings ↗" to "https:\/\/check-for-flooding\.service\.gov\.uk\/"$/,
    async ({ page }) => {
        await expect(detail(page)).toContainText(
            "Flood warnings change hour by hour, so we don't keep a copy.",
        );
        const link = detail(page).getByRole("link", { name: "Check GOV.UK flood warnings ↗" });
        await expect(link).toHaveAttribute("href", "https://check-for-flooding.service.gov.uk/");
        await expect(link).toHaveAttribute("rel", /noreferrer/);
    },
);
Then("it shows no warning status and no check time", async ({ page }) => {
    const shown = await detail(page).innerText();
    expect(shown).not.toMatch(/\b\d{1,2}:\d{2}\b/);
    expect(shown).not.toMatch(/in force|no warnings|issued|checked at|last checked|updated/i);
});
Then("the long-term flood risk link is shown", async ({ page }) => {
    await expect(
        detail(page).getByRole("link", { name: "Check your long-term flood risk (gov.uk) ↗" }),
    ).toHaveAttribute("href", "https://www.gov.uk/check-long-term-flood-risk");
});

type FloodCount = { category: string; propertyType: string; properties: number };
async function floodCountsAreQuoted(page: Page) {
    const flood = values("NB1-4XY-AREA-FLOOD-RISK-POSTCODE-1");
    const counts = flood.counts as FloodCount[];
    const fact = factOf(page, "NB1-4XY-AREA-FLOOD-RISK-POSTCODE-1");
    // "Medium (to confirm from the download)" reads "Medium likelihood"; "non-residential" reads "Non-residential properties".
    expect(await fact.getByRole("term").allTextContents()).toEqual(
        counts.map(
            (entry) =>
                `${untagged(entry.category)} likelihood${capital(untagged(entry.propertyType))} properties`,
        ),
    );
    expect(await fact.getByRole("definition").allTextContents()).toEqual(
        counts.map((entry) => String(entry.properties)),
    );
    return { flood, counts, fact };
}
Then(
    /^the properties-by-likelihood counts are quoted from record "NB1-4XY-AREA-FLOOD-RISK-POSTCODE-1"$/,
    async ({ page }) => {
        await floodCountsAreQuoted(page);
    },
);
Then(
    /^the counts of properties by likelihood category and property type are quoted from record "NB1-4XY-AREA-FLOOD-RISK-POSTCODE-1" as published, with the flood type named$/,
    async ({ page }) => {
        const { flood, fact } = await floodCountsAreQuoted(page);
        await expect(fact).toContainText(untagged(flood.source));
    },
);
Then(
    /^no single band, "low risk", "high risk" or "safe" verdict for the postcode or the home is shown, and the types are not added together \(DA-16\)$/,
    async ({ page }) => {
        const counts = values("NB1-4XY-AREA-FLOOD-RISK-POSTCODE-1").counts as FloodCount[];
        const shown = await detail(page).innerText();
        expect(shown).not.toMatch(/\bsafe\b|low risk|high risk|verdict|\btotal\b/i);
        const total = counts.reduce((sum, entry) => sum + entry.properties, 0);
        const figures = await factOf(page, "NB1-4XY-AREA-FLOOD-RISK-POSTCODE-1")
            .getByRole("definition")
            .allTextContents();
        expect(figures).not.toContain(String(total));
    },
);
Then(
    /^it says the counts are not a property-level result \(in "How we got this", FE-34; the record's limit\)$/,
    async ({ page }) => {
        await expect(page.locator("#how-we-got-this")).toContainText(
            record("NB1-4XY-AREA-FLOOD-RISK-POSTCODE-1").doesNotEstablish,
        );
    },
);
Then(
    /^the flood risk by postcode \(record "NB7-1RR-AREA-FLOOD-RISK-POSTCODE-1", source-failed\) reads "Not known right now"$/,
    async ({ page }) => {
        expect(record("NB7-1RR-AREA-FLOOD-RISK-POSTCODE-1").status).toBe("source-failed");
        await expect(detail(page).getByText("Not known right now", { exact: true })).toBeVisible();
    },
);
Then(/^it says this is not the same as no flood risk \(rule 7, AREA-14\)$/, async ({ page }) => {
    await expect(detail(page)).toContainText("This is not the same as no flood risk.");
});
Then(/^no risk figure from an old copy is shown \(AREA-07, FE-38\)$/, async ({ page }) => {
    await expect(detail(page).getByRole("definition")).toHaveCount(0);
    await expect(detail(page).getByRole("term")).toHaveCount(0);
    expect(await detail(page).innerText()).not.toMatch(/likelihood|properties/i);
});
Then(
    /^a failed lookup reads "Not known right now" and says this is not the same as no risk \(record "NB7-1RR-AREA-FLOOD-RISK-POSTCODE-1", TOPIC-25\)$/,
    async ({ page }) => {
        await open(page, NB7);
        await openTopic(page, "Flood");
        await expect(detail(page).getByText("Not known right now", { exact: true })).toBeVisible();
        await expect(detail(page)).toContainText("This is not the same as no flood risk.");
    },
);

// ---- TOPIC-10, TOPIC-28: What to do next ----

Then(/^"What to do next" lists the gap question$/, async ({ page }) => {
    const questions = areaResultFor(NB1).glance.questions;
    expect(questions).toHaveLength(1);
    await expect(
        detail(page).getByRole("heading", { name: "What to do next" }).locator(".."),
    ).toContainText(questions[0]!.text);
});
Then(/^it lists every check-in-person item for the topic \(FE-39\)$/, async ({ page }) => {
    const topic = registry().find((entry) => entry.key === "everyday-places")!;
    const section = detail(page).getByRole("heading", { name: "What to do next" }).locator("..");
    for (const item of topic.checkInPerson ?? []) await expect(section).toContainText(item);
    await expect(section.getByRole("listitem")).toHaveCount((topic.checkInPerson ?? []).length + 1);
});
Then(
    /^"What to do next" lists the check in person "([^"]+)" and "([^"]+)"$/,
    async ({ page }, first: string, second: string) => {
        const radon = registry().find((entry) => entry.key === "radon")!;
        expect(radon.checkInPerson).toEqual([first, second]);
        const section = detail(page)
            .getByRole("heading", { name: "What to do next" })
            .locator("..");
        await expect(section).toContainText(first);
        await expect(section).toContainText(second);
    },
);
Then(
    /^the gap question "([^"]+)" appears in Questions to ask only when radon is not known for the postcode \(FE-39, FE-69\)$/,
    async ({ page }, question: string) => {
        // NB1 4XY: radon is recorded, so the question is not asked, here or in the topic.
        expect(areaResultFor(NB1).glance.questions.map((entry) => entry.text)).not.toContain(
            question,
        );
        await expect(
            detail(page).getByRole("heading", { name: "What to do next" }).locator(".."),
        ).not.toContainText(question);
        // On a phone the sheet hides the page behind it: close it to reach the counts.
        await closeTopic(page);
        await questionsCount(page).click();
        await expect(region(page, "Questions to ask")).not.toContainText(question);
        // NB7 1RR: the lookup failed, so it is asked.
        expect(areaResultFor(NB7).glance.questions.map((entry) => entry.text)).toContain(question);
        await open(page, NB7);
        await questionsCount(page).click();
        await expect(region(page, "Questions to ask")).toContainText(question);
    },
);

// The Questions to ask count: a button named for it in the desktop counts line, and the last "See them →" tile on a phone.
const questionsCount = (page: Page) =>
    page.viewportSize()!.width < 768
        ? glance(page)
              .getByRole("button", { name: /^See them/ })
              .last()
        : glance(page).getByRole("button", { name: /Questions to ask/ });

// ---- TOPIC-27, TOPIC-31: Radon, Broadband ----

Then(
    /^the fact reads "Radon potential: " followed by the class and "edition" quoted from record "NB1-4XY-AREA-RADON-1" as published$/,
    async ({ page }) => {
        const radon = values("NB1-4XY-AREA-RADON-1");
        await expect(detail(page)).toContainText(
            `Radon potential: ${text(radon.classLabel)}, ${text(radon.edition)} edition`,
        );
    },
);
Then(/^the area it covers reads "The 1 km square around this postcode"$/, async ({ page }) => {
    await expect(factOf(page, "NB1-4XY-AREA-RADON-1")).toContainText(
        "The 1 km square around this postcode",
    );
});
Then(/^the limit reads "(Indicative, not definitive[^"]+)"$/, async ({ page }, limit: string) => {
    expect(record("NB1-4XY-AREA-RADON-1").doesNotEstablish).toBe(limit);
    await expect(factOf(page, "NB1-4XY-AREA-RADON-1")).toContainText(limit);
});
Then(
    /^the link "Get a radon report for an address from UKradon \(paid\) ↗" is shown$/,
    async ({ page }) => {
        await expect(
            detail(page).getByRole("link", {
                name: "Get a radon report for an address from UKradon (paid) ↗",
            }),
        ).toHaveAttribute("href", "https://www.ukradon.org/services/address_search");
    },
);
Then(
    /^the source stamp is "BGS and UKHSA" \(the short name was approved by the founder on 18 Nov 2026, FE-69\)$/,
    async ({ page }) => {
        // FE-107 (founder, 6 Dec 2026) supersedes the short name: a stamp is the record's own source label, with no link, until the
        // licence register records each source. The scenario's words are left as written (AREA-26 is handled the same way).
        const stamp = detail(page).locator("[data-stamp]");
        await expect(stamp).toHaveCount(1);
        await expect(stamp).toHaveText(record("NB1-4XY-AREA-RADON-1").source.label);
        expect(await stamp.evaluate((el) => el.tagName)).toBe("SPAN");
        await expect(detail(page).locator("[data-stamp] a")).toHaveCount(0);
    },
);
Then(
    /^no per-home radon level, verdict or "safe" or "low risk" label is shown$/,
    async ({ page }) => {
        const shown = await detail(page).innerText();
        expect(shown).not.toMatch(/\bsafe\b|low risk|verdict|your home's radon level/i);
    },
);
Then(
    /^the fact reads "Gigabit-capable broadband available at " followed by the percentage, "of all premises" or "of residential premises", and the snapshot month in brackets, all quoted from record "NB1-4XY-AREA-BROADBAND-COVERAGE-1"$/,
    async ({ page }) => {
        const broadband = values("NB1-4XY-AREA-BROADBAND-COVERAGE-1");
        await expect(detail(page)).toContainText(
            `Gigabit-capable broadband available at ${text(broadband.gigabitCapablePercent)}% of ${text(broadband.premises)} premises (${month(broadband.snapshot)} snapshot)`,
        );
    },
);
Then(/^the area it covers reads "This postcode"$/, async ({ page }) => {
    await expect(factOf(page, "NB1-4XY-AREA-BROADBAND-COVERAGE-1")).toContainText("This postcode");
});
Then(
    /^the limit reads "(The share of premises in this postcode[^"]+)"$/,
    async ({ page }, limit: string) => {
        expect(record("NB1-4XY-AREA-BROADBAND-COVERAGE-1").doesNotEstablish).toBe(limit);
        await expect(factOf(page, "NB1-4XY-AREA-BROADBAND-COVERAGE-1")).toContainText(limit);
    },
);
Then(
    /^no download speed, full-fibre claim or "fast" or "slow" label is shown$/,
    async ({ page }) => {
        // The record's own limit says it "can't say whether a home has full fibre": it is a limit, not a claim.
        const limit = record("NB1-4XY-AREA-BROADBAND-COVERAGE-1").doesNotEstablish;
        const shown = (await detail(page).innerText()).replace(limit, "");
        expect(shown).not.toMatch(/full.?fibre|\bfast\b|\bslow\b|download|mbit|mbps/i);
    },
);
Then(
    /^a postcode with no record reads "No broadband coverage figure for this postcode in this source", never zero \(rule 7\)$/,
    async ({ page }) => {
        await open(page, NB7);
        await openTopic(page, "Broadband");
        await expect(detail(page)).toContainText(
            "No broadband coverage figure for this postcode in this source",
        );
        await expect(detail(page).getByRole("definition")).toHaveCount(0);
        expect(await detail(page).innerText()).not.toMatch(/\b0\s?%/);
    },
);

// ---- TOPIC-44: buses ----

const buses = () => areaResultFor(NB1).busesPerHour;

Then(
    /^each bus stop lists its routes, each with its number, where it goes \(the record's destination\) and how often on weekdays: "<n> an hour at 8am, <n> at midday", both counts quoted from `area-result\.json` `busesPerHour` \(DA-18\)$/,
    async ({ page }) => {
        const departures = records(NB1).filter((entry) => entry.topic === "bus-departures");
        expect(departures).toHaveLength(4);
        for (const departure of departures) {
            const route = departure.value!;
            const at = (hour: number) =>
                buses().find(
                    (entry) =>
                        entry.stopItemId === route.stopItemId &&
                        entry.routeNumber === route.routeNumber &&
                        entry.destination === route.destination &&
                        entry.hour === hour,
                )!.count;
            const stop = factOf(page, text(route.stopItemId));
            const card = stop.locator(`[data-record="${departure.id}"]`);
            await expect(card).toContainText(
                `Route ${text(route.routeNumber)} to ${untagged(route.destination)}`,
            );
            await expect(card).toContainText(`${at(8)} an hour at 8am, ${at(12)} at midday`);
        }
    },
);
Then(
    /^no stop total, no average and no "buses an hour" figure for the stop is shown$/,
    async ({ page }) => {
        const shown = await detail(page).innerText();
        expect(shown).not.toMatch(/buses an hour|\btotal\b|average|per hour/i);
    },
);
Then(
    /^the line says the count is of the timetable and does not say a bus runs on time \(in "How we got this", not under the fact, FE-34; the record's limit\)$/,
    async ({ page }) => {
        const limit = record("NB1-4XY-AREA-BUS-DEPARTURES-1").doesNotEstablish;
        await expect(page.locator("#how-we-got-this")).toContainText(limit);
        // Not under the fact: the detail itself does not carry it.
        await expect(detail(page)).not.toContainText(limit);
    },
);
Then(
    /^a stop with no recorded departures reads "No departure times recorded for <the stop's name>", never zero buses \(rule 7, record "NB7-1RR-AREA-BUS-DEPARTURES-1"\)$/,
    async ({ page }) => {
        await open(page, NB7);
        await openTopic(page, "Getting around");
        const stop = untagged(values("NB7-1RR-AREA-TRANSPORT-STOP-1").stopName);
        await expect(detail(page)).toContainText(`No departure times recorded for ${stop}`);
        expect(await detail(page).innerText()).not.toMatch(/\b0 an hour|0 buses/);
    },
);

// ---- TOPIC-48: green space ----

Then(
    /^the fact quotes the published figure and edition from record "NB1-4XY-AREA-GREEN-SPACE-1" as published, with the area it covers named by quoting the record's level `areaName` \(for example "Northbridge Central 003 \(synthetic\)" for record "NB1-4XY-AREA-GREEN-SPACE-1"\)$/,
    async ({ page }) => {
        const green = values("NB1-4XY-AREA-GREEN-SPACE-1");
        const fact = factOf(page, "NB1-4XY-AREA-GREEN-SPACE-1");
        await expect(fact).toContainText(untagged(green.publishedFigure));
        await expect(fact).toContainText(untagged(green.edition));
        await expect(fact).toContainText(
            `Neighbourhood: ${untagged(record("NB1-4XY-AREA-GREEN-SPACE-1").level.areaName)}`,
        );
    },
);
Then(
    /^it says the Accessible Greenspace Standard is a voluntary standard, not a judgement$/,
    async ({ page }) => {
        await expect(detail(page)).toContainText(
            "The Accessible Greenspace Standard is a voluntary standard, not a judgement.",
        );
    },
);
Then(
    /^it says the figure is for the neighbourhood around this postcode, not this street or home, in the fact's own words \(DA-17\), and never that it is measured from the postcode or the home \(DA-14: a figure is never relabelled to a level its source does not publish\)$/,
    async ({ page }) => {
        await expect(detail(page)).toContainText(
            "The figure is for the neighbourhood around this postcode, not this street or home.",
        );
        expect(await detail(page).innerText()).not.toMatch(
            /measured from|from the postcode|from the home|from your home/i,
        );
    },
);
Then(
    /^no "good", "poor", "pass" or "fail" label and no score of ours is shown \(decision 0054\)$/,
    async ({ page }) => {
        expect(await detail(page).innerText()).not.toMatch(/\b(good|poor|pass|fail|score)\b/i);
    },
);
Then(
    /^an area the source does not cover reads the record's own gap line, "Accessible Greenspace Standard not covered for this area" \(record "NB7-1RR-AREA-GREEN-SPACE-1"; wording proposed, FE-73 pattern\), never zero green space \(rule 7\)$/,
    async ({ page }) => {
        await open(page, NB7);
        await openTopic(page, "Green space");
        await expect(detail(page)).toContainText(record("NB7-1RR-AREA-GREEN-SPACE-1").label);
        await expect(detail(page)).toContainText(
            "Accessible Greenspace Standard not covered for this area",
        );
        expect(await detail(page).innerText()).not.toMatch(/\b0\b/);
    },
);

// ---- TOPIC-52: council tax ----

const pounds = (amount: string) => {
    const [whole = "0", pence = "00"] = amount.split(".");
    return pence === "00" || pence === ""
        ? `£${grouped(whole)}`
        : `£${grouped(whole)}.${pence.padEnd(2, "0")}`;
};
Then(
    /^the eight charges \(bands A to H\) are quoted from record "NB1-4XY-AREA-COUNCIL-TAX-1" with the tax year and the council's name$/,
    async ({ page }) => {
        const tax = values("NB1-4XY-AREA-COUNCIL-TAX-1");
        const bands = tax.bands as { band: string; annualCharge: string }[];
        expect(bands).toHaveLength(8);
        const fact = factOf(page, "NB1-4XY-AREA-COUNCIL-TAX-1");
        expect(await fact.getByRole("term").allTextContents()).toEqual(
            bands.map((entry) => `Band ${entry.band}`),
        );
        expect(await fact.getByRole("definition").allTextContents()).toEqual(
            bands.map((entry) => pounds(entry.annualCharge)),
        );
        await expect(fact).toContainText(`Tax year ${text(tax.taxYear)}`);
        await expect(fact).toContainText(untagged(tax.authorityName));
    },
);
Then(
    /^the area it covers reads "Council area: " followed by the council's name \(DA-14\)$/,
    async ({ page }) => {
        const name = untagged(record("NB1-4XY-AREA-COUNCIL-TAX-1").level.areaName);
        await expect(factOf(page, "NB1-4XY-AREA-COUNCIL-TAX-1")).toContainText(
            `Council area: ${name}`,
        );
    },
);
Then(
    /^it says the charges "may include parish charges" \(part of the fact's own words, as DA-17 words a rank\), so a home's bill can be higher or lower$/,
    async ({ page }) => {
        await expect(detail(page)).toContainText(
            "The charges may include parish charges, so a home's bill can be higher or lower.",
        );
    },
);
Then(
    /^it says the charges do not establish which band a home is in or the bill for it \(in "How we got this", FE-34; the record's limit\), and the band of a home is the "Check this" row of TOPIC-37$/,
    async ({ page }) => {
        await expect(page.locator("#how-we-got-this")).toContainText(
            record("NB1-4XY-AREA-COUNCIL-TAX-1").doesNotEstablish,
        );
        // The band of a home is the "Check this" row under Not yet covered here (TOPIC-37), not part of this topic.
        await expect(page.locator("#not-yet-covered")).toContainText("Council tax band");
    },
);
Then(/^no band is picked for the postcode and no bill is worked out here$/, async ({ page }) => {
    const shown = await detail(page).innerText();
    expect(shown).not.toMatch(/your band|your bill|per month|a month|total/i);
    await expect(detail(page).locator("[aria-selected='true'], [aria-checked='true']")).toHaveCount(
        0,
    );
});

// ---- TOPIC-54: air quality and connectivity ----

Then(
    /^Air quality quotes the pollutant, year, concentration and unit of records "NB1-4XY-AREA-AIR-QUALITY-1" and "-2" for the neighbourhood, and says a yearly average does not establish the air at this street \(in "How we got this", FE-34; the record's limit\)$/,
    async ({ page }) => {
        await openTopic(page, "Air quality");
        const names: { [pollutant: string]: string } = {
            no2: "Nitrogen dioxide",
            pm25: "PM2.5",
        };
        for (const id of ["NB1-4XY-AREA-AIR-QUALITY-1", "NB1-4XY-AREA-AIR-QUALITY-2"]) {
            const air = values(id);
            const fact = factOf(page, id);
            await expect(fact.getByRole("term").first()).toHaveText(names[text(air.pollutant)]!);
            await expect(fact.getByRole("definition").first()).toHaveText(
                `${text(air.concentration)} ${text(air.unit)}`,
            );
            await expect(fact).toContainText(text(air.year));
            await expect(fact).toContainText(
                `Neighbourhood: ${untagged(record(id).level.areaName)}`,
            );
        }
        await expect(page.locator("#how-we-got-this")).toContainText(
            record("NB1-4XY-AREA-AIR-QUALITY-1").doesNotEstablish,
        );
    },
);
Then(
    /^Transport connectivity quotes the score \("<score> on a scale of 0 to 100", as the source publishes it\) and edition of record "NB1-4XY-AREA-TRANSPORT-CONNECTIVITY-1" for the neighbourhood as the official figure, and says it does not establish journey times or frequency \(in "How we got this", FE-34; the record's limit\)$/,
    async ({ page }) => {
        await openTopic(page, "Transport connectivity");
        const connectivity = values("NB1-4XY-AREA-TRANSPORT-CONNECTIVITY-1");
        const fact = factOf(page, "NB1-4XY-AREA-TRANSPORT-CONNECTIVITY-1");
        await expect(fact).toContainText(`${text(connectivity.score)} on a scale of 0 to 100`);
        await expect(fact).toContainText(untagged(connectivity.edition));
        await expect(fact).toContainText(
            `Neighbourhood: ${untagged(record("NB1-4XY-AREA-TRANSPORT-CONNECTIVITY-1").level.areaName)}`,
        );
        await expect(page.locator("#how-we-got-this")).toContainText(
            record("NB1-4XY-AREA-TRANSPORT-CONNECTIVITY-1").doesNotEstablish,
        );
    },
);
Then(
    /^the two are never added, averaged or merged into one score, grade or ranking of ours \(decision 0054\)$/,
    async ({ page }) => {
        const merged = /\bscore\b|\bgrade\b|combined|overall|\brank(ed|ing)?\b/;
        await openTopic(page, "Air quality");
        expect((await detail(page).innerText()).toLowerCase(), "Air quality").not.toMatch(merged);
        // Connectivity quotes the source's own score and measure name (the record's words, not a score of ours). Only those, and the single
        // "Score" row label, are taken out; the score must appear exactly twice (the headline and the fact row), exactly as the record holds it, and nothing else may read as a score.
        await openTopic(page, "Transport connectivity");
        const connectivity = values("NB1-4XY-AREA-TRANSPORT-CONNECTIVITY-1");
        const quoted = `${text(connectivity.score)} on a scale of 0 to 100`.toLowerCase();
        const shown = (await detail(page).innerText()).toLowerCase();
        expect(shown.split(quoted).length - 1, "the record's score: headline and fact row").toBe(2);
        expect(shown.split("on a scale of 0 to 100").length - 1, "no other scale phrase").toBe(2);
        const ours = shown
            .split(quoted)
            .join("")
            .replace(untagged(connectivity.measure).toLowerCase(), "")
            .replace(/^score$/m, "");
        expect(ours, "Transport connectivity").not.toMatch(merged);
        // Each topic is its own detail: the air quality detail holds no connectivity figure and the other way round.
        await expect(detail(page).getByText(/nitrogen dioxide|PM2\.5/i)).toHaveCount(0);
    },
);
Then(
    /^a missing air quality figure reads "No air quality figure for this area in this source" and a failed connectivity lookup reads "Not known right now", never "clean", "good" or zero \(rule 7\)$/,
    async ({ page }) => {
        await open(page, NB7);
        await openTopic(page, "Air quality");
        await expect(detail(page)).toContainText(
            "No air quality figure for this area in this source",
        );
        expect(await detail(page).innerText()).not.toMatch(/\b(clean|good|0)\b/i);
        await openTopic(page, "Transport connectivity");
        await expect(
            detail(page).getByText("Not known right now", { exact: true }).first(),
        ).toBeVisible();
        expect(await detail(page).innerText()).not.toMatch(/\b(clean|good|0)\b/i);
    },
);

// ---- TOPIC-46: not covered ----

Then(
    /^a school whose admissions are not covered reads "Admissions figures not covered" with the school's name, never zero applications \(record "NB7-1RR-AREA-SCHOOL-DEMAND-1"\)$/,
    async ({ page }) => {
        await open(page, NB7);
        await openTopic(page, "Schools");
        await expect(detail(page)).toContainText("Admissions figures not covered");
        await expect(detail(page)).toContainText(
            untagged(record("NB7-1RR-AREA-SCHOOL-DEMAND-1").label).replace(
                "Admissions figures not covered for ",
                "",
            ),
        );
        expect(await detail(page).innerText()).not.toMatch(/\b0 applications/);
    },
);
