import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, type Request } from "@playwright/test";
import type { AreaApi } from "../support/area-api";
import { Given, Then, When } from "../support/fixtures";
import { openSection } from "../support/privacy-rows";
import { reportDarkTwin } from "../support/report-checks";
import {
    foundAnswerFor,
    NON_SAMPLE_POSTCODE,
    sampleUnknownPostcode,
} from "../support/area-answers";

// Recent postcodes on the landing (LAND-22 to LAND-24; the behaviour is RECENT-01 to RECENT-14). Each Given sets the browser up with an
// init script, which runs before the page's own scripts on every load of the page.

const KEY = "vestagraph.recent-postcodes";
// Five postcodes that pass the complete-postcode rule, newest first, as a visitor who turned the setting on and checked them would hold.
const SEEDED = ["NB7 1RR", "NB1 4XY", "NB2 1AA", "NB3 2BB", "NB4 3CC"];

const requests = new WeakMap<Page, Request[]>();
const errors = new WeakMap<Page, string[]>();

function watch(page: Page) {
    const sent: Request[] = [];
    const problems: string[] = [];
    page.on("request", (request) => sent.push(request));
    page.on("pageerror", (error) => problems.push(error.message));
    requests.set(page, sent);
    errors.set(page, problems);
}

Given("the user is not signed in and has never turned Recent postcodes on", async ({ page }) => {
    watch(page);
    // Record every key the page writes, so "nothing is written" is checked on the page's own writes, not only on what is left.
    await page.addInitScript(() => {
        const written: string[] = [];
        (window as unknown as { __written: string[] }).__written = written;
        const original = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key: string, value: string) {
            written.push(key);
            original.call(this, key, value);
        };
    });
});

Given(
    'the user has turned on "Remember postcodes on this device" and has checked postcodes',
    async ({ page }) => {
        watch(page);
        await page.addInitScript(
            ({ key, postcodes }) => {
                // Only when absent, so a later choice such as "Clear" is not undone by a reload.
                if (window.localStorage.getItem(key) !== null) return;
                const now = new Date();
                const pad = (n: number) => String(n).padStart(2, "0");
                const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
                window.localStorage.setItem(
                    key,
                    JSON.stringify({
                        version: 1,
                        entries: postcodes.map((postcode) => ({ postcode, addedOn: today })),
                    }),
                );
            },
            { key: KEY, postcodes: SEEDED },
        );
    },
);

Given("a private window or a browser that blocks storage", async ({ page }) => {
    watch(page);
    await page.addInitScript(() => {
        Object.defineProperty(window, "localStorage", {
            get() {
                throw new DOMException("The operation is insecure.", "SecurityError");
            },
        });
    });
});

When("the user reads under the search box", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
});

// LAND-22
Then(
    /^"([^"]+)" is shown with the action "([^"]+)" and "([^"]+)" \(RECENT-02\), under the "([^"]+)" line$/,
    async ({ page }, title: string, action: string, note: string, line: string) => {
        const panel = page.getByRole("region", { name: title });
        await expect(panel).toBeVisible();
        await expect(panel.getByRole("button", { name: action, exact: true })).toBeVisible();
        await expect(panel.getByText(note, { exact: true })).toBeVisible();
        const above = page.getByText(new RegExp(`^${line}`));
        const aboveBox = await above.boundingBox();
        const panelBox = await panel.boundingBox();
        if (!aboveBox || !panelBox) throw new Error("The line or the panel has no box.");
        expect(panelBox.y).toBeGreaterThanOrEqual(aboveBox.y + aboveBox.height - 1);
    },
);

Then(
    /^nothing is written to the browser, and the search box stays the first control \(LAND-01, LAND-11\)$/,
    async ({ page }) => {
        const written = await page.evaluate(
            () => (window as unknown as { __written: string[] }).__written,
        );
        expect(written).not.toContain(KEY);
        expect(await page.evaluate((key) => window.localStorage.getItem(key), KEY)).toBeNull();
        const firstControl = await page
            .locator("main")
            .locator("a[href], button, input, select, textarea, [tabindex]:not([tabindex='-1'])")
            .first()
            .getAttribute("id");
        expect(firstControl).toBe(
            await page.getByLabel("Postcode, town or city", { exact: true }).getAttribute("id"),
        );
    },
);

// LAND-23
Then(
    /^up to 5 postcodes are listed under the search box, newest first, each a link that opens its result with the postcode after "#postcode=" \(LAND-03; RECENT-05, RECENT-06\)$/,
    async ({ page }) => {
        const panel = page.getByRole("region", { name: "Remember postcodes on this device" });
        const links = panel.getByRole("list").getByRole("link");
        await expect(links).toHaveCount(SEEDED.length);
        for (const [i, postcode] of SEEDED.entries()) {
            await expect(links.nth(i)).toHaveText(postcode);
            await expect(links.nth(i)).toHaveAttribute(
                "href",
                `/area#postcode=${encodeURIComponent(postcode)}`,
            );
        }
    },
);

Then(
    /^"([^"]+)" and "([^"]+)" are available, the list is never sent to us \(RECENT-11\), and no analytics event, error report or page title holds a postcode from the link \(SHARE-05\)$/,
    async ({ page }, first: string, second: string) => {
        const panel = page.getByRole("region", { name: "Remember postcodes on this device" });
        await expect(panel.getByRole("button", { name: first, exact: true })).toBeVisible();
        await expect(panel.getByRole("button", { name: second, exact: true })).toBeVisible();
        const title = await page.title();
        const sent = requests.get(page) ?? [];
        for (const postcode of SEEDED) {
            const forms = [postcode, encodeURIComponent(postcode), postcode.replace(" ", "")];
            expect(title).not.toContain(postcode);
            for (const request of sent) {
                const haystack = [
                    request.url(),
                    request.postData() ?? "",
                    JSON.stringify(await request.allHeaders()),
                ].join("\n");
                for (const form of forms) expect(haystack).not.toContain(form);
            }
        }
        expect(errors.get(page) ?? []).toEqual([]);
    },
);

// LAND-24
Then(
    /^the setting says it can't be turned on here \(RECENT-10\) and no list is shown$/,
    async ({ page }) => {
        const panel = page.getByRole("region", { name: "Remember postcodes on this device" });
        await expect(
            panel.getByText(
                "This can’t be turned on here: your browser isn’t allowing Vestagraph to keep anything on this device.",
            ),
        ).toBeVisible();
        await expect(panel.getByRole("list")).toHaveCount(0);
        await expect(panel.getByRole("button", { name: "Turn on" })).toHaveCount(0);
    },
);

Then("the postcode search works exactly as before", async ({ page }) => {
    await page.getByLabel("Postcode, town or city", { exact: true }).fill("nb1 4xy");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await page.waitForURL(/\/area#postcode=NB1%204XY$/, { waitUntil: "commit" });
    expect(errors.get(page) ?? []).toEqual([]);
});

// RECENT-06 and RECENT-07: the list on the result page. The Givens seed the list once per tab (sessionStorage remembers it), so a later
// "Turn off" or a reload does not bring the seeded list back.
type Seed = { postcode: string; addedOn: string | null };
const SEED_ONCE = ({ key, entries }: { key: string; entries: Seed[] }) => {
    if (window.sessionStorage.getItem("recent-seeded") !== null) return;
    window.sessionStorage.setItem("recent-seeded", "1");
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    window.localStorage.setItem(
        key,
        JSON.stringify({
            version: 1,
            entries: entries.map((entry) => ({
                postcode: entry.postcode,
                addedOn: entry.addedOn ?? today,
            })),
        }),
    );
};
const today = (postcodes: string[]): Seed[] =>
    postcodes.map((postcode) => ({ postcode, addedOn: null }));

const storedPostcodes = (page: Page) =>
    page.evaluate((key) => {
        const raw = window.localStorage.getItem(key);
        if (raw === null) return null;
        return (JSON.parse(raw) as { entries: { postcode: string }[] }).entries.map(
            (entry) => entry.postcode,
        );
    }, KEY);

Given(/^the setting is on and "([^"]+)" is on the list$/, async ({ page }, postcode: string) => {
    watch(page);
    await page.addInitScript(SEED_ONCE, { key: KEY, entries: today([postcode]) });
});

Given("the setting is on", async ({ page }) => {
    watch(page);
    await page.addInitScript(SEED_ONCE, { key: KEY, entries: [] });
});

// Where a scenario starts: the landing, unless its Given says otherwise.
const startAt = new WeakMap<Page, string>();
const panelOf = (page: Page) =>
    page.getByRole("region", { name: "Remember postcodes on this device" });
const POSTCODE_TEXT = /^NB\d [0-9][A-Z]{2}$/;

When(/^the visitor chooses "([^"]+)"$/, async ({ page, reportApi }, text: string) => {
    // REPORT-13: the three reasons of Report a problem are open on a fact in a topic's detail; the report is answered 204.
    const reasons = page.locator('[data-topic-detail] [data-report-problem] [role="group"]');
    if ((await reasons.count()) > 0) {
        reportApi.answer(204);
        await reasons.first().getByRole("button", { name: text, exact: true }).click();
        return;
    }
    if (text === "Share") {
        // SHARE-03: the result header's Share control (area-result.steps.ts).
        await page.getByRole("button", { name: /^(Share|Link copied)$/ }).click();
        return;
    }
    if (POSTCODE_TEXT.test(text)) {
        // A listed postcode, chosen from a result page, so the link changes the address fragment while the page stays loaded.
        await page.goto("/area#sample");
        await expect(page.getByRole("heading", { level: 1, name: "NB1 4XY" })).toBeVisible();
        await page.getByRole("link", { name: `Open the result for ${text}` }).click();
        return;
    }
    if (page.url() === "about:blank") await page.goto(startAt.get(page) ?? "/");
    await panelOf(page).getByRole("button", { name: text, exact: true }).click();
});

Then(
    /^the result for "([^"]+)" opens as a typed search would \(SHARE-06\), with the postcode after the "#" only$/,
    async ({ page }, postcode: string) => {
        await expect(page.getByRole("heading", { level: 1, name: postcode })).toBeVisible();
        await expect(page).toHaveURL(new RegExp(`/area#postcode=${encodeURIComponent(postcode)}$`));
        expect(new URL(page.url()).search).toBe("");
    },
);

Then("the list is read from the browser, not asked of a server", async ({ page, areaApi }) => {
    const sent = requests.get(page) ?? [];
    expect(sent.filter((request) => new URL(request.url()).pathname.startsWith("/api"))).toEqual(
        [],
    );
    expect(areaApi.calls).toEqual([]);
});

When(
    /^the visitor checks "([^"]+)" and opens a shared link holding another postcode$/,
    async ({ page }, postcode: string) => {
        await page.goto(`/area#postcode=${encodeURIComponent(postcode)}`);
        await expect(page.getByRole("heading", { level: 1, name: postcode })).toBeVisible();
        // A shared link is a fresh page load with the fragment, not a change on the same page.
        await page.goto("about:blank");
        await page.goto("/area#postcode=NB7%201RR");
        await expect(page.getByRole("heading", { level: 1, name: "NB7 1RR" })).toBeVisible();
    },
);

Then(
    /^each postcode is added once, newest first, and a postcode that is not found or outside England is not added \(agent's call, open to the founder: a postcode with no result is not worth opening again\)$/,
    async ({ page, areaApi }) => {
        await expect.poll(() => storedPostcodes(page)).toEqual(["NB7 1RR", "NB1 4XY"]);
        // A postcode the sample data lists as unknown is not found: the list does not change.
        await page.goto("about:blank");
        await page.goto(`/area#postcode=${encodeURIComponent(sampleUnknownPostcode())}`);
        await expect(page.getByText("We don't know this postcode yet").first()).toBeVisible();
        expect(await storedPostcodes(page)).toEqual(["NB7 1RR", "NB1 4XY"]);
        expect(areaApi.calls).toEqual([]);
    },
);

Then(/^with the setting off none of these is kept \(RECENT-01\)$/, async ({ page }) => {
    // Turn it off (the list and the key are deleted), then open a result again: nothing comes back.
    await page.getByRole("button", { name: "Turn off", exact: true }).click();
    expect(await storedPostcodes(page)).toBeNull();
    await page.goto("about:blank");
    await page.goto("/area#postcode=NB7%201RR");
    await expect(page.getByRole("heading", { level: 1, name: "NB7 1RR" })).toBeVisible();
    expect(await storedPostcodes(page)).toBeNull();
});

// ---- RECENT-01 to RECENT-05, RECENT-08 to RECENT-14 ----

const CONSENT_TEXT =
    "This keeps a short list of the postcodes you check, so you can open them again. It is a short browsing history. It stays in this browser and is never sent to us. Anyone using this device can see it. It is kept until you clear it, at most 12 months. Turning this off clears it.";
const OFF_LINE = "Nothing is kept while this is off.";
const vestagraphKeys = (page: Page) =>
    page.evaluate(() =>
        Object.keys(window.localStorage).filter((key) => key.startsWith("vestagraph")),
    );

// RECENT-01
Given("a visitor who has never turned Recent postcodes on", async ({ page }) => {
    watch(page);
    await page.addInitScript(() => {
        const written: string[] = [];
        (window as unknown as { __written: string[] }).__written = written;
        const original = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key: string, value: string) {
            written.push(key);
            original.call(this, key, value);
        };
    });
});

When(
    /^the visitor checks "([^"]+)" and "([^"]+)"$/,
    async ({ page }, first: string, second: string) => {
        for (const postcode of [first, second]) {
            await page.goto("about:blank");
            await page.goto(`/area#postcode=${encodeURIComponent(postcode)}`);
            await expect(page.getByRole("heading", { level: 1, name: postcode })).toBeVisible();
        }
    },
);

Then("no postcode is written to the browser, and the list is not shown", async ({ page }) => {
    const written = await page.evaluate(
        () => (window as unknown as { __written: string[] }).__written,
    );
    expect(written).not.toContain(KEY);
    expect(await storedPostcodes(page)).toBeNull();
    await expect(panelOf(page).getByRole("list")).toHaveCount(0);
});

Then("no record of the check is sent to us for this purpose", async ({ page, areaApi }) => {
    const sent = requests.get(page) ?? [];
    expect(sent.filter((request) => new URL(request.url()).pathname.startsWith("/api"))).toEqual(
        [],
    );
    expect(areaApi.calls).toEqual([]);
});

// RECENT-02
Given(
    /^the landing or the result for "([^"]+)" is open and the setting is off$/,
    async ({ page }, postcode: string) => {
        expect(postcode).toBe("NB1 4XY");
        watch(page);
        startAt.set(page, "/");
        await page.goto("/");
    },
);

When("the visitor reads under the search box", async ({ page }) => {
    await expect(panelOf(page)).toBeVisible();
});

Then(
    /^it says "([^"]+)" with the action "([^"]+)" and "([^"]+)" \(proposed wording\)$/,
    async ({ page }, title: string, action: string, note: string) => {
        const panel = panelOf(page);
        await expect(panel.getByRole("heading", { name: title })).toBeVisible();
        await expect(panel.getByRole("button", { name: action, exact: true })).toBeVisible();
        await expect(panel.getByText(note, { exact: true })).toBeVisible();
    },
);

Then(
    /^the consent text reads "([^"]+)" \(proposed wording, mirroring City Explorer's consent text, CITY2-46; the 12 months are the founder's decision, 19 Nov 2026, SE-08\)$/,
    async ({ page }, text: string) => {
        expect(text).toBe(CONSENT_TEXT);
        await expect(panelOf(page).getByText(text, { exact: true })).toBeVisible();
    },
);

// RECENT-03
Given("the setting is off", async ({ page }) => {
    watch(page);
    // Starts on a result, so a postcode has already been checked before the setting is turned on.
    startAt.set(page, "/area#sample");
});

Then(
    "the setting is on, with nothing in the list yet, and no postcode already checked is added",
    async ({ page }) => {
        await expect(panelOf(page).getByText(/^On\. Postcodes are kept/)).toBeVisible();
        await expect(panelOf(page).getByRole("list")).toHaveCount(0);
        expect(await storedPostcodes(page)).toEqual([]);
    },
);

Then("the search still works exactly as before", async ({ page }) => {
    // A found result has no form (B2 designs it), so the search is tried on the Check an area page itself.
    await page.goto("/area");
    await page.getByLabel("Postcode", { exact: true }).fill("NB7 1RR");
    await page.getByLabel("Postcode", { exact: true }).press("Enter");
    await expect(page.getByRole("heading", { level: 1, name: "NB7 1RR" })).toBeVisible();
});

// RECENT-04
Given("the setting is on and no postcode has been checked since", async ({ page }) => {
    watch(page);
    await page.addInitScript(SEED_ONCE, { key: KEY, entries: [] });
});

When("the visitor reads the setting", async ({ page }) => {
    await page.goto("/");
    await expect(panelOf(page)).toBeVisible();
});

Then(
    /^it says "([^"]+)" and that nothing is kept yet, and "([^"]+)" \(proposed wording, as CITY2-50\), with "([^"]+)" available$/,
    async ({ page }, on: string, hint: string, turnOff: string) => {
        const panel = panelOf(page);
        await expect(panel.getByText(on, { exact: true })).toBeVisible();
        await expect(panel).toContainText(`Nothing is kept yet. ${hint}`);
        await expect(panel.getByRole("button", { name: turnOff, exact: true })).toBeVisible();
    },
);

Then('no empty list or "0" is shown as a result', async ({ page }) => {
    await expect(panelOf(page).getByRole("list")).toHaveCount(0);
    await expect(panelOf(page).getByText("0", { exact: true })).toHaveCount(0);
});

// RECENT-05
const SIX = ["NB2 2AA", "NB2 3AA", "NB2 4AA", "NB2 5AA", "NB2 6AA", "NB2 7AA"];
async function checkOne(page: Page, areaApi: AreaApi, postcode: string) {
    areaApi.answer(200, foundAnswerFor(postcode));
    await page.goto("about:blank");
    await page.goto(`/area#postcode=${encodeURIComponent(postcode)}`);
    await expect(page.getByRole("heading", { level: 1, name: postcode })).toBeVisible();
    await expect.poll(() => storedPostcodes(page)).toContain(postcode);
}

Given(
    "the setting is on and the visitor has checked 6 different postcodes, the sixth last",
    async ({ page, areaApi }) => {
        watch(page);
        await page.addInitScript(SEED_ONCE, { key: KEY, entries: [] });
        for (const postcode of SIX) await checkOne(page, areaApi, postcode);
    },
);

When("the visitor reads the list", async ({ page }) => {
    await expect(panelOf(page).getByRole("list")).toBeVisible();
});

Then(
    "it shows the 5 most recent, newest first, and the oldest is dropped, each postcode a link that opens its result",
    async ({ page }) => {
        const links = panelOf(page).getByRole("list").getByRole("link");
        const expected = [...SIX].reverse().slice(0, 5);
        await expect(links).toHaveCount(5);
        for (const [i, postcode] of expected.entries()) {
            await expect(links.nth(i)).toHaveText(postcode);
            await expect(links.nth(i)).toHaveAttribute(
                "href",
                `/area#postcode=${encodeURIComponent(postcode)}`,
            );
        }
        await expect(panelOf(page).getByText(SIX[0] as string)).toHaveCount(0);
    },
);

Then(
    "a postcode checked again moves to the top and is not listed twice",
    async ({ page, areaApi }) => {
        await checkOne(page, areaApi, "NB2 4AA");
        const links = panelOf(page).getByRole("list").getByRole("link");
        await expect(links.first()).toHaveText("NB2 4AA");
        await expect(panelOf(page).getByText("NB2 4AA", { exact: true })).toHaveCount(1);
        await expect(links).toHaveCount(5);
    },
);

// RECENT-08, RECENT-09
Given("the setting is on and a list is kept", async ({ page }) => {
    watch(page);
    await page.addInitScript(SEED_ONCE, { key: KEY, entries: today(SEEDED) });
});

Then(
    /^the list is deleted from the browser and the page says "([^"]+)" and "([^"]+)" \(proposed wording\)$/,
    async ({ page }, cleared: string, still: string) => {
        expect(await storedPostcodes(page)).toEqual([]);
        await expect(panelOf(page).getByText(cleared, { exact: true })).toBeVisible();
        await expect(panelOf(page).getByText(still, { exact: true })).toBeVisible();
        await expect(panelOf(page).getByRole("list")).toHaveCount(0);
    },
);

Then('"Turn off" is still available', async ({ page }) => {
    await expect(
        panelOf(page).getByRole("button", { name: "Turn off", exact: true }),
    ).toBeVisible();
});

Then(
    /^the list and the setting are both deleted from the browser, and the page is back to "([^"]+)"$/,
    async ({ page }, line: string) => {
        expect(await storedPostcodes(page)).toBeNull();
        await expect(panelOf(page).getByText(line, { exact: true })).toBeVisible();
    },
);

Then(
    "nothing is left to be read later, including the fact that the setting was ever on",
    async ({ page }) => {
        expect(await vestagraphKeys(page)).toEqual([]);
        await page.reload();
        await expect(panelOf(page).getByText(OFF_LINE, { exact: true })).toBeVisible();
        expect(await vestagraphKeys(page)).toEqual([]);
    },
);

// RECENT-10 (the Given is LAND-24's)
When(/^the visitor chooses "Turn on", or reads the setting$/, async ({ page }) => {
    await page.goto("/");
    await expect(panelOf(page)).toBeVisible();
});

Then(
    /^it says "([^"]+)" \(proposed wording\) and no list is shown$/,
    async ({ page }, line: string) => {
        await expect(panelOf(page).getByText(line, { exact: true })).toBeVisible();
        await expect(panelOf(page).getByRole("list")).toHaveCount(0);
    },
);

Then(
    "the postcode search, Share and compare all still work, and no error report is raised",
    async ({ page }) => {
        // Share and compare are not built yet (B2 and the compare ticket); the search and the absence of page errors are checked here.
        expect(errors.get(page) ?? []).toEqual([]);
        await page.getByLabel("Postcode, town or city", { exact: true }).fill("nb7 1rr");
        await page.getByRole("button", { name: "Search", exact: true }).click();
        await page.waitForURL(/\/area#postcode=NB7%201RR$/, { waitUntil: "commit" });
    },
);

// RECENT-11
When("the visitor checks another postcode", async ({ page, areaApi }) => {
    areaApi.answer(200, foundAnswerFor(NON_SAMPLE_POSTCODE));
    await page.goto(`/area#postcode=${encodeURIComponent(NON_SAMPLE_POSTCODE)}`);
    await expect(page.getByRole("heading", { level: 1, name: NON_SAMPLE_POSTCODE })).toBeVisible();
    await expect(panelOf(page).getByRole("list")).toBeVisible();
});

Then(
    /^the list is not in any request, header, cookie, log, error report or analytics event, and the postcode being checked travels in the request body only \(0014, 0053\)$/,
    async ({ page, areaApi }) => {
        const forms = (postcode: string) => [
            postcode,
            encodeURIComponent(postcode),
            postcode.replace(" ", ""),
            postcode.replace(" ", "+"),
        ];
        const sent = requests.get(page) ?? [];
        for (const request of sent) {
            const url = new URL(request.url());
            const headers = JSON.stringify(await request.allHeaders());
            const outside = [url.href, headers].join("\n");
            for (const postcode of [...SEEDED, NON_SAMPLE_POSTCODE]) {
                for (const form of forms(postcode)) expect(outside).not.toContain(form);
            }
            // Only Next's own page-data marker may be in a query; no postcode is (the forms above are not in the URL).
            expect(url.search).toMatch(/^(\?_rsc=[\w-]+)?$/);
            // The list is in no request body; the checked postcode is in the area check's body.
            const body = request.postData() ?? "";
            for (const postcode of SEEDED) expect(body).not.toContain(postcode);
        }
        expect(areaApi.calls).toHaveLength(1);
        expect(JSON.stringify(areaApi.calls[0]?.body)).toContain(NON_SAMPLE_POSTCODE);
        expect(await page.title()).not.toMatch(/NB\d/);
        expect(await page.evaluate(() => document.cookie)).toBe("");
        expect(errors.get(page) ?? []).toEqual([]);
    },
);

Then(
    /^the privacy page names Recent postcodes and says where the list is kept \(SE-07; written in the public pages batch\)$/,
    async ({ page }) => {
        await page.goto("/privacy");
        // The notice's own section (D2, SE-13), which names the setting more than once.
        const section = page.locator("section").filter({
            has: page.getByRole("heading", { name: "Remembering things on your device" }),
        });
        await expect(section).toHaveCount(1);
        // The section is a closed row of the Layered Privacy Notice (#605): the reader opens it first.
        await openSection(page, "Remembering things on your device");
        await expect(
            section.getByText(/There is one choice: “Remember postcodes on this device”/),
        ).toBeVisible();
        await expect(
            section.getByText(/in this browser’s storage\. They are never sent to us\./),
        ).toBeVisible();
    },
);

// RECENT-12: "Remember councils on this device" is not built yet (City Explorer's setting), so the step asserts what can be shown now:
// Recent postcodes is off by default, owns exactly one storage key, and leaves no other Vestagraph key behind when turned on and off.
Given(
    /^the visitor has turned on "Remember councils on this device" \(CITY2-46 onward\)$/,
    async ({ page }) => {
        watch(page);
        startAt.set(page, "/");
    },
);

When("the visitor reads the Recent postcodes setting", async ({ page }) => {
    await page.goto("/");
    await expect(panelOf(page)).toBeVisible();
});

Then(
    "Recent postcodes is still off, and turning one on or off does not turn the other on, off or clear its list",
    async ({ page }) => {
        const panel = panelOf(page);
        await expect(panel.getByText(OFF_LINE, { exact: true })).toBeVisible();
        expect(await vestagraphKeys(page)).toEqual([]);
        await panel.getByRole("button", { name: "Turn on", exact: true }).click();
        expect(await vestagraphKeys(page)).toEqual([KEY]);
        await panel.getByRole("button", { name: "Turn off", exact: true }).click();
        expect(await vestagraphKeys(page)).toEqual([]);
    },
);

Then(
    "each setting has its own consent text, because each purpose is its own PECR consent",
    async ({ page }) => {
        await expect(panelOf(page).getByText(CONSENT_TEXT, { exact: true })).toBeVisible();
    },
);

// RECENT-13: the scenario runs in every project (390 and 1440 px, light and dark), so the phone, the desktop and the dark twin are
// the projects; the keyboard walk and the measures run in each.
const measured = new WeakMap<Page, { name: string; height: number; focusVisible: boolean }[]>();

Given(
    "the visitor has opened the landing and the result on a phone and on desktop",
    async ({ page }) => {
        watch(page);
        measured.set(page, []);
        await page.addInitScript(SEED_ONCE, { key: KEY, entries: today(SEEDED) });
    },
);

async function tabTo(page: Page, name: string) {
    const target = panelOf(page).getByRole(name === "link" ? "link" : "button", {
        name: name === "link" ? /^Open the result for/ : name,
    });
    for (let i = 0; i < 80; i++) {
        await page.keyboard.press("Tab");
        if (await target.first().evaluate((el) => el === document.activeElement)) break;
    }
    await expect(target.first()).toBeFocused();
    const focused = page.locator(":focus");
    const box = await focused.boundingBox();
    const focusVisible = await focused.evaluate((el) => {
        const style = getComputedStyle(el);
        return (
            (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0) ||
            style.boxShadow !== "none"
        );
    });
    measured.get(page)?.push({ name, height: box?.height ?? 0, focusVisible });
}

When("the visitor works through the setting and the list by keyboard", async ({ page }) => {
    await page.goto("/");
    await expect(panelOf(page).getByRole("list")).toBeVisible();
    await page.getByLabel("Postcode, town or city", { exact: true }).focus();
    await tabTo(page, "link");
    await tabTo(page, "Clear");
    await page.keyboard.press("Enter");
    // Focus moves to the panel's heading, so the next Tab reaches the next control. The heading is text that only script
    // focuses, so it shows no ring and no halo (FE-130, #661); the controls keep theirs (measured below).
    await expect(panelOf(page).getByRole("heading")).toBeFocused();
    const ring = await page.locator(":focus").evaluate((el) => {
        const style = getComputedStyle(el);
        return (
            (style.outlineStyle !== "none" &&
                parseFloat(style.outlineWidth) > 0 &&
                style.outlineColor !== "rgba(0, 0, 0, 0)") ||
            style.boxShadow !== "none"
        );
    });
    expect(ring, "the heading shows no focus ring").toBe(false);
    await tabTo(page, "Turn off");
    await page.keyboard.press("Enter");
    await expect(panelOf(page).getByRole("heading")).toBeFocused();
    await tabTo(page, "Turn on");
    await page.keyboard.press("Enter");
    await expect(panelOf(page).getByText(/^On\. Postcodes are kept/)).toBeVisible();
});

Then(
    /^every control \(Turn on, a listed postcode, Clear, Turn off\) can be reached and used, each at least 44 px tall, with the focus visible, and nothing scrolls sideways at 390 px$/,
    async ({ page }) => {
        const all = measured.get(page) ?? [];
        expect(all.map((entry) => entry.name)).toEqual(["link", "Clear", "Turn off", "Turn on"]);
        for (const entry of all) {
            expect(entry.height, `${entry.name} height`).toBeGreaterThanOrEqual(44);
            expect(entry.focusVisible, `${entry.name} focus ring`).toBe(true);
        }
        const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
    },
);

Then("the dark twin shows the same states in WCAG 2.2 AA contrast", async ({ page }) => {
    // The same words end REPORT-30; there a topic detail is open and Report a problem's states are checked instead.
    if ((await page.locator("[data-topic-detail]").count()) > 0) return reportDarkTwin(page);
    // The theme is the project's (light or dark); axe checks the panel's contrast in each, in the off state and with a list.
    const check = async () => {
        const result = await new AxeBuilder({ page })
            .include('[role="region"][aria-labelledby="recent-postcodes-title"]')
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
            .analyze();
        expect(result.violations).toEqual([]);
    };
    await check();
    await page.evaluate((key) => window.localStorage.removeItem(key), KEY);
    await page.reload();
    await check();
});

// RECENT-14
Given("the setting is on and a postcode was added more than 12 months ago", async ({ page }) => {
    watch(page);
    await page.clock.setFixedTime(new Date("2026-12-05T12:00:00Z"));
    // 5 Dec 2026 is the fixed day: 4 Dec 2025 is past the 12 months and 5 Dec 2025 is the last day kept.
    await page.addInitScript(SEED_ONCE, {
        key: KEY,
        entries: [
            { postcode: "NB7 1RR", addedOn: "2025-12-04" },
            { postcode: "NB1 4XY", addedOn: "2025-12-05" },
        ],
    });
});

When("the visitor opens any page that reads the list", async ({ page }) => {
    await page.goto("/");
    await expect(panelOf(page)).toBeVisible();
});

Then(
    "an entry older than 12 months is never shown or read, and is dropped from the list and from the browser on every read, and no list or postcode has been sent to us, in a request, a log or analytics",
    async ({ page }) => {
        const links = panelOf(page).getByRole("list").getByRole("link");
        await expect(links).toHaveCount(1);
        await expect(links.first()).toHaveText("NB1 4XY");
        expect(await storedPostcodes(page)).toEqual(["NB1 4XY"]);
        for (const request of requests.get(page) ?? []) {
            const text = [
                request.url(),
                request.postData() ?? "",
                JSON.stringify(await request.allHeaders()),
            ].join("\n");
            expect(text).not.toMatch(/NB7|NB1(%20|\+| )?4XY/);
        }
    },
);

Then(
    /^the consent text says the list is on this device, anyone using it can see it, and it is kept until cleared, at most 12 months \(RECENT-02\)$/,
    async ({ page }) => {
        // The consent text is shown while the setting is off (RECENT-02); this scenario's list is on, so turn it off to read it.
        await panelOf(page).getByRole("button", { name: "Turn off", exact: true }).click();
        const text = panelOf(page).getByText(CONSENT_TEXT, { exact: true });
        await expect(text).toBeVisible();
        await expect(text).toContainText("It stays in this browser");
        await expect(text).toContainText("Anyone using this device can see it");
        await expect(text).toContainText("at most 12 months");
    },
);
