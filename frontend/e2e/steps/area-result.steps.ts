import { expect, type Locator, type Page } from "@playwright/test";
import { Given, Then, When } from "../support/fixtures";
import {
    areaResultFor,
    NON_SAMPLE_POSTCODE,
    sampleData,
    sampleFoundPostcode,
    topicRegistry,
} from "../support/area-answers";
import { everySourceFailed } from "../support/every-source-failed";
import { sampleAnswer } from "../../src/lib/area/sample-answers";

// Check an area, B2 (#153): the result layout and Share. Samples are answered from the bundled copies, so no request is made; the one
// scenario pair that needs an answer the samples do not hold (AREA-31, AREA-34) mocks the API. Every expected figure is read from
// the generated copies (rule 2). "On desktop" and "on a phone" scenarios set the viewport they name, so each runs in every project.

const NB1 = "NB1 4XY";
const NB7 = "NB7 1RR";
const PHONE = { width: 390, height: 900 };
const DESKTOP = { width: 1440, height: 900 };

const open = async (page: Page, postcode: string) => {
    await page.goto(`/area#postcode=${encodeURIComponent(postcode)}`);
    await expect(page.getByRole("heading", { level: 1, name: postcode })).toBeVisible();
};
const registry = () => topicRegistry();
const shownTopics = () => registry().filter((topic) => topic.kind !== "route-only");
const routeOnly = () => registry().filter((topic) => topic.kind === "route-only");
const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const row = (page: Page, key: string) => page.locator(`#topic-${key}`);
const glance = (page: Page) => region(page, "At a glance");
// The four chapters of the v3 review (#585; src/lib/area/chapters.ts, tested there), in their order and with the keys each holds.
const CHAPTERS: [string, string, string[]][] = [
    [
        "Daily life & getting around",
        "Daily life & getting around",
        [
            "getting-around",
            "everyday-places",
            "schools",
            "family-view",
            "places-of-worship",
            "green-space",
            "transport-connectivity",
        ],
    ],
    [
        "Safety, flood & environment",
        "Safety, flood & environment",
        ["flood", "crime", "planning-nearby", "radon"],
    ],
    [
        "Homes, costs & broadband",
        "Homes, costs & broadband",
        ["sold-nearby", "council-tax-by-band", "housing-affordability", "broadband"],
    ],
    ["Wider neighbourhood context", "Wider context", ["deprivation"]],
];
const chapterOrder = () =>
    CHAPTERS.flatMap(([, , keys]) => keys).map(
        (key) => shownTopics().find((topic) => topic.key === key)?.name,
    );
const STATUS_WORDS = /\b(cached|old|unavailable|fallback|live|stale|updated)\b/i;

// ---- Givens: a result is open ----

// Opened directly, not after /area: a hash set after load but before hydration is lost to Next's own address write (a test-only race).
Given("the user has checked a complete postcode", async ({ page }) => {
    await open(page, sampleFoundPostcode());
});
Given("the user has checked a sample postcode", async ({ page }) => {
    await open(page, sampleFoundPostcode());
});
Given("the user has checked a sample postcode in England", async ({ page }) => {
    await open(page, sampleFoundPostcode());
});
Given("the user is on Check an area and has checked a postcode", async ({ page }) => {
    await open(page, sampleFoundPostcode());
});
Given(
    /^the user has checked the sample postcode "([^"]+)" on desktop$/,
    async ({ page }, postcode: string) => {
        await page.setViewportSize(DESKTOP);
        await open(page, postcode);
    },
);
Given("the user has checked a sample postcode on desktop", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await open(page, sampleFoundPostcode());
});
Given(
    /^the user has checked the sample postcode "([^"]+)"$/,
    async ({ page }, postcode: string) => {
        await open(page, postcode);
    },
);
Given("the result for a sample postcode is open", async ({ page }) => {
    await open(page, sampleFoundPostcode());
});
Given("the result for a sample postcode is open at a width of 320 px", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await open(page, sampleFoundPostcode());
});
Given(/^the result for "([^"]+)" is open$/, async ({ page }, postcode: string) => {
    await open(page, postcode);
});

// ---- AREA-07, AREA-47: gaps ----

When(
    "the user checks a complete postcode and our stored copy of one topic's source is missing or failed to load",
    async ({ page }) => {
        // NB7 1RR's radon, flood and transport connectivity lookups failed (source-failed in postcode-area.json).
        await open(page, NB7);
    },
);
Then(
    /^that topic shows "Not known right now" with "We don't hold a current copy of this source", its official link where one exists and no "Try again", and the other topics still show$/,
    async ({ page }) => {
        await expect(row(page, "radon")).toContainText("Not known right now");
        await expect(region(page, "Gaps on this page")).toContainText(
            "We don't hold a current copy of this source.",
        );
        // Flood's record failed too; its link row is fixed, so its official link is there.
        await expect(
            row(page, "flood").getByRole("link", { name: "Check GOV.UK flood warnings ↗" }),
        ).toBeVisible();
        await expect(page.getByRole("button", { name: /try again/i })).toHaveCount(0);
        for (const key of ["getting-around", "schools", "crime", "deprivation"]) {
            await expect(row(page, key)).toBeVisible();
            await expect(row(page, key)).not.toContainText("Not known right now");
        }
    },
);

When(/^the visitor reads "Gaps on this page"$/, async ({ page }) => {
    await expect(region(page, "Gaps on this page")).toBeVisible();
});
Then(
    /^Radon reads "Not known right now" with "We don't hold a current copy of this source\."$/,
    async ({ page }) => {
        const radon = region(page, "Gaps on this page")
            .getByRole("listitem")
            .filter({ hasText: "Radon" });
        await expect(radon).toContainText("Not known right now");
        await expect(radon).toContainText("We don't hold a current copy of this source.");
    },
);
Then(
    /^Broadband reads "No broadband coverage figure for this postcode in this source"$/,
    async ({ page }) => {
        const item = region(page, "Gaps on this page")
            .getByRole("listitem")
            .filter({ hasText: "Broadband" });
        await expect(item).toContainText(
            "No broadband coverage figure for this postcode in this source",
        );
    },
);
Then(
    /^Housing affordability has two gap rows: "No affordability ratio for this area in this source" and "No average private rent for this area in this source"$/,
    async ({ page }) => {
        const items = region(page, "Gaps on this page")
            .getByRole("listitem")
            .filter({ hasText: "Housing affordability" });
        await expect(items).toHaveCount(2);
        await expect(items.nth(0)).toContainText(
            "No affordability ratio for this area in this source",
        );
        await expect(items.nth(1)).toContainText(
            "No average private rent for this area in this source",
        );
    },
);
Then(/^none of them reads as zero, none or a clean result \(rule 7\)$/, async ({ page }) => {
    const text = (await region(page, "Gaps on this page").innerText()).toLowerCase();
    expect(text).not.toMatch(/\b(zero|none|clear|clean|safe|0)\b/);
});

// ---- AREA-10, AREA-11, AREA-13, AREA-24, AREA-27 ----

// "When the user checks a complete postcode" is the landing step (landing-search.steps.ts): on /area it types NB1 4XY in the field.
Then("the topic summary has no commute row", async ({ page }) => {
    await expect(page.locator("#topics")).toBeVisible();
    const names = await page.locator("#topics h3").allTextContents();
    // Every shown topic once, in the v3 review's chapter order (#585).
    expect(names).toEqual(chapterOrder());
    expect(new Set(names)).toEqual(new Set(shownTopics().map((topic) => topic.name)));
    expect(names.join(" ")).not.toMatch(/commute/i);
});

When("the results are shown", async ({ page }) => {
    await expect(page.locator("#topics")).toBeVisible();
});
Then(
    /^saving a home, and tracking questions and answers per home, appear only in a "Coming next — not available yet" panel, with no active button$/,
    async ({ page }) => {
        const panel = region(page, "Coming next — not available yet");
        await expect(panel).toContainText(/saving a home/i);
        await expect(panel).toContainText(/questions and answers/i);
        await expect(panel.locator("button, a, input, textarea, select")).toHaveCount(0);
        await expect(page.getByRole("button", { name: /\b(save|track)\b/i })).toHaveCount(0);
        // The words appear nowhere else on the page.
        const rest = await page.locator("main").evaluate((main) => {
            const clone = main.cloneNode(true) as HTMLElement;
            clone.querySelectorAll("section").forEach((section) => {
                if (section.querySelector("h2")?.textContent?.startsWith("Coming next"))
                    section.remove();
            });
            return clone.textContent ?? "";
        });
        expect(rest).not.toMatch(/saving a home/i);
    },
);

// A distance as the page writes it: metres with a thousands comma, or miles to one decimal.
const DISTANCE = /\d[\d,]*(?:\.\d)? (?:m|miles)(?![a-z])/g;
const groupDigits = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
// FE-27 worked out here, not copied from the engine: round to the nearest 10 m; under 1,610 m it is metres, else miles to one decimal.
function expectedDisplay(metres: number): string {
    const rounded = Math.round(metres / 10) * 10;
    return rounded < 1610 ? `${groupDigits(rounded)} m` : `${(metres / 1609.344).toFixed(1)} miles`;
}

Then(
    "every distance comes from the postcode-level sample data, measured from the postcode centre, not from a home",
    async ({ page }) => {
        const allowed = new Set(
            areaResultFor(sampleFoundPostcode()).distances.map((d) => d.display),
        );
        // Levels name their own radius ("within 500 m of the postcode centre"): they are not distances to places.
        const text = (await page.locator("#topics").innerText()).replace(
            /within [\d,]+ m of the postcode centre/gi,
            "",
        );
        const shown = text.match(DISTANCE) ?? [];
        expect(shown.length).toBeGreaterThan(5);
        for (const distance of shown) expect(allowed, distance).toContain(distance);
        await expect(region(page, "How we got this")).toContainText(
            `Distances are straight-line from the centre of ${sampleFoundPostcode()}.`,
        );
        expect(await page.locator("main").innerText()).not.toMatch(/from the home/i);
    },
);

Then(
    /^a distance that rounds to under 1,610 m reads in metres rounded to the nearest 10 m, like "120 m" or "1,450 m"$/,
    async ({ page }) => {
        for (const postcode of [NB1, NB7]) {
            // Each display string the engine made follows the rule, worked out here from the metres.
            for (const distance of areaResultFor(postcode).distances) {
                expect(distance.display, `${postcode} ${distance.recordId}`).toBe(
                    expectedDisplay(Number(distance.metres)),
                );
            }
            await open(page, postcode);
            const metres = (
                (await page.locator("#topics").innerText()).match(DISTANCE) ?? []
            ).filter((d) => d.endsWith(" m"));
            for (const text of metres) {
                const value = Number(text.replace(/[ ,m]/g, ""));
                if (value === 500) continue; // a level's own radius, shown as recorded
                expect(value % 10, text).toBe(0);
                expect(value, text).toBeLessThan(1610);
            }
        }
        expect(expectedDisplay(120)).toBe("120 m");
        expect(expectedDisplay(1450)).toBe("1,450 m");
    },
);
Then(
    /^a distance of 1,605 to 1,609 m reads "1\.0 miles", because the unit is chosen from the rounded value \(FE-27 amended\)$/,
    async () => {
        for (const metres of [1605, 1606, 1607, 1608, 1609])
            expect(expectedDisplay(metres)).toBe("1.0 miles");
        expect(expectedDisplay(1604)).toBe("1,600 m");
    },
);
Then(
    /^a distance of 1 mile or more reads in miles to one decimal, like "1\.3 miles"$/,
    async ({ page }) => {
        expect(expectedDisplay(2100)).toBe("1.3 miles");
        await open(page, NB7);
        const miles = ((await page.locator("#topics").innerText()).match(DISTANCE) ?? []).filter(
            (d) => d.endsWith("miles"),
        );
        expect(miles.length).toBeGreaterThan(0);
        for (const text of miles) expect(text).toMatch(/^\d+\.\d miles$/);
    },
);
Then(
    /^crime reads "within 1 mile", the stored values are in metres, and no distance is shown in kilometres$/,
    async ({ page }) => {
        await open(page, NB1);
        await expect(row(page, "crime")).toContainText("within 1 mile");
        // The 1 km square (radon) is the one place a kilometre appears: it names an area, not a distance.
        const text = (await page.locator("#topics").innerText()).replace(/1 km square/g, "");
        expect(text).not.toMatch(/\d\s?km\b/i);
    },
);

Then(
    /^no topic carries its own "How we got this", and each topic shows its sources on the line that says which area it covers \(Recorded crime, which has no such line, shows its stamp as a line of its own\), every one in view with no "Show sources" fold$/,
    async ({ page }) => {
        await expect(page.getByRole("heading", { name: "How we got this" })).toHaveCount(1);
        await expect(page.locator("#topics").getByText("How we got this")).toHaveCount(0);
        // FE-127: every row's stamps sit on its level line, in a list named for the topic, all in view; no topic row folds.
        await expect(page.locator("#topics details")).toHaveCount(0);
        const rows = page.locator("#topics li[id^='topic-']");
        let withSources = 0;
        for (const item of await rows.all()) {
            const stamps = item.locator("[data-stamp]");
            if ((await stamps.count()) === 0) continue;
            withSources++;
            const name = (
                (await item.getByRole("heading", { level: 3 }).textContent()) ?? ""
            ).trim();
            const list = item.locator("[data-level-line]").getByRole("list", {
                name: `Sources for ${name}`,
            });
            await expect(list.locator("[data-stamp]")).toHaveCount(await stamps.count());
            for (const stamp of await stamps.all()) await expect(stamp).toBeVisible();
        }
        expect(withSources, "rows with sources").toBeGreaterThan(0);
        // Recorded crime has no level words: its sources line holds only its stamp.
        const crime = page.locator("#topic-crime [data-level-line]");
        await expect(crime.locator("p")).toHaveCount(0);
        await expect(crime.locator("[data-stamp]")).toHaveCount(1);
    },
);
Then(
    /^a short "How we got this" sits at the bottom of the result, reachable by keyboard, with a short paragraph on what is specific to this search .*$/,
    async ({ page }) => {
        const how = region(page, "How we got this");
        const postcode = sampleFoundPostcode();
        await expect(how).toContainText(
            `Distances are straight-line from the centre of ${postcode}.`,
        );
        await expect(how).toContainText(
            "Some figures are published for a wider area, named under each fact: Northbridge Central 003 and the Northbridge council area.",
        );
        await expect(how).toContainText(
            "The 1 km square around the postcode is the area for radon.",
        );
        await expect(how).toContainText(
            "Rows marked Check this link to an official service; we have not looked up this address there.",
        );
        await expect(how).toContainText(
            "Counts and priority results come from our tested rules, never from AI.",
        );
        await expect(how).toContainText("Sample data: every place is a made-up example.");
        // At the bottom: only Coming next comes after it. The Places ledger and the Remember postcodes control under it (moved there by
        // the v3 review, #585) are the side column's, wherever the width puts them, so they are left out.
        const after = await page
            .locator("main h2:not(aside h2):not(#recent-postcodes-title)")
            .evaluateAll((all) => all.map((h) => h.textContent ?? ""));
        expect(after.slice(after.indexOf("How we got this"))).toEqual([
            "How we got this",
            "Coming next — not available yet",
        ]);
        // Reachable by keyboard: its link takes focus.
        const link = how.getByRole("link", { name: /About the data →/ });
        await link.focus();
        await expect(link).toBeFocused();
    },
);
Then(
    /^its "Show sources" then shows one line per topic with its icon, name and source links \(route-only and "Check this" topics show their official link\), and the link "How each source works and what it can't tell you: About the data →" sits under it$/,
    async ({ page }) => {
        const how = region(page, "How we got this");
        // FE-122: the lines are folded at first; the About the data link is not.
        await expect(how.getByText(registry()[0]!.name, { exact: true })).toBeHidden();
        await how.locator("summary").click();
        for (const topic of registry())
            await expect(how.getByText(topic.name, { exact: true })).toBeVisible();
        await expect(
            how.getByRole("link", { name: "Government road and rail noise mapping (gov.uk) ↗" }),
        ).toBeVisible();
        await expect(
            how.getByRole("link", { name: "Check your long-term flood risk (gov.uk) ↗" }),
        ).toBeVisible();
        await expect(
            how.getByRole("link", {
                name: "How each source works and what it can't tell you: About the data →",
            }),
        ).toHaveAttribute("href", "/about-the-data");
        expect(await how.locator("[data-stamp] svg").count()).toBeGreaterThan(10);
    },
);

// ---- AREA-14, AREA-21: the flood row ----

When(
    "the user checks a complete postcode, whether or not we hold flood risk data for it",
    async ({ page }) => {
        await open(page, NB1);
    },
);
Then(
    /^the flood topic shows "Flood warnings change hour by hour, so we don't keep a copy\." and the link "Check GOV\.UK flood warnings ↗" to "https:\/\/check-for-flooding\.service\.gov\.uk\/", and it never says or implies that there are no flood warnings$/,
    async ({ page }) => {
        // NB1 4XY holds flood data; NB7 1RR's lookup failed: the row is the same for both.
        for (const postcode of [NB1, NB7]) {
            await open(page, postcode);
            const flood = row(page, "flood");
            await expect(flood).toContainText(
                "Flood warnings change hour by hour, so we don't keep a copy.",
            );
            await expect(
                flood.getByRole("link", { name: "Check GOV.UK flood warnings ↗" }),
            ).toHaveAttribute("href", "https://check-for-flooding.service.gov.uk/");
            expect((await flood.innerText()).toLowerCase()).not.toMatch(
                /no (current )?(flood )?warnings|no flood risk(?!\.)|warnings? (are |is )?(clear|in force)/,
            );
        }
    },
);
When("the user views the flood row", async ({ page }) => {
    await open(page, NB1);
});
Then(
    /^it shows "Flood warnings change hour by hour, so we don't keep a copy\." followed by the link "Check GOV\.UK flood warnings ↗" to "https:\/\/check-for-flooding\.service\.gov\.uk\/", and the long-term link "Check the long-term flood risk for this area on GOV\.UK" comes after it$/,
    async ({ page }) => {
        const flood = row(page, "flood");
        await expect(flood).toContainText(
            "Flood warnings change hour by hour, so we don't keep a copy.",
        );
        const links = await flood.getByRole("link").allTextContents();
        const warnings = links.indexOf("Check GOV.UK flood warnings ↗");
        // The long-term link is the Check this row's: its words are TOPIC-35's (the board's), so it is matched by what it points to.
        const longTerm = await flood
            .locator("a[href='https://www.gov.uk/check-long-term-flood-risk']")
            .count();
        expect(warnings).toBeGreaterThanOrEqual(0);
        expect(longTerm).toBe(1);
        const hrefs = await flood
            .getByRole("link")
            .evaluateAll((all) => all.map((a) => (a as HTMLAnchorElement).href));
        expect(hrefs.indexOf("https://check-for-flooding.service.gov.uk/")).toBeLessThan(
            hrefs.indexOf("https://www.gov.uk/check-long-term-flood-risk"),
        );
    },
);
Then(
    /^the row shows no warning status, no check time, and no "live", "clear" or "safe" label$/,
    async ({ page }) => {
        const text = await row(page, "flood").innerText();
        expect(text).not.toMatch(/\b(live|clear|safe|checked at|last checked)\b/i);
        expect(text).not.toMatch(/\d{1,2}:\d{2}/);
    },
);

// ---- AREA-26: source stamps ----

When("the user looks at the source on any fact", async ({ page }) => {
    await expect(page.locator("[data-stamp]").first()).toBeVisible();
});
Then(
    /^it shows the source's icon, its name and a "↗" mark and is a link to the official page, with no status word \(Cached, Old, Unavailable or Fallback\) and no date$/,
    async ({ page }) => {
        const stamps = page.locator("#topics [data-stamp]");
        const count = await stamps.count();
        expect(count).toBeGreaterThan(15);
        const labels = sampleData().area.map((record) => record.source.label);
        for (let i = 0; i < count; i++) {
            const stamp = stamps.nth(i);
            const text = ((await stamp.textContent()) ?? "").trim();
            expect(await stamp.locator("svg").count(), text).toBe(1);
            expect(text, text).not.toMatch(STATUS_WORDS);
            // Nothing beyond a record's own label: no status word and no date of ours (a dataset's own edition, "2025", is part of the label).
            expect(labels, text).toContain(text);
            // FE-107 (founder, 6 Dec 2026): the sample's own label, with no link and no arrow, until the licence register records each source.
            expect(await stamp.evaluate((el) => el.tagName), text).toBe("SPAN");
            expect(text).toMatch(/^Synthetic sample, shaped like /);
            expect(text).not.toContain("↗");
        }
        await expect(page.locator("#topics [data-stamp] a")).toHaveCount(0);
    },
);

// ---- AREA-31, AREA-34: every source unavailable ----

When(
    "the user checks a complete postcode and we hold no current copy of any source",
    async ({ page, areaApi }) => {
        const base = sampleAnswer(NB7);
        if (base?.state !== "found") throw new Error("NB7 1RR is not found");
        areaApi.answer(200, everySourceFailed(base, NON_SAMPLE_POSTCODE));
        await page.goto("/area");
        const field = page.getByLabel("Postcode", { exact: true });
        await field.fill(NON_SAMPLE_POSTCODE);
        await field.press("Enter");
        await expect(
            page.getByRole("heading", { level: 1, name: NON_SAMPLE_POSTCODE }),
        ).toBeVisible();
    },
);
Then(
    /^every topic row stays, each says "Not known right now", and no row reads as empty, zero or a clean result$/,
    async ({ page }) => {
        await expect(page.locator("#topics li[id^='topic-']")).toHaveCount(shownTopics().length);
        for (const topic of registry().filter((entry) => entry.counted)) {
            const text = await row(page, topic.key).innerText();
            expect(text, topic.key).toContain("Not known right now");
            expect(text.toLowerCase(), topic.key).not.toMatch(
                /\b(zero|none|clear|clean|safe)\b|\b0\b/,
            );
        }
    },
);
Then(
    /^one line above the rows points to About the data, as the single action, and no "Try again" is offered, because asking again cannot change our stored copies$/,
    async ({ page }) => {
        const notice = page.getByRole("region", {
            name: "We can't reach our stored copies right now",
        });
        await expect(notice).toBeVisible();
        await expect(notice.getByRole("link")).toHaveCount(1);
        await expect(notice.getByRole("link", { name: "About the data" })).toHaveAttribute(
            "href",
            "/about-the-data",
        );
        await expect(notice.getByRole("button")).toHaveCount(0);
        await expect(page.getByRole("button", { name: /try again/i })).toHaveCount(0);
        // Above the rows.
        const [noticeBox, topicsBox] = [
            await notice.boundingBox(),
            await page.locator("#topics").boundingBox(),
        ];
        expect(noticeBox!.y).toBeLessThan(topicsBox!.y);
    },
);

// ---- AREA-39, AREA-40, AREA-41: desktop At a glance and the jump row ----

When("At a glance is shown", async ({ page }) => {
    await expect(glance(page)).toBeVisible();
});
Then(
    /^it shows a row of facts, each a big figure with the place's name, its level \("From the postcode centre", DA-14\) and its source stamp \(the source's icon, name and ↗, FE-33\)$/,
    async ({ page }) => {
        const items = glance(page).getByRole("listitem");
        await expect(items).toHaveCount(4);
        const labelOf = (id: string) =>
            sampleData().area.find((record) => record.id === `NB1-4XY-AREA-${id}`)?.source.label;
        const expected = [
            ["Mill Court bus stop", "TRANSPORT-STOP-1"],
            ["Northbridge Central station", "TRANSPORT-STOP-2"],
            ["Mill Lane medical centre", "AMENITY-10"],
            ["Millbrook Primary School", "SCHOOL-1"],
        ];
        for (const [i, [name, id]] of expected.entries()) {
            await expect(items.nth(i)).toContainText(name!);
            await expect(items.nth(i)).toContainText("From the postcode centre");
            const stamp = items.nth(i).locator("[data-stamp]");
            // FE-107: the record's own source label, with an icon and no link or arrow.
            await expect(stamp).toContainText(labelOf(id!)!);
            await expect(stamp).not.toContainText("↗");
            await expect(stamp.locator("svg")).toHaveCount(1);
            await expect(items.nth(i).getByRole("link")).toHaveCount(0);
        }
    },
);
Then(
    /^each figure is the display distance quoted from `area-result\.json` for the records named in AREA-38, in metres under 1 mile and in miles from 1 mile \(FE-27\)$/,
    async ({ page }) => {
        const display = (id: string) =>
            areaResultFor(NB1).distances.find((d) => d.recordId === `NB1-4XY-AREA-${id}`)?.display;
        const items = glance(page).getByRole("listitem");
        for (const [i, id] of [
            "TRANSPORT-STOP-1",
            "TRANSPORT-STOP-2",
            "AMENITY-10",
            "SCHOOL-1",
        ].entries()) {
            const shown = display(id);
            expect(shown, id).toBeTruthy();
            await expect(items.nth(i)).toContainText(shown!);
        }
    },
);
Then(
    /^no figure is a score, a band, a verdict or a total, and none is typed by hand$/,
    async ({ page }) => {
        const text = await glance(page).getByRole("listitem").allInnerTexts();
        for (const item of text)
            expect(item).not.toMatch(/\b(score|band|rating|total|good|poor|safe)\b/i);
    },
);

Then(
    /^a compact line shows the found count, "Not known: <count> topics" and "Questions to ask: <count>", each quoted from `area-result\.json`$/,
    async ({ page }) => {
        const result = areaResultFor(sampleFoundPostcode());
        const area = glance(page);
        await expect(area).toContainText(`${result.glance.found} found`);
        await expect(area).toContainText(`Not known: ${result.glance.notKnown} topics`);
        await expect(area).toContainText(`Questions to ask: ${result.glance.questions.length}`);
    },
);
Then(/^a count of zero reads "None to list" and has no link \(GLANCE-10\)$/, async ({ page }) => {
    await expect(glance(page)).toContainText(
        `Not known: ${areaResultFor(sampleFoundPostcode()).glance.notKnown} topics. None to list`,
    );
    await expect(glance(page).getByRole("button", { name: /Not known/ })).toHaveCount(0);
    await expect(glance(page).getByRole("link", { name: /Not known/ })).toHaveCount(0);
});
Then(/^a count above zero opens the list of its items \(GLANCE-07\)$/, async ({ page }) => {
    const questions = areaResultFor(sampleFoundPostcode()).glance.questions;
    await glance(page)
        .getByRole("button", { name: /Questions to ask/ })
        .click();
    const list = region(page, "Questions to ask");
    await expect(list).toBeVisible();
    for (const question of questions) await expect(list).toContainText(question.text);
});
Then(
    /^the coverage line "<found> of <total> topics returned facts\. Topics we don't cover yet are listed at the end, with official links\." is quoted from `area-result\.json`$/,
    async ({ page }) => {
        const { coverageFound, coverageTotal } = areaResultFor(sampleFoundPostcode()).glance;
        await expect(glance(page)).toContainText(
            `${coverageFound} of ${coverageTotal} topics returned facts. Topics we don't cover yet are listed at the end, with official links.`,
        );
    },
);
Then(/^"Things to check in person" shows no count \(FE-41\)$/, async ({ page }) => {
    const button = glance(page).getByRole("button", { name: /Things to check in person/ });
    await expect(button).toBeVisible();
    expect(((await button.textContent()) ?? "").replace(/\s?→/, "")).toBe(
        "Things to check in person",
    );
});

When(/^the visitor looks at the "Chapters" bar$/, async ({ page }) => {
    await expect(page.getByRole("navigation", { name: "Chapters" })).toBeVisible();
});
Then(
    /^it lists "Daily life & getting around", "Safety, flood & environment", "Homes, costs & broadband" and "Wider context", then "Not yet covered" and "How we got this", and every topic shown on the result sits under one of the four chapter headings, with no list of links to its topics$/,
    async ({ page }) => {
        const labels = await page
            .getByRole("navigation", { name: "Chapters" })
            .getByRole("link")
            .allTextContents();
        expect(labels).toEqual([
            ...CHAPTERS.map(([, short]) => short),
            "Not yet covered",
            "How we got this",
        ]);
        for (const [title, , keys] of CHAPTERS) {
            const chapter = region(page, title);
            await expect(chapter.getByRole("heading", { level: 2, name: title })).toBeVisible();
            for (const key of keys) await expect(chapter.locator(`#topic-${key}`)).toHaveCount(1);
        }
        // FE-122 (founder, 14 Dec 2026: "Remove them"): no "Topics in <chapter>" list of links under the chapter headings.
        await expect(page.getByRole("list", { name: /^Topics in / })).toHaveCount(0);
        await expect(page.locator("[data-topic-links]")).toHaveCount(0);
        // No shown topic is left out of the chapters.
        const grouped = CHAPTERS.flatMap(([, , keys]) => keys);
        for (const topic of shownTopics()) expect(grouped, topic.key).toContain(topic.key);
    },
);
Then(
    "choosing an item moves to that part of the page and moves focus to its heading",
    async ({ page }) => {
        const nav = page.getByRole("navigation", { name: "Chapters" });
        await nav.getByRole("link", { name: "Homes, costs & broadband", exact: true }).click();
        const heading = page.getByRole("heading", { level: 2, name: "Homes, costs & broadband" });
        await expect(heading).toBeFocused();
        await expect(heading).toBeInViewport();
        await nav.getByRole("link", { name: "Not yet covered", exact: true }).click();
        await expect(page.getByRole("heading", { name: "Not yet covered here" })).toBeFocused();
        await nav.getByRole("link", { name: "How we got this" }).click();
        await expect(page.getByRole("heading", { name: "How we got this" })).toBeFocused();
    },
);
Then("it can be reached and operated by keyboard", async ({ page }) => {
    const links = page.getByRole("navigation", { name: "Chapters" }).getByRole("link");
    await links.first().focus();
    await expect(links.first()).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(links.nth(1)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(
        page.getByRole("heading", { level: 2, name: "Safety, flood & environment" }),
    ).toBeFocused();
    // 14 Dec 2026 (FE-122): with the chapter's topic links removed, Tab from the chapter's heading goes to its first topic.
    await page.keyboard.press("Tab");
    await expect(page.locator("#topic-flood [data-topic-open]")).toBeFocused();
});

// ---- GLANCE-08, GLANCE-09, GLANCE-10 ----

When(/^the visitor opens "Things to check in person →"$/, async ({ page }) => {
    await glance(page)
        .getByRole("button", { name: /Things to check in person/ })
        .click();
});
Then(
    /^the fixed reviewed list per topic from `pilot-topics\.json` is shown, except the family view, which keeps its list in its own sheet \(FE-39\)$/,
    async ({ page }) => {
        const list = region(page, "Things to check in person");
        await expect(list).toBeVisible();
        for (const topic of registry().filter((entry) => entry.counted)) {
            await expect(
                list.getByRole("heading", { name: topic.name, exact: true }),
            ).toBeVisible();
            for (const item of topic.checkInPerson ?? []) await expect(list).toContainText(item);
        }
        await expect(list.getByRole("heading", { name: "Family view" })).toHaveCount(0);
    },
);
// Following a topic link in a count's list keeps the result and the address (the fragment holds the postcode).
async function followATopicFromTheList(page: Page) {
    await open(page, NB1);
    // The Found count's opener: "N found →" in the desktop counts line, "See them →" on the Found tile on a phone (the first tile).
    await glance(page)
        .getByRole("button", { name: /^(\d+ found|See them)/ })
        .first()
        .click();
    await region(page, "Topics with facts")
        .getByRole("link", { name: "Schools", exact: true })
        .click();
    // B3: an item opens its topic (GLANCE-07). The result stays, the fragment keeps the postcode and adds the topic.
    await expect(page).toHaveURL(/#postcode=NB1%204XY&topic=schools$/);
    // (A phone's sheet hides the page behind it from the accessibility tree, so the heading is found by its tag.)
    await expect(page.locator("h1", { hasText: NB1 })).toBeVisible();
    await expect(page.locator('[data-topic-detail="schools"]')).toBeVisible();
}

Then("the list is the same for every postcode and is not written by AI", async ({ page }) => {
    const first = await region(page, "Things to check in person").innerText();
    await open(page, NB7);
    await glance(page)
        .getByRole("button", { name: /Things to check in person/ })
        .click();
    expect(await region(page, "Things to check in person").innerText()).toBe(first);
    await followATopicFromTheList(page);
});

Then("the tiles stack into one column with no sideways scroll", async ({ page }) => {
    const tiles = glance(page).locator("div.grid > div");
    expect(await tiles.count()).toBe(4);
    const xs = new Set<number>();
    for (let i = 0; i < 4; i++) xs.add(Math.round((await tiles.nth(i).boundingBox())!.x));
    expect(xs.size).toBe(1);
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        ),
    ).toBe(true);
});
Then("every tap target is at least 44 px", async ({ page }) => {
    const controls = glance(page).locator("button, a");
    const count = await controls.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
        const box = await controls.nth(i).boundingBox();
        expect(box!.height, await controls.nth(i).innerText()).toBeGreaterThanOrEqual(44);
    }
});

When("a count is zero", async ({ page }) => {
    expect(areaResultFor(sampleFoundPostcode()).glance.notKnown).toBe(0);
    await expect(glance(page)).toContainText("None to list");
});
Then("it says there is nothing to list", async ({ page }) => {
    await expect(glance(page).getByText("None to list")).toBeVisible();
});
Then("it has no link", async ({ page }) => {
    await expect(glance(page).getByRole("button", { name: /Not known/ })).toHaveCount(0);
    await expect(glance(page).getByRole("link", { name: /Not known/ })).toHaveCount(0);
    // On a phone the zero tile has no "See them →" at all: three of the four tiles are controls, the zero one is not.
    const phoneTiles = glance(page).locator("div.grid > div").filter({ hasText: "Not known" });
    if (await phoneTiles.count()) await expect(phoneTiles.getByRole("button")).toHaveCount(0);
});

// ---- Not yet covered here and the Check this rows ----

When("the visitor opens a topic we only link to", async ({ page }) => {
    await expect(region(page, "Not yet covered here")).toBeVisible();
});
Then(
    /^it sits under "Not yet covered here" and reads "Check this: we haven't checked it" \(TOPIC-37, TOPIC-38\) with its official link$/,
    async ({ page }) => {
        const section = region(page, "Not yet covered here");
        const row = section
            .getByRole("heading", { name: "Council tax band of a home" })
            .locator("xpath=ancestor::li");
        await expect(row).toContainText("Check this: we haven't checked it");
        await expect(
            row.getByRole("link", { name: "Check the council tax band of a home (gov.uk) ↗" }),
        ).toHaveAttribute("href", "https://www.gov.uk/council-tax-bands");
    },
);
Then("no facts are shown for it", async ({ page }) => {
    for (const topic of routeOnly()) {
        const item = region(page, "Not yet covered here")
            .getByRole("heading", { name: topic.name, exact: true })
            .locator("xpath=ancestor::li");
        if (topic.key !== "noise") expect(await item.innerText(), topic.key).not.toMatch(/\d/);
        expect(await item.innerText(), topic.key).not.toMatch(/\b(found|score|band [A-H])\b/i);
    }
});

When("the visitor reads the Flood row", async ({ page }) => {
    await expect(row(page, "flood")).toBeVisible();
});
Then(
    /^a row marked "Check this" reads "Long-term flood risk" with "We haven't checked this\. The official service covers rivers and the sea, surface water, reservoirs and groundwater where data is available, and shows the risk of an area, not a specific property\." and the link "Check your long-term flood risk \(gov\.uk\) ↗"$/,
    async ({ page }) => {
        const flood = row(page, "flood");
        await expect(flood).toContainText("Check this");
        await expect(flood).toContainText("Long-term flood risk");
        await expect(flood).toContainText(
            "We haven't checked this. The official service covers rivers and the sea, surface water, reservoirs and groundwater where data is available, and shows the risk of an area, not a specific property.",
        );
        await expect(
            flood.getByRole("link", { name: "Check your long-term flood risk (gov.uk) ↗" }),
        ).toBeVisible();
    },
);
Then("it shows no result, status or colour for the home or postcode", async ({ page }) => {
    const box = row(page, "flood").locator("div.border-dashed");
    await expect(box).toHaveCount(1);
    expect(await box.innerText()).not.toMatch(/\b(low|medium|high|very low|clear|safe|at risk)\b/i);
});

When("the visitor reads the Planning nearby row", async ({ page }) => {
    await expect(row(page, "planning-nearby")).toBeVisible();
});
Then(
    /^a row marked "Check this" reads "Article 4 directions and tree preservation orders" with "We haven't checked these\. An Article 4 direction can remove some building work a homeowner could otherwise do without planning permission, and a tree preservation order protects particular trees\. The council holds both\." and the link "Find your council's planning team ↗"$/,
    async ({ page }) => {
        const planning = row(page, "planning-nearby");
        await expect(planning).toContainText("Check this");
        await expect(planning).toContainText("Article 4 directions and tree preservation orders");
        await expect(planning).toContainText(
            "We haven't checked these. An Article 4 direction can remove some building work a homeowner could otherwise do without planning permission, and a tree preservation order protects particular trees. The council holds both.",
        );
        await expect(
            planning.getByRole("link", { name: "Find your council's planning team ↗" }),
        ).toBeVisible();
    },
);
Then(
    /^no result is shown for this address, and "no result does not mean no constraint" is never contradicted \(DA-24\)$/,
    async ({ page }) => {
        const text = (
            await row(page, "planning-nearby").locator("div.border-dashed").innerText()
        ).toLowerCase();
        expect(text).not.toMatch(/no constraint|no article 4|none apply|not affected/);
    },
);

When(/^the visitor reads "Not yet covered here"$/, async ({ page }) => {
    await expect(region(page, "Not yet covered here")).toBeVisible();
});
Then(
    /^it says "We haven't checked these for this postcode\. Each one says what it is and links to the official place to check\."$/,
    async ({ page }) => {
        await expect(region(page, "Not yet covered here")).toContainText(
            "We haven't checked these for this postcode. Each one says what it is and links to the official place to check.",
        );
    },
);
const routeRow = (page: Page, name: string): Locator =>
    region(page, "Not yet covered here")
        .getByRole("heading", { name, exact: true })
        .locator("xpath=ancestor::li");
Then(
    /^"Council tax band of a home" reads "Check this: we haven't checked it" with "The council tax band of an exact address\. It sets that home's council tax charge\." and the link "Check the council tax band of a home \(gov\.uk\) ↗"$/,
    async ({ page }) => {
        const item = routeRow(page, "Council tax band of a home");
        await expect(item).toContainText("Check this: we haven't checked it");
        await expect(item).toContainText(
            "The council tax band of an exact address. It sets that home's council tax charge.",
        );
        await expect(
            item.getByRole("link", { name: "Check the council tax band of a home (gov.uk) ↗" }),
        ).toBeVisible();
    },
);
Then(
    /^"Mobile by network" reads "Check this: we haven't checked it" with "How strong each network's mobile signal is at an address\. It matters if you rely on calls or mobile data at home\." and the link "Ofcom's coverage checker ↗" \(DA-28\)$/,
    async ({ page }) => {
        const item = routeRow(page, "Mobile by network");
        await expect(item).toContainText("Check this: we haven't checked it");
        await expect(item).toContainText(
            "How strong each network's mobile signal is at an address. It matters if you rely on calls or mobile data at home.",
        );
        await expect(item.getByRole("link", { name: "Ofcom's coverage checker ↗" })).toBeVisible();
    },
);
Then(
    /^"Ground and mining" reads "Check this: we haven't checked it" with "Whether a home is in an area affected by past coal mining\. It can matter for the ground the home sits on\." and the link "Check if a property is affected by coal mining \(gov\.uk\) ↗" \(DA-26\)$/,
    async ({ page }) => {
        const item = routeRow(page, "Ground and mining");
        await expect(item).toContainText("Check this: we haven't checked it");
        await expect(item).toContainText(
            "Whether a home is in an area affected by past coal mining. It can matter for the ground the home sits on.",
        );
        await expect(
            item.getByRole("link", {
                name: "Check if a property is affected by coal mining (gov.uk) ↗",
            }),
        ).toBeVisible();
    },
);
Then(
    /^none of them \(Noise: TOPIC-38\) shows a fact, a count or a status for the postcode$/,
    async ({ page }) => {
        for (const topic of routeOnly()) {
            const text = await routeRow(page, topic.name).innerText();
            if (topic.key !== "noise") expect(text, topic.key).not.toMatch(/\d/);
            expect(text, topic.key).not.toMatch(/\b(found|score|clear|safe|verified|approved)\b/i);
        }
    },
);

When("the visitor reads the Noise row", async ({ page }) => {
    await expect(routeRow(page, "Noise")).toBeVisible();
});
Then(
    /^it reads "Check this for a home" and "Road noise is shown as a layer on the map \(modelled for 2021, not measured\)\. The source has no record of rail noise for this postcode\. That does not mean there is no rail noise\. For a home, check in person\." with the link "Government road and rail noise mapping \(gov\.uk\) ↗"$/,
    async ({ page }) => {
        // The spec's sentence assumes a map and a rail-noise record (copy-review item 14); this build says only what it holds.
        const item = routeRow(page, "Noise");
        await expect(item).toContainText("Check this for a home");
        await expect(item).toContainText(
            "Road noise is modelled for 2021, not measured. We hold no noise figure for this postcode. For a home, check in person.",
        );
        await expect(item).not.toContainText("layer on the map");
        await expect(
            item.getByRole("link", { name: "Government road and rail noise mapping (gov.uk) ↗" }),
        ).toBeVisible();
    },
);
Then(/^it does not read "rail noise isn't in this source"$/, async ({ page }) => {
    expect(await routeRow(page, "Noise").innerText()).not.toContain(
        "rail noise isn't in this source",
    );
});
Then("no noise level, decibel figure or band is shown for the home", async ({ page }) => {
    expect(await routeRow(page, "Noise").innerText()).not.toMatch(
        /\bdB\b|decibel|\bband\b|\d+ ?dB/i,
    );
});

When(/^the visitor reads any row marked "Check this"$/, async ({ page }) => {
    await expect(page.locator("div.border-dashed")).not.toHaveCount(0);
});
Then(
    /^the row says "We haven't checked" or "Check this: we haven't checked it", or, for noise, "Check this for a home"$/,
    async ({ page }) => {
        const inTopics = page.locator("#topics div.border-dashed");
        for (let i = 0; i < (await inTopics.count()); i++)
            expect(await inTopics.nth(i).innerText()).toMatch(/We haven't checked/);
        for (const topic of routeOnly()) {
            const text = await routeRow(page, topic.name).innerText();
            expect(text).toMatch(
                topic.key === "noise"
                    ? /Check this for a home/
                    : /Check this: we haven't checked it/,
            );
        }
    },
);
Then(
    /^it shows no tick, no colour for a result, no "clear", "safe", "verified" or "approved", and no count \(rules 4 and 7\)$/,
    async ({ page }) => {
        const rows = [
            page.locator("#topics div.border-dashed"),
            page.locator("#not-yet-covered li"),
        ];
        for (const rowSet of rows) {
            for (const text of await rowSet.allInnerTexts()) {
                expect(text).not.toMatch(/[✓✔☑]|\b(clear|safe|verified|approved)\b/i);
            }
        }
        // "Article 4" is the name of a kind of direction, not a count.
        for (const text of await page.locator("#topics div.border-dashed").allInnerTexts())
            expect(text.replaceAll("Article 4", "Article")).not.toMatch(/\d/);
    },
);
Then(
    /^it is left out of At a glance's counts and of the coverage total \(GLANCE-05\)$/,
    async ({ page }) => {
        const { coverageTotal } = areaResultFor(sampleFoundPostcode()).glance;
        expect(coverageTotal).toBe(registry().filter((topic) => topic.counted).length);
        await expect(glance(page)).toContainText(`of ${coverageTotal} topics returned facts`);
    },
);
Then(
    /^its link says it goes to an official service and carries no postcode unless it says so \(AREA-18\)$/,
    async ({ page }) => {
        const links = page.locator("#topics div.border-dashed a, #not-yet-covered a[href]");
        const count = await links.count();
        expect(count).toBeGreaterThan(3);
        for (let i = 0; i < count; i++) {
            const href = (await links.nth(i).getAttribute("href")) ?? "";
            expect(decodeURIComponent(href), href).not.toMatch(/NB1\s?4XY/i);
            if (href.startsWith("http"))
                expect(await links.nth(i).getAttribute("rel")).toContain("noreferrer");
        }
    },
);

When(
    /^the visitor reads "Not yet covered here" and opens "Energy certificate of a home"$/,
    async ({ page }) => {
        await expect(routeRow(page, "Energy certificate of a home")).toBeVisible();
    },
);
Then(
    /^the row reads "Check this: we haven't checked it" with "The energy certificate of a home: its rating, the certificate's own running-cost estimates and suggested improvements\. You need the certificate number\." and the link "Check an energy certificate" opens "\/energy-certificate", beside the official link "Find an energy certificate \(gov\.uk\) ↗"$/,
    async ({ page }) => {
        const item = routeRow(page, "Energy certificate of a home");
        await expect(item).toContainText("Check this: we haven't checked it");
        await expect(item).toContainText(
            "The energy certificate of a home: its rating, the certificate's own running-cost estimates and suggested improvements. You need the certificate number.",
        );
        await expect(
            item.getByRole("link", { name: "Check an energy certificate" }),
        ).toHaveAttribute("href", "/energy-certificate");
        await expect(
            item.getByRole("link", { name: "Find an energy certificate (gov.uk) ↗" }),
        ).toBeVisible();
    },
);
Then(
    /^no rating, cost, status or colour is shown on the row, the postcode is not sent to the page, and the row is left out of At a glance's counts and of the coverage total \(GLANCE-05\)$/,
    async ({ page }) => {
        const item = routeRow(page, "Energy certificate of a home");
        expect(await item.innerText()).not.toMatch(/\d|£/);
        const href =
            (await item
                .getByRole("link", { name: "Check an energy certificate" })
                .getAttribute("href")) ?? "";
        expect(href).toBe("/energy-certificate");
        await expect(glance(page)).toContainText(
            `of ${areaResultFor(sampleFoundPostcode()).glance.coverageTotal} topics returned facts`,
        );
    },
);

// ---- Share (SHARE-01 to SHARE-05) ----

const LINK = (postcode: string) => `/area#postcode=${encodeURIComponent(postcode)}`;
const shareButton = (page: Page) => page.getByRole("button", { name: /^(Share|Link copied)$/ });

Given(
    /^the result for "([^"]+)" is open on a phone that offers a share sheet$/,
    async ({ page }, postcode: string) => {
        await page.setViewportSize(PHONE);
        await page.addInitScript(() => {
            const shared: { title?: string; url?: string }[] = [];
            Object.defineProperty(window, "__shared", { value: shared });
            Object.defineProperty(navigator, "share", {
                configurable: true,
                value: (data: { title?: string; url?: string }) => {
                    shared.push(data);
                    return Promise.resolve();
                },
            });
        });
        await open(page, postcode);
    },
);
When(/^the visitor chooses "Share" in the result's header$/, async ({ page }) => {
    await shareButton(page).click();
});
Then("the device's share sheet opens with the link to the result", async ({ page }) => {
    const shared = await page.evaluate(
        () => (window as unknown as { __shared: { title?: string; url?: string }[] }).__shared,
    );
    expect(shared).toHaveLength(1);
    expect(shared[0]?.url).toBe(`${new URL(page.url()).origin}${LINK(NB1)}`);
    expect(shared[0]?.title ?? "").not.toMatch(/NB1|4XY/i);
});
Then(
    "no account is needed, and nothing is stored or logged to make the link",
    async ({ page, context, areaApi }) => {
        expect(
            await page.evaluate(() => ({
                local: localStorage.length,
                session: sessionStorage.length,
                cookie: document.cookie,
            })),
        ).toEqual({ local: 0, session: 0, cookie: "" });
        expect(await context.cookies()).toEqual([]);
        expect(areaApi.calls).toEqual([]);
    },
);

Given(
    /^the result for "([^"]+)" is open on a desktop with no share sheet$/,
    async ({ page, context }, postcode: string) => {
        await context.grantPermissions(["clipboard-read", "clipboard-write"]);
        await page.setViewportSize(DESKTOP);
        await page.addInitScript(() =>
            Object.defineProperty(navigator, "share", { configurable: true, value: undefined }),
        );
        await open(page, postcode);
    },
);
let positionsBefore: Record<string, { x: number; y: number }> = {};
const controlsOutsideShare = (page: Page) => ({
    back: page.getByRole("link", { name: "← Check another postcode" }),
    display: page.getByRole("button", { name: /^Display/ }),
    heading: page.getByRole("heading", { level: 1, name: NB1 }),
});
Then(
    /^the link is copied and the control says "Link copied", announced to a screen reader$/,
    async ({ page }) => {
        await expect(page.getByRole("button", { name: "Link copied" })).toBeVisible();
        await expect(page.getByRole("status").filter({ hasText: "Link copied" })).toHaveCount(1);
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
            `${new URL(page.url()).origin}${LINK(NB1)}`,
        );
        positionsBefore = {};
        for (const [name, locator] of Object.entries(controlsOutsideShare(page))) {
            const box = (await locator.boundingBox())!;
            positionsBefore[name] = { x: box.x, y: box.y };
        }
    },
);
Then("the message goes away on its own, and no other control moves", async ({ page }) => {
    await expect(page.getByRole("button", { name: "Share", exact: true })).toBeVisible({
        timeout: 7000,
    });
    await expect(page.getByText("Link copied")).toHaveCount(0);
    for (const [name, locator] of Object.entries(controlsOutsideShare(page))) {
        const box = (await locator.boundingBox())!;
        expect({ x: box.x, y: box.y }, name).toEqual(positionsBefore[name]);
    }
});

Given(
    /^the result for "([^"]+)" is open and the browser refuses the copy$/,
    async ({ page }, postcode: string) => {
        await page.addInitScript(() => {
            Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
            Object.defineProperty(navigator, "clipboard", {
                configurable: true,
                value: {
                    writeText: () => Promise.reject(new DOMException("denied", "NotAllowedError")),
                },
            });
        });
        await open(page, postcode);
    },
);
// "When the visitor chooses "Share"" is handled by the shared step in recent-postcodes.steps.ts (one step, one definition).
Then(
    /^the page says "Couldn't copy\. Here's the link to copy yourself" with the link shown in a field and selected$/,
    async ({ page }) => {
        await expect(
            page.getByText("Couldn't copy. Here's the link to copy yourself"),
        ).toBeVisible();
        const field = page.getByLabel("Link", { exact: true });
        await expect(field).toHaveValue(`${new URL(page.url()).origin}${LINK(NB1)}`);
        const selected = await field.evaluate(
            (el: HTMLInputElement) =>
                el.selectionStart === 0 && el.selectionEnd === el.value.length,
        );
        expect(selected).toBe(true);
    },
);
Then(/^"Link copied" is not shown$/, async ({ page }) => {
    await expect(page.getByText("Link copied")).toHaveCount(0);
});

// SHARE-04. "Set limits" (priorities) is not built this batch (FE-105), and a topic's detail is B3: the fragment names the topic, and the
// display choices are made through the real control, so the link must still hold the postcode only.
Given(
    /^the visitor has set limits, opened a topic and picked display settings on the result for "([^"]+)"$/,
    async ({ page, context }, postcode: string) => {
        await context.grantPermissions(["clipboard-read", "clipboard-write"]);
        await page.addInitScript(() =>
            Object.defineProperty(navigator, "share", { configurable: true, value: undefined }),
        );
        await page.goto(`/area${"#postcode=" + encodeURIComponent(postcode)}`);
        await expect(page.getByRole("heading", { level: 1, name: postcode })).toBeVisible();
        await page.getByRole("button", { name: /^Display/ }).click();
        const panel = page.getByRole("dialog", { name: "Display" });
        await panel
            .getByRole("radiogroup", { name: "Theme" })
            .getByText("Dark", { exact: true })
            .click();
        await panel
            .getByRole("radiogroup", { name: "Text size" })
            .getByText("Large", { exact: true })
            .click();
        await page.keyboard.press("Escape");
        await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
        // Then open a topic (the fragment names it). A phone's sheet covers the page, so there it is closed again before sharing; a
        // desktop panel stays open beside the result while it is shared.
        await page
            .locator("#topic-flood")
            .getByRole("button", { name: "Flood", exact: true })
            .click();
        await expect(page).toHaveURL(/&topic=flood$/);
        if (page.viewportSize()!.width < 1184) {
            await page.keyboard.press("Escape");
            await expect(page).not.toHaveURL(/&topic=/);
        }
    },
);
When("the visitor shares the result", async ({ page }) => {
    await shareButton(page).click();
    await expect(page.getByRole("button", { name: "Link copied" })).toBeVisible();
});
Then(
    /^the link holds the postcode after the "#" only \(goal 7 of the pilot design\), as AREA-03 sets$/,
    async ({ page }) => {
        const link = await page.evaluate(() => navigator.clipboard.readText());
        expect(link).toBe(`${new URL(page.url()).origin}${LINK(NB1)}`);
    },
);
Then(/^it holds no limit \(PRIO-16\), no display setting and no open topic$/, async ({ page }) => {
    const link = await page.evaluate(() => navigator.clipboard.readText());
    expect(link).not.toMatch(/topic|flood|theme|dark|size|limit/i);
    expect(new URL(link).hash).toBe(`#postcode=${encodeURIComponent(NB1)}`);
});

// SHARE-05
Given(
    /^the visitor shares the result for "([^"]+)"$/,
    async ({ page, context }, postcode: string) => {
        await context.grantPermissions(["clipboard-read", "clipboard-write"]);
        await page.addInitScript(() =>
            Object.defineProperty(navigator, "share", { configurable: true, value: undefined }),
        );
        await open(page, postcode);
        await shareButton(page).click();
        await expect(page.getByRole("button", { name: "Link copied" })).toBeVisible();
    },
);
When("the visitor reads the link", async ({ page }) => {
    await expect(page.getByRole("button", { name: "Link copied" })).toBeVisible();
});
Then(
    /^the query string is empty, so the postcode never reaches a server log \(0014, 0053\)$/,
    async ({ page }) => {
        const link = await page.evaluate(() => navigator.clipboard.readText());
        expect(link).not.toContain("?");
        expect(new URL(link).search).toBe("");
        expect(new URL(page.url()).search).toBe("");
    },
);
Then(
    /^no client-side analytics event, error report or page title ever holds the postcode: any such tool strips `location\.hash` before it sends anything \(as COMPARE-33\)$/,
    async ({ page }) => {
        expect(await page.title()).not.toMatch(/NB1|4XY/i);
        const sent: string[] = [];
        page.on("request", (request) => sent.push(request.url()));
        await page.reload();
        await expect(page.getByRole("heading", { level: 1, name: NB1 })).toBeVisible();
        for (const url of sent) expect(decodeURIComponent(url), url).not.toMatch(/NB1\s?4XY/i);
    },
);

// ---- DISP-02, DISP-04: Larger text ----

When(/^the user chooses the text size "Larger"$/, async ({ page }) => {
    await page.getByRole("button", { name: /^Display/ }).click();
    await page
        .getByRole("dialog", { name: "Display" })
        .getByRole("radiogroup", { name: "Text size" })
        .getByText("Larger", { exact: true })
        .click();
    await expect(page.locator("html")).toHaveAttribute("data-text-size", "larger");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Display" })).toHaveCount(0);
});
Then("the result reflows to one column", async ({ page }) => {
    const topics = (await page.locator("#topics").boundingBox())!;
    const places = page.getByRole("complementary", { name: /^Places near / });
    // One column: the places column is not drawn beside the topics (it is hidden), or at least not to their right.
    if (await places.isVisible())
        expect((await places.boundingBox())!.x).toBeLessThanOrEqual(topics.x);
    const columns = await page.locator("#topics").evaluate((el) => {
        const grid = el.parentElement?.parentElement;
        return grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").length : 1;
    });
    expect(columns).toBe(1);
});
Then("the page has no sideways scroll", async ({ page }) => {
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        ),
    ).toBe(true);
});
