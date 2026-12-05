import { expect, type Page, type Request } from "@playwright/test";
import { Given, Then, When } from "../support/fixtures";
import { sampleUnknownPostcode } from "../support/area-answers";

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
const SEED_ONCE = ({ key, postcodes }: { key: string; postcodes: string[] }) => {
    if (window.sessionStorage.getItem("recent-seeded") !== null) return;
    window.sessionStorage.setItem("recent-seeded", "1");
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
};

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
    await page.addInitScript(SEED_ONCE, { key: KEY, postcodes: [postcode] });
});

Given("the setting is on", async ({ page }) => {
    watch(page);
    await page.addInitScript(SEED_ONCE, { key: KEY, postcodes: [] });
});

When(/^the visitor chooses "([^"]+)"$/, async ({ page }, postcode: string) => {
    // From a result page, so the listed link changes the address fragment while the page stays loaded.
    await page.goto("/area#sample");
    await expect(page.getByRole("heading", { level: 2, name: "NB1 4XY" })).toBeVisible();
    await page.getByRole("link", { name: `Open the result for ${postcode}` }).click();
});

Then(
    /^the result for "([^"]+)" opens as a typed search would \(SHARE-06\), with the postcode after the "#" only$/,
    async ({ page }, postcode: string) => {
        await expect(page.getByRole("heading", { level: 2, name: postcode })).toBeVisible();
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
        await expect(page.getByRole("heading", { level: 2, name: postcode })).toBeVisible();
        // A shared link is a fresh page load with the fragment, not a change on the same page.
        await page.goto("about:blank");
        await page.goto("/area#postcode=NB7%201RR");
        await expect(page.getByRole("heading", { level: 2, name: "NB7 1RR" })).toBeVisible();
    },
);

Then(
    /^each postcode is added once, newest first, and a postcode that is not found or outside England is not added \(agent's call, open to the founder: a postcode with no result is not worth opening again\)$/,
    async ({ page, areaApi }) => {
        await expect.poll(() => storedPostcodes(page)).toEqual(["NB7 1RR", "NB1 4XY"]);
        // A postcode the sample data lists as unknown is not found: the list does not change.
        await page.goto("about:blank");
        await page.goto(`/area#postcode=${encodeURIComponent(sampleUnknownPostcode())}`);
        await expect(page.getByText("We couldn't find that postcode").first()).toBeVisible();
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
    await expect(page.getByRole("heading", { level: 2, name: "NB7 1RR" })).toBeVisible();
    expect(await storedPostcodes(page)).toBeNull();
});
