import { expect, type Page, type Request } from "@playwright/test";
import { Given, Then, When } from "../support/fixtures";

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
