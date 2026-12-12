import { expect, type Locator, type Page } from "@playwright/test";
import { Given, Then, When } from "../support/fixtures";
import { topicRegistry } from "../support/area-answers";
import { checkDetail, THANKS } from "../support/report-checks";

// Report a problem (REPORT-01, REPORT-06, REPORT-11 to REPORT-20, REPORT-29 to REPORT-31). The two API calls are mocked (support/report-api.ts):
// a step sets the answer before the page sends. The server's own checks (REPORT-21 to REPORT-28, REPORT-31's refusal) are pytest's job;
// here the page's side of each is checked.

// A step written as the scenario's exact words: a cucumber expression reads "(...)" as optional text and "/" as a choice, so these are
// matched as regular expressions.
const words = (text: string) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);

const NB1 = "NB1 4XY";
const FAILED = "Couldn't send. Try again.";
const OFFLINE = "You're offline. Try again when you're back online.";

const detail = (page: Page) => page.locator("[data-topic-detail]");
const links = (page: Page) =>
    detail(page).locator('[data-report-problem] button[aria-label^="Report a problem with"]');
const keyOf = (name: string) => {
    const topic = topicRegistry().find((entry) => entry.name === name);
    if (!topic) throw new Error(`No topic called ${name}`);
    return topic.key;
};

async function open(page: Page, postcode: string) {
    await page.goto(`/area#postcode=${encodeURIComponent(postcode)}`);
    await expect(page.getByRole("heading", { level: 1, name: postcode })).toBeVisible();
}
async function openTopic(page: Page, name: string) {
    await page
        .locator(`#topic-${keyOf(name)}`)
        .getByRole("button", { name, exact: true })
        .click();
    await expect(detail(page).getByRole("heading", { level: 2, name, exact: true })).toBeVisible();
}
/** The report control of one fact: the nth link of the open detail. */
const factLink = (page: Page, index = 0): Locator => links(page).nth(index);

// Which fact a scenario is working on, so "When the page answers" and the Thens look at the same one.
const working = new WeakMap<Page, { index: number; aria: string }>();
async function pickFact(page: Page, index = 0) {
    const link = factLink(page, index);
    await expect(link).toBeVisible();
    working.set(page, { index, aria: (await link.getAttribute("aria-label")) ?? "" });
}
const block = (page: Page) => {
    const state = working.get(page);
    if (!state) throw new Error("No fact in use");
    // A reported fact has no link any more: find its block by position among the blocks.
    return detail(page).locator("[data-report-problem]").nth(state.index);
};
const choose = async (page: Page, name: string) =>
    block(page).getByRole("button", { name, exact: true }).click();
const status = (page: Page) => block(page).getByRole("status");

async function storageIsEmpty(page: Page) {
    const state = await page.evaluate(async () => ({
        local: window.localStorage.length,
        session: window.sessionStorage.length,
        cookie: document.cookie,
        caches: "caches" in window ? (await window.caches.keys()).length : 0,
    }));
    expect(state).toEqual({ local: 0, session: 0, cookie: "", caches: 0 });
}

// ---- Where it appears ----

When(
    /^the visitor opens a topic's detail \(a sheet on a phone, a panel on desktop\), for example "([^"]+)"$/,
    async ({ page }, name: string) => {
        await openTopic(page, name);
    },
);
Then(
    'each fact in the detail has its own small "Report a problem" link, after the fact and before its source stamp',
    async ({ page }) => {
        const facts = detail(page).locator("[data-fact]");
        const count = await facts.count();
        expect(count).toBeGreaterThan(0);
        for (let index = 0; index < count; index += 1) {
            const fact = facts.nth(index);
            const slot = fact.locator("[data-fact-action]").last();
            await expect(
                slot.getByRole("button", { name: /^Report a problem with / }),
            ).toBeVisible();
            // The stamp (a link or a label under the fact) comes after the slot in the document.
            const order = await fact.evaluate((element) => {
                const children = Array.from(element.children);
                const action = children.findIndex((child) =>
                    child.hasAttribute("data-fact-action"),
                );
                return { action, last: children.length - 1 };
            });
            expect(order.action).toBeGreaterThanOrEqual(0);
            expect(order.action).toBeLessThan(order.last);
        }
    },
);
Then("the link is a button with an accessible name that names the fact", async ({ page }) => {
    const all = links(page);
    const count = await all.count();
    expect(count).toBeGreaterThan(0);
    for (let index = 0; index < count; index += 1) {
        const link = all.nth(index);
        // The nearest fact (or gap) card that has a heading of its own: the name says which.
        const titled = link.locator(
            "xpath=ancestor::*[(@data-fact or @data-gap) and @aria-label][1]",
        );
        const title = await titled.getAttribute("aria-label");
        const name = (await link.getAttribute("aria-label")) ?? "";
        expect(name.startsWith("Report a problem with "), name).toBe(true);
        expect(name, name).toContain(title ?? "");
        expect(await link.evaluate((element) => element.tagName)).toBe("BUTTON");
    }
});

When("the visitor reads the rows of the result", async ({ page }) => {
    await expect(page.locator("[id^='topic-']").first()).toBeVisible();
});
Then(
    /^no row's summary line has "Report a problem" \(it is only in a topic's detail\), and no row has a second tap target for it$/,
    async ({ page }) => {
        await expect(page.getByText("Report a problem")).toHaveCount(0);
        await expect(page.locator('[aria-label^="Report a problem"]')).toHaveCount(0);
        // One tap target a row: the row's own button.
        const rows = page.locator("[id^='topic-']");
        for (let index = 0; index < (await rows.count()); index += 1) {
            expect(await rows.nth(index).getByRole("button").count()).toBeLessThanOrEqual(1);
        }
    },
);

// ---- The gap (REPORT-11) ----

When(
    /^the visitor opens the "([^"]+)" detail, where its source has no record, and chooses "Report a problem"$/,
    async ({ page, reportApi }, name: string) => {
        reportApi.answer(204);
        await openTopic(page, name);
        const gap = detail(page).locator("[data-gap]").first();
        await expect(gap).toBeVisible();
        await gap.getByRole("button", { name: /^Report a problem with / }).click();
    },
);
Then(
    /^the link is there on a record's own gap line \(for example "([^"]+)"\), on "Not known right now" and on "Not yet covered", as on a fact, and the three reasons are offered$/,
    async ({ page }, example: string) => {
        const gaps = detail(page).locator("[data-gap]");
        const sold = gaps.filter({ hasText: example });
        await expect(sold).toHaveCount(1);
        // Every gap in this detail has the control; the one opened offers the three reasons.
        const count = await gaps.count();
        for (let index = 0; index < count; index += 1) {
            await expect(gaps.nth(index).locator("[data-report-problem]")).toHaveCount(1);
        }
        const open = detail(page).locator('[data-report-problem] [role="group"]');
        for (const name of ["Wrong", "Out of date", "Missing something"]) {
            await expect(open.getByRole("button", { name, exact: true })).toBeVisible();
        }
    },
);
Then(
    words("the report is counted by topic and council only, with no record ID (REPORT-22)"),
    async ({ page, reportApi }) => {
        await detail(page)
            .locator('[data-report-problem] [role="group"]')
            .getByRole("button", { name: "Missing something", exact: true })
            .click();
        await expect.poll(() => reportApi.reports.length).toBe(1);
        const body = reportApi.reports[0]?.body as { [key: string]: unknown };
        expect(body).toMatchObject({
            source: "hm-land-registry",
            topic: "sold-nearby",
            recordId: null,
            council: null,
            reason: "missing-something",
        });
    },
);

// ---- The choices ----

Given('a fact\'s "Report a problem" is shown', async ({ page }) => {
    await open(page, NB1);
    await openTopic(page, "Schools");
    await pickFact(page);
});
When("the visitor chooses it", async ({ page }) => {
    await factLink(page, working.get(page)?.index ?? 0).click();
});
Then(
    /^three choices open under the heading "([^"]+)" \(proposed wording\), "Wrong", "Out of date" and "Missing something", with "Cancel" \(proposed wording\), and nothing is sent yet$/,
    async ({ page, reportApi }, heading: string) => {
        const group = block(page).getByRole("group", { name: heading });
        await expect(group).toBeVisible();
        const names = await group.getByRole("button").allInnerTexts();
        expect(names).toEqual(["Wrong", "Out of date", "Missing something", "Cancel"]);
        expect(reportApi.calls).toEqual([]);
    },
);
Then("no text field is offered, because a report has no free text", async ({ page }) => {
    await expect(detail(page).getByRole("textbox")).toHaveCount(0);
    await expect(detail(page).locator("input, textarea, [contenteditable]")).toHaveCount(0);
});

Given("the three choices are open", async ({ page }) => {
    await open(page, NB1);
    await openTopic(page, "Schools");
    await pickFact(page);
    await factLink(page).click();
    await expect(block(page).getByRole("group")).toBeVisible();
});

// REPORT-13: "When the visitor chooses \"Out of date\"" is the shared step in recent-postcodes.steps.ts, which answers 204 and
// clicks the reason when Report a problem's choices are open.
Then(
    /^the report is sent with the reason "out-of-date" behind the invisible bot check \(0014 part 1\), with no question for the visitor$/,
    async ({ page, reportApi }) => {
        await expect.poll(() => reportApi.reports.length).toBe(1);
        // The bot check asked the server for a challenge, and the visitor was asked nothing: no dialog, no field.
        expect(reportApi.calls.map((call) => call.method)).toEqual(["GET", "POST"]);
        const body = reportApi.reports[0]?.body as { reason: string; altcha: string };
        expect(body.reason).toBe("out-of-date");
        expect(body.altcha.length).toBeGreaterThan(20);
        await expect(page.getByRole("dialog", { name: /bot|human|verify/i })).toHaveCount(0);
        await expect(detail(page).getByRole("textbox")).toHaveCount(0);
        await expect(status(page)).toHaveText(THANKS);
    },
);
Then(
    '"Wrong" sends "wrong" and "Missing something" sends "missing-something", and no other reason exists',
    async ({ page, reportApi }) => {
        // Two more facts, one reason each; every other fact offers the same four buttons and no more.
        for (const [index, name] of [
            [1, "Wrong"],
            [2, "Missing something"],
        ] as const) {
            await factLink(page, 0).click();
            const group = detail(page).locator('[data-report-problem] [role="group"]');
            expect(await group.getByRole("button").allInnerTexts()).toEqual([
                "Wrong",
                "Out of date",
                "Missing something",
                "Cancel",
            ]);
            await group.getByRole("button", { name, exact: true }).click();
            await expect.poll(() => reportApi.reports.length).toBe(index + 1);
        }
        const reasons = reportApi.reports.map((call) => (call.body as { reason: string }).reason);
        expect(reasons).toEqual(["out-of-date", "wrong", "missing-something"]);
    },
);

// REPORT-14
When('the visitor chooses "Cancel", or presses Escape', async ({ page }) => {
    await choose(page, "Cancel");
    await expect(block(page).getByRole("group")).toHaveCount(0);
    await expect(factLink(page)).toBeFocused();
    // Again, closed with Escape.
    await factLink(page).click();
    await expect(block(page).getByRole("group")).toBeVisible();
    await page.keyboard.press("Escape");
});
Then(
    'the choices close, focus returns to the "Report a problem" link, and nothing is sent or remembered',
    async ({ page, reportApi }) => {
        await expect(block(page).getByRole("group")).toHaveCount(0);
        await expect(detail(page)).toBeVisible(); // Escape closed the choices, not the topic
        await expect(factLink(page)).toBeFocused();
        expect(reportApi.calls).toEqual([]);
        await storageIsEmpty(page);
    },
);

// ---- Sent, failed, offline, limited ----

async function chooseReason(page: Page) {
    await open(page, NB1);
    await openTopic(page, "Schools");
    await pickFact(page);
    await factLink(page).click();
    await choose(page, "Wrong");
}

Given("the visitor has chosen a reason and the report was sent", async ({ page, reportApi }) => {
    reportApi.answer(204);
    await chooseReason(page);
});
Given(
    "the visitor has chosen a reason and the bot check failed or the server answered with an error",
    async ({ page, reportApi }) => {
        reportApi.answer(500, { type: "about:blank", title: "Internal Server Error", status: 500 });
        await chooseReason(page);
    },
);
Given("the visitor has chosen a reason and the device is offline", async ({ page, context }) => {
    await open(page, NB1);
    await openTopic(page, "Schools");
    await pickFact(page);
    await factLink(page).click();
    await context.setOffline(true);
    await choose(page, "Wrong");
});
Given(
    /^the visitor has reached a report limit \(per person: .*\)$/,
    async ({ page, reportApi }) => {
        // Cloudflare's rate-limit page is HTML, not the API's JSON.
        reportApi.answer(429, "<html><body><h1>Too many requests</h1></body></html>", {
            contentType: "text/html",
        });
        await chooseReason(page);
    },
);
When("the visitor chooses a reason", async ({ page }) => {
    // The Given chose one behind the answer it set up; here the page is waited on until it has answered.
    await expect(status(page)).not.toBeEmpty();
});
When("the page answers", async ({ page }) => {
    await expect(status(page)).not.toBeEmpty();
});

Then(
    /^it says "Thanks\. We count reports for each fact to see what needs checking\. We can't reply\." \(proposed wording, for the founder's copy review\), announced to a screen reader$/,
    async ({ page }) => {
        // role="status" is a polite live region: its text is announced when it changes.
        await expect(status(page)).toHaveText(THANKS);
        expect(await status(page).getAttribute("role")).toBe("status");
        await expect(block(page).getByText("Reported", { exact: true })).toBeVisible();
    },
);
Then("it does not say the fact was changed, checked or fixed", async ({ page }) => {
    const words = (await block(page).innerText()).toLowerCase();
    expect(words).not.toMatch(/changed|checked|fixed|verified|corrected|updated/);
});

// REPORT-16
Given("a report was sent for a fact", async ({ page, reportApi }) => {
    reportApi.answer(204);
    await chooseReason(page);
    await expect(block(page).getByText("Reported", { exact: true })).toBeVisible();
});
When(
    "the visitor reads the fact again, then closes the page and opens it again",
    async ({ page }) => {
        // Close and open the topic: the fact still says Reported (the page's memory).
        await detail(page).getByRole("button", { name: "Close" }).click();
        await expect(detail(page)).toHaveCount(0);
        await openTopic(page, "Schools");
        await expect(block(page).getByText("Reported", { exact: true })).toBeVisible();
        // Close the page: a reload starts a new page with a new memory.
        await page.reload();
        await expect(page.getByRole("heading", { level: 1, name: NB1 })).toBeVisible();
        // The open topic is in the address, so the reopened page shows it again.
        await expect(
            detail(page).getByRole("heading", { level: 2, name: "Schools" }),
        ).toBeVisible();
    },
);
Then(
    /^the fact shows "Reported" \(proposed wording\) until the page is closed, kept in the page's memory only$/,
    async ({ page }) => {
        // The first half was checked in the When; what remains is that nothing was put on the device to make it last.
        await storageIsEmpty(page);
    },
);
Then(
    words(
        'after the page is reopened the fact shows "Report a problem" again, and nothing was written to the browser (no cookie, storage or cache), because "already reported" on this device would need PECR consent',
    ),
    async ({ page }) => {
        await expect(factLink(page)).toBeVisible();
        await expect(detail(page).getByText("Reported", { exact: true })).toHaveCount(0);
        await storageIsEmpty(page);
    },
);

// REPORT-17 to REPORT-19
async function failedLine(page: Page, line: string) {
    await expect(status(page)).toHaveText(line);
    await expect(block(page).getByText("Reported", { exact: true })).toHaveCount(0);
}
Then(
    /^it says "Couldn't send\. Try again\." \(proposed wording\) and the fact is not marked "Reported"$/,
    async ({ page }) => failedLine(page, FAILED),
);
Then(
    "the choices can be opened again, and no free text or detail of the failure is shown",
    async ({ page }) => {
        await factLink(page).click();
        await expect(block(page).getByRole("group")).toBeVisible();
        await expect(detail(page).getByRole("textbox")).toHaveCount(0);
        const words = await block(page).innerText();
        expect(words).not.toMatch(/500|error|internal|server|status/i);
    },
);
Then(
    /^it says "You're offline\. Try again when you're back online\." \(proposed wording\) and the fact is not marked "Reported"$/,
    async ({ page }) => failedLine(page, OFFLINE),
);
Then("nothing is held on the device to send later", async ({ page, reportApi, context }) => {
    expect(reportApi.reports).toEqual([]);
    await context.setOffline(false);
    await storageIsEmpty(page);
    // Back online, nothing is sent by itself.
    await page.waitForTimeout(500);
    expect(reportApi.reports).toEqual([]);
});
Then(
    /^the page says "Couldn't send\. Try again\." exactly as in REPORT-17, with no mention of a limit, a count or a time$/,
    async ({ page }) => {
        await failedLine(page, FAILED);
        const words = (await block(page).innerText()).toLowerCase();
        expect(words).not.toMatch(/limit|too many|\d|minute|second|hour|wait/);
    },
);
Then(
    words(
        "the API never sees or keeps an IP address or client key: the per-person limit is applied at the edge, and the API keeps only a count of reports in the hour (0014)",
    ),
    async ({ reportApi }) => {
        // The page's side: the report carries no client key or address, so there is nothing for the API to keep.
        const call = reportApi.reports[0];
        const body = call?.body as { [key: string]: unknown };
        expect(Object.keys(body).sort()).toEqual(
            ["altcha", "council", "reason", "recordId", "source", "topic"].sort(),
        );
        const names = Object.keys(call?.headers ?? {});
        expect(
            names.filter((name) => /forwarded|client|ip|session|authorization/i.test(name)),
        ).toEqual([]);
        expect(call?.headers.cookie).toBeUndefined();
    },
);

// ---- What is sent (REPORT-20) ----

Given(
    /^the visitor reports a fact on the result for "([^"]+)"$/,
    async ({ page, reportApi }, postcode: string) => {
        reportApi.answer(204);
        await open(page, postcode);
        await openTopic(page, "Getting around");
        // The stop's own fact (its record is a NaPTAN stop), not a bus route drawn under it.
        const stop = detail(page).locator('[data-record$="-AREA-TRANSPORT-STOP-1"]');
        const index = await detail(page)
            .locator("[data-report-problem]")
            .evaluateAll(
                (blocks, id) =>
                    blocks.findIndex(
                        (block) =>
                            block.closest("[data-record]")?.getAttribute("data-record") === id,
                    ),
                await stop.getAttribute("data-record"),
            );
        await pickFact(page, index);
        await factLink(page, index).click();
        await choose(page, "Out of date");
    },
);
When("the report is sent", async ({ page, reportApi }) => {
    await expect.poll(() => reportApi.reports.length).toBe(1);
    await expect(status(page)).toHaveText(THANKS);
});
const sentBody = (reportApi: { reports: readonly { body: unknown }[] }) =>
    reportApi.reports[0]?.body as { [key: string]: unknown };
Then(
    words(
        "the request body holds the source, the topic, the fact's record ID only where REPORT-21 allows one, the council (or null where our data holds none for the area, so it is never guessed), the reason and the bot-check proof, and nothing else",
    ),
    async ({ reportApi }) => {
        const body = sentBody(reportApi);
        expect(Object.keys(body).sort()).toEqual(
            ["altcha", "council", "reason", "recordId", "source", "topic"].sort(),
        );
        expect(body).toMatchObject({
            source: "naptan",
            topic: "getting-around",
            recordId: null,
            council: "E06999001",
            reason: "out-of-date",
        });
        expect(typeof body.altcha).toBe("string");
    },
);
Then(
    words(
        "it holds no date: the server stamps the day itself (Europe/London) when it counts, so a client cannot back-date or future-date a count",
    ),
    async ({ reportApi }) => {
        const { altcha, ...rest } = sentBody(reportApi);
        expect(altcha).toBeTruthy();
        expect(JSON.stringify(rest)).not.toMatch(/\d{4}-\d{2}-\d{2}|\d{2}:\d{2}/);
    },
);
Then(
    words(
        "it holds no postcode (the area is the council's code), is not in a query string, and is not written to a server, application, hosting or tracing log",
    ),
    async ({ reportApi }) => {
        for (const call of reportApi.calls) {
            expect(new URL(call.url).search, call.url).toBe("");
            const everything = JSON.stringify(call).toUpperCase().replace(/[\s-]/g, "");
            expect(everything).not.toContain("NB14XY");
        }
        // The logs are the server's: pytest checks that the API logs no body value (test_api_report_problem.py).
    },
);
Then(
    /^the record ID is the SOURCE's own public identifier for that place .*$/,
    async ({ reportApi }) => {
        // No sample record carries one (#349), so the id is null; Vestagraph's own id, which holds the postcode, is never sent.
        const body = sentBody(reportApi);
        expect(body.recordId).toBeNull();
        expect(JSON.stringify(body)).not.toMatch(/AREA-STOP|NB1-4XY/);
    },
);

// ---- REPORT-31 ----

Given(
    /^the source, the topic, the record and the council exist together in the API's own data \(BE-50: "Record exists in our data"\)$/,
    async ({ page }) => {
        await open(page, NB1);
        await openTopic(page, "Getting around");
        await pickFact(page);
    },
);
When(
    /^a report arrives whose source, topic, record ID and council do not exist together in that data, or whose topic is not a counted topic of the registry$/,
    async ({ page, reportApi }) => {
        // The API refuses it (400, "Report not accepted"); the mock answers so.
        reportApi.answer(400, {
            type: "https://vestagraph.com/problems/report-not-accepted",
            title: "Report not accepted",
            status: 400,
        });
        await factLink(page).click();
        await choose(page, "Wrong");
    },
);
Then(
    /^it is refused silently with the same wording as a failure \("Couldn't send\. Try again\.", REPORT-17\), and nothing is stored or logged$/,
    async ({ page }) => {
        await failedLine(page, FAILED);
        expect((await block(page).innerText()).toLowerCase()).not.toContain("not accepted");
        await storageIsEmpty(page);
    },
);
Then(
    /^a value the client made up \(an address, a name, a postcode, a very long ID\) never reaches a count, .*$/,
    async ({ reportApi }) => {
        // The page sends only values it took from the registry and the record sources table, so nothing a visitor typed can be in it; the
        // server refuses a value it does not hold (pytest). The page has no field to type into.
        const body = sentBody(reportApi);
        expect(body.recordId).toBeNull();
        expect(String(body.source)).toMatch(/^[a-z0-9-]+$/);
        expect(String(body.topic)).toMatch(/^[a-z0-9-]+$/);
        expect(String(body.council)).toMatch(/^[EWSN]0[2-9][0-9]{6}$/);
    },
);
Then(
    "the server stores a record ID only for the record kinds of REPORT-21, and drops it otherwise, counting the report by topic and council",
    async ({ reportApi }) => {
        // The page's side: it never offers a record ID, so the server has none to drop (the server's side is pytest's).
        expect(sentBody(reportApi).recordId).toBeNull();
    },
);

// ---- REPORT-29 ----

Given("counts exist for a fact", async ({ page }) => {
    await open(page, NB1);
});
When("any visitor reads that fact, its detail or any page", async ({ page }) => {
    await openTopic(page, "Schools");
    await expect(factLink(page)).toBeVisible();
});
Then(
    /^no count, no "reported N times" and no list of reports is shown, and nothing of the counts is published$/,
    async ({ page, reportApi }) => {
        const words = await page.locator("body").innerText();
        expect(words).not.toMatch(/reported\s+\d|\b\d+\s+reports?\b|reports? so far/i);
        expect(words).not.toMatch(/\bReported\b/);
        expect(reportApi.calls).toEqual([]);
    },
);
Then(
    words("publishing them would need its own decision (small-number rules, SE-05)"),
    async ({ reportApi }) => {
        // The page never asks for counts: it has no call that reads them.
        expect(reportApi.calls.filter((call) => call.method === "GET")).toEqual([]);
    },
);
Then(
    /^the founder reads a count as a signal only, to decide what to check; one actor can inflate it .*$/,
    async ({ page }) => {
        // Nothing on the page presents a report as a finding.
        const words = (await detail(page).innerText()).toLowerCase();
        expect(words).not.toMatch(/most reported|often reported|flagged by/);
    },
);

// ---- REPORT-30 ----

Given("the visitor has opened a topic detail on a phone and on desktop", async ({ page }) => {
    // The project sets the width (390 or 1440 px) and the colour scheme; each run is one of the four.
    await open(page, NB1);
    await openTopic(page, "Schools");
    await pickFact(page);
});
When(
    "the visitor works through the link, the choices, Cancel and the answer by keyboard",
    async ({ page, reportApi }) => {
        reportApi.answer(204);
        const link = factLink(page);
        await link.focus();
        await page.keyboard.press("Enter");
        await expect(block(page).getByRole("group")).toBeVisible();
        // Focus moved to the first choice; Tab reaches the others in order, and Cancel.
        await expect(block(page).getByRole("button", { name: "Wrong", exact: true })).toBeFocused();
        for (const name of ["Out of date", "Missing something", "Cancel"]) {
            await page.keyboard.press("Tab");
            await expect(block(page).getByRole("button", { name, exact: true })).toBeFocused();
        }
        await page.keyboard.press("Enter"); // Cancel
        await expect(factLink(page)).toBeFocused();
        await page.keyboard.press("Enter");
        await page.keyboard.press("Tab");
        await expect(
            block(page).getByRole("button", { name: "Out of date", exact: true }),
        ).toBeFocused();
        // Axe and the sizes of the choices, while they are open.
        await checkDetail(page, "the choices");
        await page.keyboard.press("Enter");
        await expect(status(page)).toHaveText(THANKS);
    },
);

Then(
    /^every control can be reached and used, each at least 44 px tall, the focus is visible and returns to the link, and nothing scrolls sideways at 390 px$/,
    async ({ page }) => {
        // The answer shown: the sent state has no control of its own; reopen another fact's choices to measure them.
        await factLink(page, 0).click();
        const buttons = detail(page).locator('[data-report-problem] [role="group"] button');
        expect(await buttons.count()).toBe(4);
        for (let index = 0; index < 4; index += 1) {
            const box = await buttons.nth(index).boundingBox();
            expect(box?.height ?? 0, `choice ${index} height`).toBeGreaterThanOrEqual(44);
            expect(box?.width ?? 0, `choice ${index} width`).toBeGreaterThanOrEqual(44);
        }
        await buttons.nth(0).focus();
        await page.keyboard.press("Tab");
        const visible = await buttons
            .nth(1)
            .evaluate(
                (element) =>
                    element.matches(":focus-visible") &&
                    getComputedStyle(element).outlineStyle !== "none",
            );
        expect(visible).toBe(true);
        await page.keyboard.press("Escape");
        await expect(factLink(page, 0)).toBeFocused();
        const box = await factLink(page, 0).boundingBox();
        expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
        const wide = await page.evaluate(
            () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        );
        expect(wide).toBe(false);
    },
);
