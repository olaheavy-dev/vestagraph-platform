import { expect, type Locator, type Page } from "@playwright/test";
import { Given, Then, When } from "../support/fixtures";
import { checkPage } from "../support/a11y";
import {
    areaResultFor,
    foundAnswerFor,
    NON_SAMPLE_POSTCODE,
    sampleUnknownPostcode,
    topicNames,
} from "../support/area-answers";
import type { FoundAnswer } from "../support/area-api";

// Check an area, batch 3 F1: the answer states the real-data lookup adds (retired, no location, a Crown dependency, too new, the lookup
// down), the border notice, the search distance in a gap and the council-wide rent gap. Every answer is mocked with a body typed from the
// contract (support/area-api.ts). The illustrative "ZZ" postcodes of the specifications cannot be typed (FE-90 refuses a second letter
// Z), so each scenario's mock answers for NON_SAMPLE_POSTCODE; the Then steps quote that postcode in place of the illustration. Each
// card's heading takes focus, and each scenario ends with axe, the target sizes and the sideways scroll at the run's width (checkPage).
// checkPage runs with `shell: false`: it reloads the page, and a reloaded state card puts focus on its own heading, so "the first Tab
// reaches the skip link" (the shell's check, made once per page in pages.spec.ts) does not hold here.

const FIELD = "Postcode";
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
// The retired postcode's end date as the API words it ("YYYY-MM", from DOTERM); the card says the month and year.
const RETIRED_ON = "2024-03";
const RETIRED_IN = `${MONTHS[2]} 2024`;

// The page's status line (role="status") repeats each state's title, so visible text is looked up outside it.
const shown = (page: Page, text: string, options?: { exact?: boolean }) =>
    page.getByText(text, options).and(page.locator(":not([role='status'])"));
const card = (page: Page, title: string): Locator =>
    page.getByRole("heading", { level: 2, name: title, exact: true });

async function type(page: Page, text: string) {
    const field = page.getByLabel(FIELD, { exact: true });
    await field.fill(text);
    await field.press("Enter");
}

async function noTopicShown(page: Page) {
    for (const topic of topicNames().topics) {
        await expect(shown(page, topic.name, { exact: true })).toHaveCount(0);
    }
    await expect(page.locator("[data-skeleton]")).toHaveCount(0);
}

async function postcodeOnlyAfterHash(page: Page, postcode: string) {
    const url = new URL(page.url());
    expect(url.hash).toBe(`#postcode=${encodeURIComponent(postcode)}`);
    expect(url.search).toBe("");
}

// The one action of these cards: the way back to the postcode field.
const checkAnother = (page: Page) => page.getByRole("button", { name: "Check another postcode" });

// ---- AREA-54: a retired postcode ----

When(
    /^the user checks a postcode that the postcode list says was retired, for example the illustrative "ZZ2 0AA" \(not a real postcode; F1 adds it as a mock answer\)$/,
    async ({ page, areaApi }) => {
        areaApi.answer(200, { state: "retired", retiredOn: RETIRED_ON });
        await page.goto("/area");
        await type(page, NON_SAMPLE_POSTCODE);
    },
);

Then(
    /^a card headed "This postcode is no longer in use" is shown, with "ZZ2 0AA was retired in" and the month and year from the list's end date \(never typed\) and "The postcode list we use says it stopped being used then, so nothing about it has been looked up\. A home that had it may now have a different postcode\."$/,
    async ({ page }) => {
        const heading = card(page, "This postcode is no longer in use");
        await expect(heading).toBeVisible();
        await expect(heading).toBeFocused();
        await expect(
            shown(page, `${NON_SAMPLE_POSTCODE} was retired in ${RETIRED_IN}.`),
        ).toBeVisible();
        await expect(
            shown(
                page,
                "The postcode list we use says it stopped being used then, so nothing about it has been looked up. A home that had it may now have a different postcode.",
            ),
        ).toBeVisible();
        // It never reads as a postcode we could not find.
        await expect(shown(page, "We don't know this postcode yet")).toHaveCount(0);
        await expect(shown(page, "Couldn't load this")).toHaveCount(0);
    },
);

Then(
    /^the one action is to check another postcode, no topic is shown and no topic shows as empty, and the postcode stays after "#postcode=" only$/,
    async ({ page, theme, width }) => {
        await expect(checkAnother(page)).toHaveCount(1);
        await noTopicShown(page);
        await postcodeOnlyAfterHash(page, NON_SAMPLE_POSTCODE);
        await checkPage(page, { theme, width, shell: false });
    },
);

// ---- AREA-55: a Crown dependency ----

When(
    "the user checks a postcode that the postcode list places in the Channel Islands or the Isle of Man",
    async ({ page, areaApi }) => {
        areaApi.answer(200, { state: "notCovered", nation: "crown-dependency" });
        await page.goto("/area");
        await type(page, NON_SAMPLE_POSTCODE);
    },
);

Then(
    /^the "Not yet covered" card of AREA-08 is shown, the same card as AREA-08, with the place changed to "the Channel Islands" or "the Isle of Man" in its first line, and no topic is shown as empty$/,
    async ({ page, theme, width }) => {
        const heading = card(page, "Not yet covered");
        await expect(heading).toBeVisible();
        await expect(heading).toBeFocused();
        // DORMANT (FE-109): AREA-55 is off until the API names the place. Until then the card names both places ("the Channel Islands
        // or the Isle of Man"), so this step, which wants the scenario's single place, fails if AREA-55 is switched on too early.
        // When the place arrives, mock it in the When step and check that exact place here.
        await expect(
            page
                .getByText(
                    new RegExp(
                        `^${NON_SAMPLE_POSTCODE} is in (the Channel Islands|the Isle of Man)\\. Vestagraph covers England only for now\\.$`,
                    ),
                )
                .and(page.locator(":not([role='status'])")),
        ).toBeVisible();
        await expect(
            shown(page, "We don't show results here rather than show the wrong rules or sources."),
        ).toBeVisible();
        await noTopicShown(page);
        await postcodeOnlyAfterHash(page, NON_SAMPLE_POSTCODE);
        await checkPage(page, { theme, width, shell: false });
    },
);

// ---- AREA-56: no location ----

When(
    /^the user checks a postcode that the postcode list holds but gives no exact location, for example the illustrative "ZZ4 0AA" \(not a real postcode; F1 adds it as a mock answer\)$/,
    async ({ page, areaApi }) => {
        areaApi.answer(200, { state: "noLocation" });
        await page.goto("/area");
        await type(page, NON_SAMPLE_POSTCODE);
    },
);

Then(
    /^a card headed "We can't place this postcode on a map" is shown, with "ZZ4 0AA is in the postcode list we use, but the list gives it no exact location\. This is mostly true of PO Box postcodes, which are not homes\." and "We don't show distances or nearby places rather than measure them from the wrong spot\."$/,
    async ({ page }) => {
        const heading = card(page, "We can't place this postcode on a map");
        await expect(heading).toBeVisible();
        await expect(heading).toBeFocused();
        await expect(
            shown(
                page,
                `${NON_SAMPLE_POSTCODE} is in the postcode list we use, but the list gives it no exact location. This is mostly true of PO Box postcodes, which are not homes.`,
            ),
        ).toBeVisible();
        await expect(
            shown(
                page,
                "We don't show distances or nearby places rather than measure them from the wrong spot.",
            ),
        ).toBeVisible();
    },
);

Then(
    /^the one action is to check another postcode, no distance or nearby place is shown, and no topic shows as empty or as a clean result$/,
    async ({ page, theme, width }) => {
        await expect(checkAnother(page)).toHaveCount(1);
        await noTopicShown(page);
        await postcodeOnlyAfterHash(page, NON_SAMPLE_POSTCODE);
        await checkPage(page, { theme, width, shell: false });
    },
);

// ---- AREA-57: not in the list yet (replaces AREA-05) ----

When(
    /^the user checks a well-formed postcode that is not in the postcode list, for example "([^"]+)"$/,
    async ({ page }, example: string) => {
        expect(example).toBe(sampleUnknownPostcode());
        await page.goto("/area");
        await type(page, example);
    },
);

Then(
    /^"We don't know this postcode yet" is shown with "New postcodes can take a few months to reach the list we use" \(.*\) and "NB9 9ZZ isn't in that list\. Check it against a letter or the seller's details; nothing about it has been looked up\."$/,
    async ({ page }) => {
        const heading = card(page, "We don't know this postcode yet");
        await expect(heading).toBeVisible();
        await expect(heading).toBeFocused();
        await expect(
            shown(page, "New postcodes can take a few months to reach the list we use."),
        ).toBeVisible();
        await expect(
            shown(
                page,
                `${sampleUnknownPostcode()} isn't in that list. Check it against a letter or the seller's details; nothing about it has been looked up.`,
            ),
        ).toBeVisible();
    },
);

Then(
    "no topic is shown, and the card never says the postcode does not exist",
    async ({ page, theme, width }) => {
        await noTopicShown(page);
        await expect(shown(page, "We couldn't find that postcode")).toHaveCount(0);
        await expect(page.getByText(/does not exist|doesn't exist/i)).toHaveCount(0);
        await checkPage(page, { theme, width, shell: false });
    },
);

// ---- AREA-28: the postcode lookup is down ----

When(
    "the user checks a complete postcode and the postcode lookup service is not responding",
    async ({ page, areaApi }) => {
        areaApi.answer(503, {
            type: "https://vestagraph.com/problems/postcode-lookup-unavailable",
            title: "Postcode lookup unavailable",
            status: 503,
        });
        await page.goto("/area");
        await type(page, NON_SAMPLE_POSTCODE);
    },
);

Then(
    /^the page says the postcode lookup service isn't responding and that nothing is wrong with the postcode, offers "Try again", and does not say "We couldn't find that postcode"$/,
    async ({ page, theme, width }) => {
        const heading = card(page, "We can't look up postcodes right now");
        await expect(heading).toBeVisible();
        await expect(heading).toBeFocused();
        await expect(shown(page, "The postcode lookup we use isn't answering.")).toBeVisible();
        await expect(shown(page, "Your postcode isn't wrong; this is on our side.")).toBeVisible();
        await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
        await expect(shown(page, "We couldn't find that postcode")).toHaveCount(0);
        await expect(shown(page, "We don't know this postcode yet")).toHaveCount(0);
        await expect(shown(page, "Couldn't load this")).toHaveCount(0);
        await noTopicShown(page);
        await checkPage(page, { theme, width, shell: false });
    },
);

// ---- AREA-35 (and AREA-32's When): the search crosses the border ----

const crossingBorder = (): FoundAnswer => {
    const answer = foundAnswerFor(NON_SAMPLE_POSTCODE);
    answer.result.crossesBorder = true;
    return answer;
};

When(
    "the user checks a postcode whose search area crosses into another nation",
    async ({ page, areaApi }) => {
        areaApi.answer(200, crossingBorder());
        await page.goto("/area");
        await type(page, NON_SAMPLE_POSTCODE);
        await expect(
            page.getByRole("heading", { level: 1, name: NON_SAMPLE_POSTCODE }),
        ).toBeVisible();
    },
);

Then(
    "no topic reads as a clean result because of the border, and a topic with nothing found does not read as none exist",
    async ({ page, theme, width }) => {
        await expect(
            page.getByRole("heading", { level: 2, name: "Some places may be missing" }),
        ).toBeVisible();
        // Every topic row is still there, and the one with a gap (Everyday places: childcare) says "no record in this source".
        for (const topic of topicNames().topics) {
            await expect(shown(page, topic.name, { exact: true }).first()).toBeVisible();
        }
        await expect(
            page.locator("#topic-everyday-places").getByText("Childcare: no record in this source"),
        ).toBeVisible();
        await expect(page.getByText(/none exist|no childcare exists|nothing exists/i)).toHaveCount(
            0,
        );
        await checkPage(page, { theme, width, shell: false });
    },
);

// ---- TOPIC-09: a gap shows its search distance ----

const NB7 = "NB7 1RR";
const detail = (page: Page) => page.locator("[data-topic-detail]");

Given("a topic has a gap where the source holds no record", async ({ page }) => {
    // NB7 1RR's Everyday places has the supermarket gap (NB7-1RR-AREA-AMENITY-2, "No supermarket found in this source"); its search looked
    // as far as area-result.json says.
    await page.goto(`/area#postcode=${encodeURIComponent(NB7)}`);
    await expect(page.getByRole("heading", { level: 1, name: NB7 })).toBeVisible();
});

const searched = () => {
    const entry = areaResultFor(NB7).searchDistances.find(
        (item) => item.recordId === "NB7-1RR-AREA-AMENITY-2",
    );
    if (!entry) throw new Error("No search distance for the childcare gap");
    return entry.display;
};

Then(
    /^the gap shows its label, for example "No supermarket found within <the search distance> in this source"$/,
    async ({ page }) => {
        await expect(detail(page).locator("[data-gap]")).toContainText(
            `No supermarket found within ${searched()} in this source`,
        );
    },
);

Then(
    /^the search distance is quoted from the search limit `SEARCH_LIMIT_METRES` in `packages\/vestagraph-area\/src\/vestagraph_area\/priorities\.py`, shown in the display unit, miles, by `vestagraph_area\.distance\.display_distance` \(DA-20, B2\)$/,
    async ({ page }) => {
        const display = searched();
        // The engine's own display string, in miles for a long search (5,000 m).
        expect(display).toMatch(/miles$/);
        await expect(detail(page).locator("[data-gap]")).toContainText(display);
    },
);

Then("it never reads as zero or as a clean result", async ({ page }) => {
    const gap = detail(page).locator("[data-gap]");
    await expect(gap).not.toContainText(/\b0 (miles|m)\b/);
    await expect(gap).not.toContainText(/none exist|all clear|no problem/i);
    // It names the gap in the source's own words.
    await expect(gap).toContainText("in this source");
});

// ---- TOPIC-34: a missing council rent reads as a gap ----

Then(
    /^the rent line reads "No average private rent for this area in this source"$/,
    async ({ page }) => {
        const gap = detail(page).locator("[data-gap]", { hasText: "No average private rent" });
        await expect(gap).toContainText("No average private rent for this area in this source");
        await expect(detail(page)).not.toContainText("Council-wide average private rent");
        await expect(detail(page)).not.toContainText(/£\s?0\b/);
    },
);

Then(
    /^when the rent caption in `council-result\.json` is missing the rent shows "Not known", never a figure \(DA-31 section 1\.2\)$/,
    async ({ page, areaApi }) => {
        const answer = foundAnswerFor(NON_SAMPLE_POSTCODE);
        // The council is known but its caption holds no figure.
        answer.result.councilRent = {
            councilCode: "E06999001",
            kind: "missing",
            values: { topic: "rent", pattern: "missing", reason: "no-record-in-source" },
        };
        areaApi.answer(200, answer);
        await page.goto("/area");
        await type(page, NON_SAMPLE_POSTCODE);
        await page
            .getByRole("button", { name: /Housing affordability/ })
            .first()
            .click();
        await expect(detail(page)).toContainText("Council-wide average private rent: Not known");
        await expect(detail(page)).not.toContainText(/Council-wide average private rent: £/);
    },
);

Then("it shares the affordability question rather than asking a second one", async ({ page }) => {
    // Back on the sample result for NB7 1RR, whose only affordability question belongs to the ratio's record.
    await page.goto(`/area#postcode=${encodeURIComponent("NB7 1RR")}&topic=housing-affordability`);
    const asks = detail(page).getByText(/^Ask: /);
    await expect(asks).toHaveCount(1);
    await expect(asks).not.toContainText(/rent/i);
});
