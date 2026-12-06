import { expect, type Page } from "@playwright/test";
import { Given, Then, When } from "../support/fixtures";
import {
    foundAnswerFor,
    NON_SAMPLE_POSTCODE,
    sampleFoundPostcode,
    sampleUnknownPostcode,
    topicNames,
} from "../support/area-answers";
import { requestsAfterTyping } from "./landing-search.steps";

// Check an area, B1 (#153): the form and the states of a check. The postcode of a non-sample check (NB2 2AA) is in no fixture, so the page
// asks the API; every request to it is mocked with an answer typed from the contract (support/area-api.ts). Sample postcodes are answered
// from the bundled copies and make no request. Page-wide checks run once per page in pages.spec.ts.

const FIELD = "Postcode";

// The page's status line (role="status", screen readers only) repeats each state's title, so visible text is looked up outside it.
const shown = (page: Page, text: string, options?: { exact?: boolean }) =>
    page.getByText(text, options).and(page.locator(":not([role='status'])"));
const MESSAGE = (example: string) => `Enter a full postcode, like ${example}.`;

async function type(page: Page, text: string) {
    const field = page.getByLabel(FIELD, { exact: true });
    await field.fill(text);
    await field.press("Enter");
}

Given("the user is on Check an area", async ({ page }) => {
    await page.goto("/area");
    await expect(page.getByRole("heading", { level: 1, name: "Check an area" })).toBeVisible();
    await expect(page.getByLabel(FIELD, { exact: true })).toBeVisible();
});

// AREA-03
Then(
    /^the address bar shows the postcode after "#postcode=", and the query string holds no postcode$/,
    async ({ page }) => {
        await expect(page).toHaveURL(/\/area#postcode=NB1%204XY$/);
        const url = new URL(page.url());
        expect(url.search).toBe("");
        // In the result header: "How we got this" repeats the postcode further down.
        await expect(
            page.locator("main header").getByText("NB1 4XY", { exact: true }),
        ).toBeVisible();
    },
);

// AREA-04
When("the user checks an incomplete postcode", async ({ page }) => {
    await type(page, "NB1 4X");
});

Then(
    /^an inline message under the "Postcode" field explains the format, and no search is made$/,
    async ({ page, areaApi }) => {
        const field = page.getByLabel(FIELD, { exact: true });
        const message = shown(page, MESSAGE(sampleFoundPostcode()));
        await expect(message).toBeVisible();
        await expect(
            shown(page, "Nothing is searched until the postcode is complete."),
        ).toBeVisible();
        expect(await field.getAttribute("aria-describedby")).toBeTruthy();
        await expect(field).toBeFocused();
        // The message sits under the field.
        const [fieldBox, messageBox] = [await field.boundingBox(), await message.boundingBox()];
        expect(messageBox?.y ?? 0).toBeGreaterThan((fieldBox?.y ?? 0) + (fieldBox?.height ?? 0));
        // No search: the address holds no postcode and no request was made.
        expect(new URL(page.url()).hash).toBe("");
        expect(areaApi.calls).toEqual([]);
    },
);

// AREA-05
When(
    "the user checks a well-formed postcode that the sample data doesn't know",
    async ({ page }) => {
        await type(page, sampleUnknownPostcode());
    },
);

Then(/^"We couldn't find that postcode" is shown, and no topic is shown$/, async ({ page }) => {
    await expect(shown(page, "We couldn't find that postcode")).toBeVisible();
    for (const topic of topicNames().topics) {
        await expect(shown(page, topic.name, { exact: true })).toHaveCount(0);
    }
    await expect(page.locator("[data-skeleton]")).toHaveCount(0);
});

// AREA-06
When(
    "the user checks a complete postcode and the results are still loading",
    async ({ page, areaApi }) => {
        areaApi.answer(200, foundAnswerFor(NON_SAMPLE_POSTCODE), { delayMs: 8000 });
        await type(page, NON_SAMPLE_POSTCODE);
        await expect(shown(page, `Checking ${NON_SAMPLE_POSTCODE}…`)).toBeVisible();
    },
);

Then("each topic shows a loading skeleton, and no topic shows as empty", async ({ page }) => {
    const topics = topicNames().topics;
    const skeletons = page.locator("[data-skeleton]");
    await expect(skeletons).toHaveCount(topics.length);
    for (const topic of topics) {
        await expect(shown(page, `Loading ${topic.name}`)).toHaveCount(1);
    }
    // No topic is drawn as an empty row, and no result is shown yet.
    await expect(page.getByRole("heading", { level: 2, name: NON_SAMPLE_POSTCODE })).toHaveCount(0);
});

// AREA-08. The WALES-1 home's postcode is not complete under FE-90 (design, agent's call 1), so the answer is a typed "not covered"
// for a complete synthetic postcode, as the plan fixes.
When(
    /^the user checks the postcode of home "([^"]+)"$/,
    async ({ page, areaApi }, home: string) => {
        expect(home).toBe("WALES-1");
        areaApi.answer(200, { state: "notCovered", nation: "wales" });
        await type(page, NON_SAMPLE_POSTCODE);
    },
);

Then(
    /^a "Not yet covered" card is shown on Check an area with the postcode still only after "#postcode=", and no topic is shown as empty$/,
    async ({ page }) => {
        await expect(shown(page, "Not yet covered", { exact: true })).toBeVisible();
        await expect(
            shown(
                page,
                `${NON_SAMPLE_POSTCODE} is in Wales. Vestagraph covers England only for now.`,
            ),
        ).toBeVisible();
        const url = new URL(page.url());
        expect(url.hash).toBe("#postcode=NB2%202AA");
        expect(url.search).toBe("");
        for (const topic of topicNames().topics) {
            await expect(shown(page, topic.name, { exact: true })).toHaveCount(0);
        }
        await expect(page.locator("[data-skeleton]")).toHaveCount(0);
    },
);

// AREA-15. The sample check makes no request; a second check of a postcode that is in no fixture posts it in the body only.
Then(
    "no request the page makes by itself carries the postcode in its URL path or query string",
    async ({ page, areaApi }) => {
        for (const request of requestsAfterTyping.get(page) ?? []) {
            expect(request.url(), request.url()).not.toMatch(/4XY|4xy/);
        }
        areaApi.answer(200, foundAnswerFor(NON_SAMPLE_POSTCODE));
        await page.goto("/area");
        const seen: string[] = [];
        page.on("request", (request) => seen.push(request.url()));
        await type(page, NON_SAMPLE_POSTCODE);
        await expect(
            page.getByRole("heading", { level: 2, name: NON_SAMPLE_POSTCODE }),
        ).toBeVisible();
        expect(areaApi.calls).toHaveLength(1);
        const [call] = areaApi.calls;
        expect(call?.method).toBe("POST");
        expect(call?.body).toEqual({ postcode: NON_SAMPLE_POSTCODE });
        for (const url of [...seen, call?.url ?? ""]) {
            expect(decodeURIComponent(url), url).not.toMatch(/NB2\s?2AA/i);
        }
    },
);

// AREA-19
When(
    /^the user checks a complete postcode and the request to our service fails \(network or our API down\)$/,
    async ({ page, areaApi }) => {
        areaApi.abort();
        await type(page, NON_SAMPLE_POSTCODE);
    },
);

Then(
    /^the page shows "Couldn't load this · Try again", never "We couldn't find that postcode" and never an empty or clean result$/,
    async ({ page }) => {
        await expect(shown(page, "Couldn't load this", { exact: true })).toBeVisible();
        await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
        await expect(shown(page, "We couldn't find that postcode")).toHaveCount(0);
        await expect(shown(page, "Not yet covered")).toHaveCount(0);
        await expect(page.locator("[data-skeleton]")).toHaveCount(0);
        for (const topic of topicNames().topics) {
            await expect(shown(page, topic.name, { exact: true })).toHaveCount(0);
        }
    },
);

// AREA-30. The result is the sample's, so going offline makes no request that could fail the check.
Given("the user has checked a complete postcode and the results are shown", async ({ page }) => {
    await page.goto("/area");
    await type(page, sampleFoundPostcode());
    await expect(
        page.locator("main header").getByText("Sample data: a made-up town"),
    ).toBeVisible();
});

const shownBeforeOffline = new WeakMap<Page, string>();

When("the device goes offline", async ({ page, context }) => {
    shownBeforeOffline.set(page, await page.locator("main").innerText());
    await context.setOffline(true);
});

Then(
    /^the page says the connection is down and offers "Try again" for when it is back, and the results already shown stay on the page unchanged$/,
    async ({ page, context }) => {
        await expect(shown(page, "You're offline", { exact: true })).toBeVisible();
        await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
        // The results are unchanged: every line of the main content from before is still there.
        const after = await page.locator("main").innerText();
        const before = shownBeforeOffline.get(page) ?? "";
        expect(before).not.toBe("");
        for (const line of before.split("\n").filter(Boolean)) {
            expect(after, line).toContain(line);
        }
        await context.setOffline(false);
    },
);

// AREA-52
Given(
    /^the user has the result for the postcode of home "([^"]+)" \("Not yet covered"\) open, and then the result for "([^"]+)" \(not found\)$/,
    async ({ page, areaApi }, home: string, unknown: string) => {
        expect(home).toBe("WALES-1");
        expect(unknown).toBe(sampleUnknownPostcode());
        areaApi.answer(200, { state: "notCovered", nation: "wales" });
        await page.goto("/area");
        await type(page, NON_SAMPLE_POSTCODE);
        await expect(shown(page, "Not yet covered", { exact: true })).toBeVisible();
        await expect(shown(page, "Ask about this area")).toHaveCount(0);
        await type(page, unknown);
        await expect(shown(page, "We couldn't find that postcode")).toBeVisible();
    },
);

When("the user looks for the entry", async ({ page }) => {
    await expect(shown(page, "We couldn't find that postcode")).toBeVisible();
});

Then(
    /^neither result shows "Ask about this area", because there is nothing to ask about \(WCHAT-151\)$/,
    async ({ page }) => {
        await expect(shown(page, "Ask about this area")).toHaveCount(0);
        await page.goBack();
        await expect(shown(page, "Not yet covered", { exact: true })).toBeVisible();
        await expect(shown(page, "Ask about this area")).toHaveCount(0);
    },
);

// SHARE-06 and SHARE-07: a shared link is checked as if typed. SHARE-06's step shows the result for a sample link; the loading, not found
// and not covered states a link can open are covered by AREA-05, AREA-06 and AREA-08 (the same code path as a typed postcode).
Given(/^the visitor opens a shared link holding "([^"]+)"$/, async ({ page }, text: string) => {
    await page.goto(`/area#postcode=${encodeURIComponent(text)}`);
});

When("the page has loaded", async ({ page }) => {
    await page.waitForLoadState("load");
});

Then(
    /^the result for "([^"]+)" is shown as if typed, with the same loading, not found and not covered states as a typed search \(AREA-05, AREA-06, AREA-08\)$/,
    async ({ page }, postcode: string) => {
        await expect(page.getByRole("heading", { level: 2, name: postcode })).toBeVisible();
    },
);

Then(
    /^nothing about the visit is stored or logged, except the Recent postcodes list when the visitor has turned it on \(RECENT-07\), and no analytics event, error report or page title holds the postcode \(SHARE-05\)$/,
    async ({ page, context }) => {
        expect(await page.title()).not.toMatch(/NB1|4XY/i);
        expect(
            await page.evaluate(() => ({
                local: window.localStorage.length,
                session: window.sessionStorage.length,
                cookie: document.cookie,
            })),
        ).toEqual({ local: 0, session: 0, cookie: "" });
        expect(await context.cookies()).toEqual([]);
    },
);

Then(
    /^the result for "([^"]+)" is shown, as if the postcode had been typed with that case and spacing$/,
    async ({ page }, postcode: string) => {
        await expect(page.getByRole("heading", { level: 2, name: postcode })).toBeVisible();
    },
);

Then(
    "a link holding an incomplete postcode shows the message of AREA-04 and makes no search",
    async ({ page, areaApi }) => {
        await page.goto(`/area#postcode=${encodeURIComponent("NB1 4X")}`);
        await page.reload();
        await expect(shown(page, MESSAGE(sampleFoundPostcode()))).toBeVisible();
        expect(areaApi.calls).toEqual([]);
    },
);
