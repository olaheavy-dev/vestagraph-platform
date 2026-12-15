import { expect, type Page, type Request } from "@playwright/test";
import resultJson from "../../src/lib/generated/energy-certificate-result.json";
import type {
    Certificate,
    GeneratedEnergyCertificateResult,
} from "../../src/lib/fixtures/types/generated-energy-certificate-result";
import AxeBuilder from "@axe-core/playwright";
import { Given, Then, When } from "../support/fixtures";

// Check an energy certificate (docs/specs/pilot/energy-certificate.feature, #595). The register is not connected, so a lookup answers
// from the sample certificates (ENERGY-13). Not found, unavailable and over-limit come from the server's test register, which
// playwright.config.ts turns on with VESTAGRAPH_ENERGY_TEST_REGISTER=on (src/lib/energy/lookup.ts); its numbers are below. Expected
// dates and amounts are written out by hand from the file's inputs (rule 2's exception for tests), not taken from the page's code.

const PAGE = "/energy-certificate";
const GOV_UK = "https://www.gov.uk/find-energy-certificate";
const FIND = "Find an energy certificate (gov.uk) ↗";
const FORMAT_ERROR = "A certificate number has 20 digits. Check the number and try again.";
const STRIP_LINE =
    "We send the number to the government’s energy certificate register to look it up; it doesn’t go anywhere else.";
const VERDICT = /\b(good|bad|safe|verified|approved|recommended)\b/i;
// A UK postcode shape (also catches the synthetic NB postcodes) and the address words of the register's raw fields.
const POSTCODE = /\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/;
const TEST_REGISTER = {
    notFound: "0000-0000-0000-0000-0404",
    unavailable: "0000-0000-0000-0000-0503",
    overLimit: "0000-0000-0000-0000-0429",
};

const RESULT = resultJson as unknown as GeneratedEnergyCertificateResult;
type Shown = Extract<Certificate, { outcome: "shown" }>;
const certificate = (number: string) =>
    RESULT.certificates.find((c) => c.number === number) as Shown;
const SAMPLES = RESULT.certificates.map((c) => c.number);
const digitsOf = (number: string) => number.replace(/-/g, "");

/** What one scenario remembers between its steps. */
type State = {
    requests: Request[];
    number?: string;
    texts: Map<string, string>;
    lookupHeaders?: Record<string, string>;
    titles: string[];
    page?: Page;
};
const states = new WeakMap<Page, State>();
function state(page: Page): State {
    let s = states.get(page);
    if (s === undefined) {
        s = { requests: [], texts: new Map(), titles: [] };
        const record = s;
        page.on("request", (request) => record.requests.push(request));
        states.set(page, s);
    }
    return s;
}
const lookups = (page: Page) =>
    state(page).requests.filter((r) => r.method() === "POST" && new URL(r.url()).pathname === PAGE);

const field = (page: Page) => page.getByLabel("Certificate number");
const result = (page: Page) => page.locator("[data-epc-result]").first();
const tidy = (text: string) => text.replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();

async function open(page: Page) {
    state(page);
    await page.goto(PAGE);
    await expect(
        page.getByRole("heading", { level: 1, name: "Check an energy certificate" }),
    ).toBeVisible();
    // The form is ready once React has hydrated it: the button then runs the format check in the browser.
    await page.waitForLoadState("networkidle");
}

async function pressSearch(page: Page) {
    await page.getByRole("button", { name: "Search" }).click();
}

/** Types a number, presses Search and waits for an answer (any state except empty and checking). */
async function search(page: Page, typed: string) {
    await field(page).fill(typed);
    const answer = page.waitForResponse(
        (r) => r.request().method() === "POST" && new URL(r.url()).pathname === PAGE,
    );
    await pressSearch(page);
    const response = await answer;
    state(page).lookupHeaders = await response.allHeaders();
    // The button went to "Checking" on the press, so "Search" again means this answer is on the page (not the one before it).
    await expect(page.getByRole("button", { name: "Search", exact: true })).toBeVisible();
    await expect(page.locator(".epc-body")).not.toHaveAttribute("aria-busy", "true");
    await expect(result(page)).not.toHaveAttribute("data-epc-result", /^(empty|checking)$/);
}

async function mainText(page: Page) {
    return (await page.getByRole("main").innerText()).replace(/\s+/g, " ");
}

// ---- Opening the page ----

Given(/^the visitor opens "(\/[^"]*)"$/, async ({ page }, path: string) => {
    expect(path).toBe(PAGE);
    await open(page);
});

Given(
    /^the visitor has searched for the sample number "([^"]+)"$/,
    async ({ page }, number: string) => {
        await open(page);
        state(page).number = number;
        await search(page, number);
    },
);

Given(
    /^the visitor has searched for a sample number(?: while the register is not connected|, signed in or not| and has the result open)?$/,
    async ({ page }) => {
        await open(page);
        const number = "0000-0000-0000-0000-0001";
        state(page).number = number;
        state(page).titles.push(await page.title());
        await search(page, number);
        state(page).titles.push(await page.title());
    },
);

When(/^the result is shown$/, async ({ page }) => {
    await expect(result(page)).toBeVisible();
});

When(
    /^the visitor reads (?:under the field|the line under the title|the whole result|an improvement|the notice|the result|the strip at the end of the result)$/,
    async ({ page }) => {
        await expect(result(page)).toBeVisible();
    },
);

When(
    /^the visitor reads "(Running costs|The home, part by part|Suggested improvements \(the certificate's, in its order\))"$/,
    async ({ page }, name: string) => {
        await page
            .getByRole("heading", {
                name: new RegExp(
                    `^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, "[’']")}`,
                ),
            })
            .scrollIntoViewIfNeeded();
    },
);

// ---- ENERGY-02, ENERGY-03: the empty page ----

Then(
    /^the title reads "([^"]+)", a field is labelled "([^"]+)" and a button reads "([^"]+)"$/,
    async ({ page }, title: string, label: string, button: string) => {
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
        await expect(page.getByLabel(label)).toBeVisible();
        await expect(page.getByRole("button", { name: button, exact: true })).toBeVisible();
    },
);

Then(
    "no rating, cost, address or postcode is shown, and the number is not asked for in the address bar",
    async ({ page }) => {
        await expect(page.getByRole("heading", { name: "Energy rating" })).toHaveCount(0);
        const text = await mainText(page);
        expect(text).not.toMatch(/£\d/);
        expect(text).not.toMatch(POSTCODE);
        expect(new URL(page.url()).pathname).toBe(PAGE);
        expect(new URL(page.url()).search).toBe("");
        expect(new URL(page.url()).hash).toBe("");
    },
);

Then(
    /^it says "([^"]+)" with the link "([^"]+)" to (https:\/\/\S+)$/,
    async ({ page }, sentence: string, link: string, href: string) => {
        const help = page.locator("#epc-help");
        expect(tidy(await help.innerText())).toContain(tidy(sentence));
        await expect(help.getByRole("link", { name: link })).toHaveAttribute("href", href);
    },
);

Then("it doesn't say the certificate is for any postcode or address", async ({ page }) => {
    const text = await mainText(page);
    expect(text).not.toMatch(/for (this|the|your) (postcode|address)/i);
    expect(text).not.toMatch(POSTCODE);
});

// ---- ENERGY-04 to ENERGY-08: the number's format ----

When(
    /^the visitor types the sample number "([^"]+)" with spaces in place of the dashes and presses "Search"$/,
    async ({ page }, number: string) => {
        state(page).number = number;
        await search(page, number.replace(/-/g, " "));
    },
);

Then("the certificate for that number is looked up and shown", async ({ page }) => {
    expect(lookups(page)).toHaveLength(1);
    await expect(result(page)).toHaveAttribute("data-epc-result", "shown");
    await expect(page.getByRole("heading", { name: "Energy rating" })).toBeVisible();
});

Then("no error about the format is shown", async ({ page }) => {
    await expect(page.getByText(FORMAT_ERROR)).toHaveCount(0);
});

const WRONG: Record<string, string> = {
    "19 digits": "1234567890123456789",
    "21 digits": "123456789012345678901",
    "a number that contains a letter": "0000-0000-0000-0000-000A",
};

When(
    /^the visitor types (19 digits|21 digits|a number that contains a letter) and presses "Search"$/,
    async ({ page }, kind: string) => {
        await field(page).fill(WRONG[kind]!);
        await pressSearch(page);
    },
);

Then(/^an inline error under the field reads "([^"]+)"$/, async ({ page }, text: string) => {
    await expect(page.locator("#epc-error")).toHaveText(text);
});
Then(/^the same inline error reads "([^"]+)"$/, async ({ page }, text: string) => {
    await expect(page.locator("#epc-error")).toHaveText(text);
});

Then("no request is made to the register", async ({ page }) => {
    expect(lookups(page)).toHaveLength(0);
});

Then("the same inline error is shown and no request is made to the register", async ({ page }) => {
    await expect(page.locator("#epc-error")).toHaveText(FORMAT_ERROR);
    expect(lookups(page)).toHaveLength(0);
});

Given(/^the visitor has pressed "Search" with a number of the wrong length$/, async ({ page }) => {
    await open(page);
    state(page).number = "1234567890123456789";
    await field(page).fill(state(page).number!);
    await pressSearch(page);
});

When("the error appears", async ({ page }) => {
    await expect(page.locator("#epc-error")).toHaveText(FORMAT_ERROR);
});

Then(
    "the field still holds what the visitor typed, the focus stays on the field, and a screen reader announces the error text",
    async ({ page }) => {
        await expect(field(page)).toHaveValue(state(page).number!);
        await expect(field(page)).toBeFocused();
        await expect(page.locator("#epc-error")).toHaveAttribute("aria-live", "assertive");
        await expect(field(page)).toHaveAttribute("aria-invalid", "true");
        expect(await field(page).getAttribute("aria-describedby")).toContain("epc-error");
    },
);

Then("the error is not shown by colour alone", async ({ page }) => {
    // An icon and the words themselves, besides the colour.
    await expect(page.locator("#epc-error svg")).toHaveCount(1);
    await expect(page.locator("#epc-error")).not.toBeEmpty();
});

// ---- ENERGY-09: checking ----

Given(
    /^the visitor has pressed "Search" with a sample number and the register has not answered yet$/,
    async ({ page }) => {
        await open(page);
        let release: () => void = () => {};
        const held = new Promise<void>((resolve) => (release = resolve));
        await page.route(`**${PAGE}`, async (route) => {
            if (route.request().method() !== "POST") return route.continue();
            await held;
            await route.continue();
        });
        (state(page) as State & { release?: () => void }).release = release;
        await field(page).fill("0000-0000-0000-0000-0001");
        await pressSearch(page);
    },
);

When("the visitor looks at the page", async ({ page }) => {
    await expect(result(page)).toHaveAttribute("data-epc-result", "checking");
});

Then(
    /^a skeleton in the shape of the result is shown, with no spinner \(FE-64\)$/,
    async ({ page }) => {
        const skeleton = page.locator("[data-epc-result='checking']");
        await expect(skeleton.locator(".epc-skel")).not.toHaveCount(0);
        await expect(
            page.locator("[role='progressbar'], .spinner, [aria-label*='oading']"),
        ).toHaveCount(0);
    },
);

Then('the loader beside the skeleton says "Checking official records…"', async ({ page }) => {
    await expect(page.locator(".vg-loader")).toHaveText("Checking official records…");
    // Announced once, by the persistent polite region (not by the loader).
    await expect(page.locator("[data-epc-announcer]")).toHaveText("Checking official records…");
});

Then(
    /^the button's label changes to "Checking" and it can't be pressed twice$/,
    async ({ page }) => {
        const button = page.getByRole("button", { name: "Checking" });
        await expect(button).toHaveAttribute("aria-disabled", "true");
        // Playwright will not click an aria-disabled button; force the press, as a second click by a visitor would.
        await button.click({ force: true });
        expect(lookups(page)).toHaveLength(1);
    },
);

Then("with reduced motion the skeleton does not animate", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const animation = await page
        .locator(".epc-skel")
        .first()
        .evaluate((el) => getComputedStyle(el).animationName);
    expect(animation).toBe("none");
    (state(page) as State & { release?: () => void }).release?.();
    await expect(result(page)).toHaveAttribute("data-epc-result", "shown");
});

// ---- ENERGY-11 to ENERGY-19: a current certificate ----

Then(
    /^"Energy rating" shows the band and score of `currentRating` and, after an arrow, those of `potentialRating`, as in `energy-certificate-result.json`$/,
    async ({ page }) => {
        const c = certificate(state(page).number!);
        const [current, potential] = [c.currentRating, c.potentialRating] as {
            band: string;
            score: number;
        }[];
        const rating = page.getByRole("region", { name: "Energy rating" });
        const headline = tidy(await rating.locator(".epc-headline").innerText());
        expect(headline).toBe(
            `Current ${current!.band} ${current!.score} → Potential ${potential!.band} ${potential!.score}`,
        );
    },
);

Then(
    /^a link "EPC register ↗" goes to the register's search page on GOV.UK, https:\/\/www.gov.uk\/find-energy-certificate, which carries no certificate number \(ENERGY-39\)$/,
    async ({ page }) => {
        const link = page.getByRole("link", { name: "EPC register ↗" });
        await expect(link).toHaveAttribute("href", GOV_UK);
        await expect(link).toHaveAttribute("rel", /noreferrer/);
    },
);

Then(
    "the rating is shown as the register's band and score, with no word of our own about it",
    async ({ page }) => {
        const text = await page.getByRole("region", { name: "Energy rating" }).innerText();
        expect(text).not.toMatch(VERDICT);
        expect(text).not.toMatch(/\b(poor|average|excellent|efficient|inefficient|best|worst)\b/i);
    },
);

// Hand-written from the file: sample 0001 was inspected on 2025-04-04 and is valid until 2035-04-04; it is a Flat, Mid-Terrace, of 55 m².
const META_0001 = [
    "Flat (Mid-Terrace)",
    "55 m²",
    "Inspected 4 April 2025",
    "Valid until 4 April 2035",
];

Then(
    /^it shows the property type, the total floor area, "inspected" with the certificate's `inspectionDate` and, because the certificate is current, "valid until" with its `validUntil`, all quoted from the file$/,
    async ({ page }) => {
        expect(state(page).number).toBe("0000-0000-0000-0000-0001");
        const pills = await page.locator(".epc-pill").allInnerTexts();
        expect(pills.map(tidy)).toEqual(META_0001);
    },
);

Then(
    /^a "valid until" date is shown only for a current certificate \(status "entered"; ENERGY-24 to ENERGY-27\)$/,
    async ({ page }) => {
        // 0001 is current (no status line) and shows its date; 0003 (replaced) does not.
        await expect(page.getByText("Valid until 4 April 2035")).toBeVisible();
        await search(page, "0000-0000-0000-0000-0003");
        await expect(page.getByText(/Valid until/)).toHaveCount(0);
    },
);

Then("it shows no address, street, town or postcode", async ({ page }) => {
    const text = await mainText(page);
    expect(text).not.toMatch(POSTCODE);
    expect(text).not.toMatch(/\b(Street|Road|Lane|Avenue|address_line|post_town)\b/);
});

Then(
    /^a chip reads "Sample data" and the page says that the certificate is a made-up example$/,
    async ({ page }) => {
        await expect(page.locator(".epc-sample-chip")).toHaveText("Sample data");
        await expect(page.getByText(/This certificate is a made-up example/)).toBeVisible();
    },
);

Then("no real certificate number or address is shown", async ({ page }) => {
    const text = await mainText(page);
    // Only the obviously synthetic 0000-… number is in the field; no number is in the page's text.
    expect(text).not.toMatch(/\d{4}-\d{4}-\d{4}-\d{4}-\d{4}/);
    expect(text).not.toMatch(POSTCODE);
});

Then(/^the heading reads "([^"]+)"$/, async ({ page }, heading: string) => {
    await expect(
        page.getByRole("heading", { name: heading.replace(/'/g, "’"), exact: true }),
    ).toBeVisible();
});

// Hand-worked from sample 0001's pence: 36598 -> £365.98, 25034 -> £250.34; 20040 -> £200.40, 18043 -> £180.43; 12345 -> £123.45, 8423 -> £84.23.
const COSTS_0001 = [
    ["Heating", "£365.98", "£250.34"],
    ["Hot water", "£200.40", "£180.43"],
    ["Lighting", "£123.45", "£84.23"],
] as const;

Then(
    /^Heating, Hot water and Lighting each show their `currentPence` a year and, after an arrow, their `potentialPence`, written in pounds from the pence in the file$/,
    async ({ page }) => {
        const rows = page.locator(".epc-ledger tbody tr");
        await expect(rows).toHaveCount(3);
        for (const [i, [label, current, potential]] of COSTS_0001.entries()) {
            const text = tidy(await rows.nth(i).innerText());
            expect(text).toBe(`${label} ${current} → ${potential} a year`);
        }
    },
);

Then(
    /^there is no total yearly cost, no "you would save" figure of our own, and no comparison with an average home or the area$/,
    async ({ page }) => {
        const text = await mainText(page);
        expect(text).not.toMatch(/\btotal\b(?! is added)/i);
        expect(text).not.toMatch(/you (would|could) save/i);
        expect(text).not.toMatch(/\b(average|typical home|this area|the area)\b/i);
    },
);

Then(
    "the cost lines are the certificate's own, each labelled with its heading",
    async ({ page }) => {
        const costs = page.getByRole("region", {
            name: "Running costs (the certificate’s estimates, not your bills)",
        });
        await expect(costs.locator("tbody th")).toHaveText(["Heating", "Hot water", "Lighting"]);
    },
);

Then(
    /^each `parts` entry shows its description and its stars out of five as text, for example "1 of 5 stars", as in the file$/,
    async ({ page }) => {
        const parts = certificate(state(page).number!).parts as {
            description: string;
            stars: number;
        }[];
        const cards = page.locator(".epc-part");
        await expect(cards).toHaveCount(parts.length);
        for (const [i, part] of parts.entries()) {
            await expect(cards.nth(i)).toContainText(part.description);
            await expect(cards.nth(i).locator(".epc-star-text")).toHaveText(
                `${part.stars} of 5 stars`,
            );
        }
    },
);

Then("the stars are not the only way the rating is shown", async ({ page }) => {
    await expect(page.locator(".epc-star-icons").first()).toHaveAttribute("aria-hidden", "true");
    await expect(page.locator(".epc-star-text").first()).toBeVisible();
});

// Hand-written from sample 0001's improvements: "£220 - £250" is shown with an en dash; 13900 pence is £139, 4900 is £49, 28600 is £286.
const IMPROVEMENTS_0001 = [
    "1 Low energy lighting for all fixed outlets Indicative cost £220 – £250 Typical saving £139 a year",
    "2 Solar water heating Indicative cost £4,000 – £7,000 Typical saving £49 a year",
    "3 Solar photovoltaic panels, 2.5 kWp Indicative cost £8,000 – £10,000 Typical saving £286 a year",
];

Then(
    /^the improvements are listed by their `sequence`, each with its description, its indicative cost and "typical saving" a year, as in the file$/,
    async ({ page }) => {
        const items = await page.locator(".epc-improvement").allInnerTexts();
        expect(items.map(tidy)).toEqual(IMPROVEMENTS_0001);
    },
);

Then(
    /^no improvement is marked "recommended", "best" or "worthwhile" and none is ranked by us$/,
    async ({ page }) => {
        const text = await page.locator(".epc-improvements").innerText();
        expect(text).not.toMatch(/\b(recommended|best|worthwhile|top|ranked|priority)\b/i);
    },
);

Then(
    /^its cost reads as the certificate's "indicative cost" and its saving as the certificate's "typical saving", with the note "([^"]+)"$/,
    async ({ page }, note: string) => {
        const first = page.locator(".epc-improvement").first();
        await expect(first.locator(".epc-figure-label")).toHaveText([
            "Indicative cost",
            "Typical saving",
        ]);
        await expect(page.locator(".epc-section-note")).toHaveText(note);
    },
);

// ---- ENERGY-22 to ENERGY-27: older, replaced, cancelled ----

Then(
    /^a notice above the rating reads "This certificate is more than 10 years old" with the certificate's `validUntil` date, which is a current certificate's only \(ENERGY-25, ENERGY-27\)$/,
    async ({ page }) => {
        // Sample 0002's validUntil is 2024-06-10, written out by hand.
        const notice = page.locator(".epc-notice");
        await expect(notice).toHaveText(
            "This certificate is more than 10 years old. Valid until 10 June 2024.",
        );
        const [noticeBox, ratingBox] = [
            await notice.boundingBox(),
            await page.getByRole("region", { name: "Energy rating" }).boundingBox(),
        ];
        expect(noticeBox!.y).toBeLessThan(ratingBox!.y);
    },
);

Then(
    /^the (?:facts are still shown below it|older certificate's facts are still shown below)$/,
    async ({ page }) => {
        await expect(page.getByRole("heading", { name: "Energy rating" })).toBeVisible();
        await expect(page.locator(".epc-ledger")).toBeVisible();
    },
);

Then(
    "it states the date and nothing more, and doesn't say the facts are wrong, out of date or unreliable",
    async ({ page }) => {
        const text = await page.locator(".epc-notice").innerText();
        expect(text).not.toMatch(/wrong|out of date|unreliable|inaccurate|should|must|advise/i);
    },
);

Then(
    /^a notice reads the certificate's `statusLine` text, "([^"]+)"$/,
    async ({ page }, text: string) => {
        await expect(page.locator(".epc-notice p").first()).toHaveText(text);
    },
);

Then(
    /^it adds "Look for the newer certificate on GOV.UK." with the link "([^"]+)"$/,
    async ({ page }, link: string) => {
        const notice = page.locator(".epc-notice");
        await expect(notice).toContainText("Look for the newer certificate on GOV.UK.");
        await expect(notice.getByRole("link", { name: link })).toHaveAttribute("href", GOV_UK);
    },
);

Then(
    /^no "valid until" date and no "more than 10 years old" notice is shown, because regulation 9\(2\)\(b\) makes a replaced certificate no longer valid; its registration date and inspection date still are$/,
    async ({ page }) => {
        // Sample 0003: inspected 2022-09-11, registered 2022-09-12.
        await expect(page.getByText(/Valid until|more than 10 years old/)).toHaveCount(0);
        await expect(page.getByText("Registered 12 September 2022")).toBeVisible();
        await expect(page.getByText("Inspected 11 September 2022")).toBeVisible();
    },
);

Then(
    "no pointer to a newer certificate is shown, because the register names none",
    async ({ page }) => {
        await expect(page.locator(".epc-notice").getByRole("link")).toHaveCount(0);
        await expect(page.getByText(/newer certificate/)).toHaveCount(0);
    },
);

Then(
    /^no "valid until" date and no "more than 10 years old" notice is shown \(the regulation is silent on a cancelled certificate, so we state no date\), while its registration date and inspection date still are$/,
    async ({ page }) => {
        // Sample 0004: inspected 2023-02-27, registered 2023-03-01.
        await expect(page.getByText(/Valid until|more than 10 years old/)).toHaveCount(0);
        await expect(page.getByText("Registered 1 March 2023")).toBeVisible();
        await expect(page.getByText("Inspected 27 February 2023")).toBeVisible();
    },
);

// ---- ENERGY-29 to ENERGY-34: states with no certificate ----

async function expectNoCertificate(page: Page) {
    await expect(page.getByRole("heading", { name: "Energy rating" })).toHaveCount(0);
    await expect(page.locator(".epc-pill, .epc-ledger, .epc-part")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Print or save as PDF" })).toHaveCount(0);
    expect(await mainText(page)).not.toMatch(/£\d/);
}

Then(
    /^the page reads "([^"]+)" with the link "([^"]+)"$/,
    async ({ page }, text: string, link: string) => {
        const panel = page.locator(".epc-panel");
        expect(tidy(await panel.innerText())).toContain(tidy(text));
        await expect(panel.getByRole("link", { name: link })).toHaveAttribute("href", GOV_UK);
    },
);

Then(/^no rating, cost or fact of that certificate is shown$/, async ({ page }) => {
    await expectNoCertificate(page);
});

Then(
    /^the page reads "Wales is not yet covered." and shows no rating, cost or fact of that certificate \(rule 6\)$/,
    async ({ page }) => {
        await expect(page.locator(".epc-panel p")).toHaveText("Wales is not yet covered.");
        await expectNoCertificate(page);
    },
);

Then(
    /^it offers one action, the link "([^"]+)" \(register line B22; wording approved 19 Nov 2026\)$/,
    async ({ page }, link: string) => {
        const panel = page.locator(".epc-panel");
        await expect(panel.getByRole("link")).toHaveCount(1);
        await expect(panel.getByRole("link", { name: link })).toHaveAttribute("href", GOV_UK);
        await expect(panel.getByRole("button")).toHaveCount(0);
    },
);

Given(
    "the register answers that no certificate has the number the visitor typed",
    async ({ page }) => {
        await open(page);
        await field(page).fill(TEST_REGISTER.notFound);
    },
);

Given(/^the register can't be reached \(fake adapter\)$/, async ({ page }) => {
    await open(page);
    await field(page).fill(TEST_REGISTER.unavailable);
});

Given(/^the register answers HTTP 429, over its limit \(fake adapter\)$/, async ({ page }) => {
    await open(page);
    await field(page).fill(TEST_REGISTER.overLimit);
});

// ENERGY-61 (FE-114): a well-formed number that is not a sample, while the register is not connected.
Given(
    "the register is not connected and the visitor has typed a number that is not a sample",
    async ({ page }) => {
        await open(page);
        await field(page).fill("1234-5678-9012-3456-7890");
    },
);

Then(
    "it doesn't say the register isn't answering or that no certificate has that number",
    async ({ page }) => {
        const text = tidy(await page.locator(".epc-panel").innerText());
        expect(text).not.toMatch(
            /isn't answering|try again|couldn't find|not found|no certificate/i,
        );
        await expect(page.locator("[data-epc-result]").first()).toHaveAttribute(
            "data-epc-result",
            "samples-only",
        );
    },
);

When(/^the visitor presses "Search"$/, async ({ page }) => {
    await search(page, await field(page).inputValue());
});

Then(
    "it doesn't say the home has no certificate, because the number may be wrong",
    async ({ page }) => {
        expect(await mainText(page)).not.toMatch(
            /has no (energy )?certificate|no certificate exists/i,
        );
    },
);

Then(
    /^the page reads "Not known right now" with "([^"]+)" and the link "([^"]+)"$/,
    async ({ page }, sentence: string, link: string) => {
        const panel = page.locator(".epc-panel");
        await expect(panel.getByRole("heading", { name: "Not known right now" })).toBeVisible();
        expect(tidy(await panel.innerText())).toContain(tidy(sentence));
        await expect(panel.getByRole("link", { name: link })).toHaveAttribute("href", GOV_UK);
    },
);

Then(
    /^no rating, cost or fact is shown, and nothing reads as zero or a clean result \(rule 7\)$/,
    async ({ page }) => {
        await expectNoCertificate(page);
        expect(await page.locator(".epc-panel").innerText()).not.toMatch(
            /\b0\b|£0|no problems|all clear|nothing found/i,
        );
    },
);

Then(
    'the page reads "Not known right now" with the same GOV.UK link, and does not blame the visitor or show the status code',
    async ({ page }) => {
        const panel = page.locator(".epc-panel");
        await expect(panel.getByRole("heading", { name: "Not known right now" })).toBeVisible();
        await expect(panel.getByRole("link", { name: FIND })).toHaveAttribute("href", GOV_UK);
        expect(await panel.innerText()).not.toMatch(/429|too many|your fault|you have/i);
    },
);

Then(/^pressing "Search" again after a pause tries once more$/, async ({ page }) => {
    const before = lookups(page).length;
    await search(page, await field(page).inputValue());
    expect(lookups(page).length).toBe(before + 1);
    await expect(page.locator(".epc-panel")).toBeVisible();
});

// ---- ENERGY-36: missing facts ----

Then(
    /^the property type, built form, "The home, part by part" and "Suggested improvements" rows each read "Not on this certificate"$/,
    async ({ page }) => {
        await expect(page.locator(".epc-pill").filter({ hasText: "Property type" })).toHaveText(
            "Property type: Not on this certificate",
        );
        await expect(page.locator(".epc-pill").filter({ hasText: "Built form" })).toHaveText(
            "Built form: Not on this certificate",
        );
        await expect(page.locator("section[aria-labelledby='epc-parts'] .epc-gap")).toHaveText(
            "Not on this certificate",
        );
        await expect(
            page.locator("section[aria-labelledby='epc-improvements'] .epc-gap"),
        ).toHaveText("Not on this certificate");
    },
);

Then(/^none of them is blank, zero, "none", a dash or a favourable value$/, async ({ page }) => {
    for (const text of await page.locator(".epc-gap").allInnerTexts()) {
        expect(text).not.toMatch(/^\s*$|\b0\b|\bnone\b|^[-–—]$/i);
    }
});

Then(
    /^a code that has no word in our tables also reads "Not on this certificate", never the raw code$/,
    async ({ page }) => {
        // The samples hold no unknown code, so this checks that no raw code shape is shown; the unknown-code case is a unit test
        // (src/lib/energy/view.test.ts, test_partName_codeWithNoWords_readsNotOnThisCertificate_neverTheRawCode).
        expect(await mainText(page)).not.toMatch(
            /\b(main-heating|heating-controls|hot-water|secondary-heating)\b/,
        );
    },
);

// ---- ENERGY-37: no address ----

Given("the visitor has searched for each sample number in turn", async ({ page }) => {
    await open(page);
    for (const number of SAMPLES) {
        await search(page, number);
        state(page).texts.set(number, await mainText(page));
    }
});

When("the visitor reads every result", async ({ page }) => {
    expect(state(page).texts.size).toBe(SAMPLES.length);
});

Then(
    /^no address line, town or postcode is shown, and nothing says "for" a postcode or address$/,
    async ({ page }) => {
        for (const [number, text] of state(page).texts) {
            expect(text, number).not.toMatch(POSTCODE);
            expect(text, number).not.toMatch(/for (this|the|your|a) (postcode|address)/i);
            expect(text, number).not.toMatch(/\b(address_line|post_town|uprn)\b/i);
        }
    },
);

// ---- ENERGY-39, ENERGY-41, ENERGY-57: the number in no address, store or title ----

When(
    /^the visitor searches, opens the notices' links, prints and comes back$/,
    async ({ page }) => {
        // The notices' and panels' links go to GOV.UK's search page with no Referer: rel=noreferrer on every outbound link, and the site's
        // same-origin policy (FE-116) never sends one to another site;
        // they are read, not followed, so the test never leaves the machine.
        await search(page, "0000-0000-0000-0000-0003");
        await page.emulateMedia({ media: "print" });
        await page.emulateMedia({ media: "screen" });
        await search(page, "0000-0000-0000-0000-0001");
    },
);

Then(
    /^no request the page makes carries the number in its URL path, query string, `#` fragment or Referer header$/,
    async ({ page }) => {
        for (const request of state(page).requests) {
            const url = request.url();
            for (const number of ["0000-0000-0000-0000-0001", "0000-0000-0000-0000-0003"]) {
                expect(url).not.toContain(number);
                expect(url).not.toContain(digitsOf(number));
                expect((await request.allHeaders()).referer ?? "").not.toContain(
                    digitsOf(number).slice(-8),
                );
            }
        }
        for (const href of await page
            .getByRole("link")
            .evaluateAll((links) => links.map((a) => a.getAttribute("href") ?? ""))) {
            expect(href.replace(/-/g, "")).not.toMatch(/\d{20}/);
        }
    },
);

Then(/^the address bar still reads "\/energy-certificate"$/, async ({ page }) => {
    expect(
        new URL(page.url()).pathname + new URL(page.url()).search + new URL(page.url()).hash,
    ).toBe(PAGE);
});

Then(
    /^the browser sends the number to Vestagraph only in a POST body \(ENERGY-58 covers the form without JavaScript\)$/,
    async ({ page }) => {
        const carrying = state(page).requests.filter((r) =>
            (r.postData() ?? "").includes("0000-0000-0000-0000-0001"),
        );
        expect(carrying.length).toBeGreaterThan(0);
        for (const request of carrying) {
            expect(request.method()).toBe("POST");
            expect(new URL(request.url()).pathname).toBe(PAGE);
        }
    },
);

When(
    /^the visitor closes the tab and opens "\/energy-certificate" again$/,
    async ({ page, context }) => {
        const again = await context.newPage();
        state(page).page = again;
        await again.goto(PAGE);
        await expect(again.getByRole("heading", { level: 1 })).toBeVisible();
    },
);

Then("the field is empty and no certificate is shown", async ({ page }) => {
    const again = state(page).page!;
    await expect(again.getByLabel("Certificate number")).toHaveValue("");
    await expect(again.locator("[data-epc-result]")).toHaveAttribute("data-epc-result", "empty");
});

Then(
    /^nothing about the certificate is in the browser's storage or in the visitor's account, and no "save" button is offered$/,
    async ({ page }) => {
        const stored = await page.evaluate(
            () =>
                JSON.stringify({ ...localStorage }) +
                JSON.stringify({ ...sessionStorage }) +
                document.cookie,
        );
        expect(stored).not.toMatch(/0000-?0000|certificate/i);
        await expect(page.getByRole("button", { name: /save$/i })).toHaveCount(0);
    },
);

Then(
    /^the lookup's response carries `Cache-Control: no-store` and nothing between the visitor and the register keeps it \(ENERGY-55\), and the number field is not offered back by the browser's autofill \(ENERGY-56\)$/,
    async ({ page }) => {
        expect(state(page).lookupHeaders?.["cache-control"]).toContain("no-store");
        await expect(field(page)).toHaveAttribute("autocomplete", "off");
    },
);

When(
    "the visitor looks at the browser tab, the history entry and the print header and footer",
    async ({ page }) => {
        await page.emulateMedia({ media: "print" });
        state(page).titles.push(await page.title());
        await page.emulateMedia({ media: "screen" });
    },
);

Then(
    /^the title reads "Check an energy certificate" before, during and after the search and while printing, and never the number$/,
    async ({ page }) => {
        // During: the next lookup is held while the title is read.
        let release: () => void = () => {};
        const held = new Promise<void>((resolve) => (release = resolve));
        await page.route(`**${PAGE}`, async (route) => {
            if (route.request().method() === "POST") await held;
            await route.continue();
        });
        await field(page).fill("0000-0000-0000-0000-0002");
        await pressSearch(page);
        await expect(page.getByRole("button", { name: "Checking" })).toBeVisible();
        state(page).titles.push(await page.title());
        release();
        await expect(result(page)).toHaveAttribute("data-epc-result", "shown");
        state(page).titles.push(await page.title());
        expect(state(page).titles.length).toBeGreaterThanOrEqual(4);
        for (const title of state(page).titles)
            expect(title).toBe("Check an energy certificate · Vestagraph");
    },
);

// ---- ENERGY-42: voice ----

Given("the visitor has seen every state of the page", async ({ page }) => {
    await open(page);
    state(page).texts.set("empty", await mainText(page));
    await field(page).fill("123");
    await pressSearch(page);
    state(page).texts.set("format", await mainText(page));
    for (const number of [...SAMPLES, ...Object.values(TEST_REGISTER)]) {
        await search(page, number);
        state(page).texts.set(number, await mainText(page));
    }
});

When("the visitor reads all its text", async ({ page }) => {
    expect(state(page).texts.size).toBe(SAMPLES.length + 5);
});

Then(
    /^none of "good", "bad", "safe", "verified", "approved" or "recommended" is said in our voice about a home, a rating or an improvement$/,
    async ({ page }) => {
        for (const [name, text] of state(page).texts) expect(text, name).not.toMatch(VERDICT);
    },
);

Then(
    /^the register's rating bands and scores are quoted, and no score, band or verdict of our own is added \(rule 4\)$/,
    async ({ page }) => {
        for (const number of SAMPLES) {
            const c = RESULT.certificates.find((x) => x.number === number)!;
            const text = state(page).texts.get(number)!;
            if (c.outcome !== "shown") {
                expect(text, number).not.toMatch(/\bCurrent\b.*\bPotential\b/);
                continue;
            }
            const current = c.currentRating as { band: string; score: number };
            expect(text, number).toContain(`Current ${current.band} ${current.score}`);
            expect(text, number).not.toMatch(/out of 100|\/100|our (score|rating)/i);
        }
    },
);

// ---- ENERGY-43, ENERGY-45: the strip and the print button ----

Then(/^it says, in the approved line, "([^"]+)" \(ENERGY-60\)$/, async ({ page }, line: string) => {
    expect(tidy(await page.locator(".epc-strip p").innerText())).toBe(tidy(line));
    expect(STRIP_LINE).toContain("register");
});

Then(
    /^it has the links "About the data" to "\/about-the-data" and "Privacy notice" to "\/privacy"$/,
    async ({ page }) => {
        const strip = page.locator(".epc-strip");
        await expect(strip.getByRole("link", { name: "About the data" })).toHaveAttribute(
            "href",
            "/about-the-data",
        );
        await expect(strip.getByRole("link", { name: "Privacy notice" })).toHaveAttribute(
            "href",
            "/privacy",
        );
    },
);

Then(/^the page shows no "How we got this" box$/, async ({ page }) => {
    await expect(page.getByText("How we got this")).toHaveCount(0);
    await expect(page.locator("main details")).toHaveCount(0);
});

Then(
    /^a "Print or save as PDF" button is offered, and it is not offered for a state that shows no certificate$/,
    async ({ page }) => {
        await expect(page.getByRole("button", { name: "Print or save as PDF" })).toBeVisible();
        for (const number of [
            "0000-0000-0000-0000-0005",
            "0000-0000-0000-0000-0006",
            TEST_REGISTER.notFound,
            TEST_REGISTER.unavailable,
        ]) {
            await search(page, number);
            await expect(
                page.getByRole("button", { name: "Print or save as PDF" }),
                number,
            ).toHaveCount(0);
        }
    },
);

// ---- ENERGY-49 to ENERGY-52: dark mode, keyboard, phone and desktop ----

Given("the visitor has chosen the dark theme", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
});

const STATES = [
    "0000-0000-0000-0000-0001",
    "0000-0000-0000-0000-0003",
    "0000-0000-0000-0000-0007",
    "0000-0000-0000-0000-0006",
    TEST_REGISTER.unavailable,
];

// axe (WCAG 2.2 A and AA, contrast included) on the state as shown. pages.spec.ts's checkPage reloads the page, which would lose a result
// (it is never in the address), so the found states are checked here; the empty page is also in pages.spec.ts.
async function expectNoAxeViolations(page: Page, label: string) {
    const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
    expect(
        violations.map(({ id, help, nodes }) => ({ id, help, nodes: nodes.length })),
        label,
    ).toEqual([]);
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
        `sideways scroll ${label}`,
    ).toBeLessThanOrEqual(0);
}

When("the visitor sees each state of the page", async ({ page, $testInfo }) => {
    // Six states, each read and checked with axe in dark, then again in light: longer than the default 30 s.
    $testInfo.setTimeout(180_000);
    await open(page);
    state(page).texts.set("dark empty", await mainText(page));
    await expectNoAxeViolations(page, "dark empty");
    for (const number of STATES) {
        await search(page, number);
        state(page).texts.set(`dark ${number}`, await mainText(page));
        await expectNoAxeViolations(page, `dark ${number}`);
    }
});

Then(
    "each state reads exactly as in the light theme, and its text and controls keep their contrast",
    async ({ page }) => {
        await page.emulateMedia({ colorScheme: "light" });
        await open(page);
        expect(await mainText(page)).toBe(state(page).texts.get("dark empty"));
        for (const number of STATES) {
            await search(page, number);
            expect(await mainText(page), number).toBe(state(page).texts.get(`dark ${number}`));
            await expectNoAxeViolations(page, `light ${number}`);
        }
    },
);

Given("the visitor uses only the keyboard", async ({ page }) => {
    await open(page);
});

When("the visitor tabs through the page, searches and reads a result", async ({ page }) => {
    for (let i = 0; i < 40; i += 1) {
        await page.keyboard.press("Tab");
        if (await field(page).evaluate((el) => el === document.activeElement)) break;
    }
    await expect(field(page)).toBeFocused();
    await page.keyboard.type("0000-0000-0000-0000-0002");
    await page.keyboard.press("Enter");
    await expect(result(page)).toHaveAttribute("data-epc-result", "shown");
});

Then(
    "the field has a label, the notices are announced when they appear, every link and button can be reached in a sensible order and the focus is always visible",
    async ({ page }) => {
        await expect(page.getByLabel("Certificate number")).toBeVisible();
        // The notice (sample 0002 is more than 10 years old) takes the focus when the answer appears, so a screen reader reads it first,
        // before the facts below it; it is also a status region.
        const notice = page.locator(".epc-notice");
        await expect(notice).toBeFocused();
        await expect(notice).toHaveAttribute("role", "status");
        expect(await page.evaluate(() => (document.activeElement?.textContent ?? "").trim())).toBe(
            "This certificate is more than 10 years old. Valid until 10 June 2024.",
        );
        // From the notice, Tab goes on through the result, then the strip's links.
        const reached: string[] = [];
        for (let i = 0; i < 12; i += 1) {
            await page.keyboard.press("Tab");
            const focused = await page.evaluate(() => {
                const el = document.activeElement as HTMLElement;
                const style = getComputedStyle(el);
                return {
                    name: (el.textContent ?? "").trim(),
                    outline: style.outlineStyle,
                    shadow: style.boxShadow,
                };
            });
            if (focused.name === "") continue;
            expect(focused.outline !== "none" || focused.shadow !== "none", focused.name).toBe(
                true,
            );
            reached.push(focused.name);
            if (focused.name.startsWith("Privacy notice")) break;
        }
        expect(reached.findIndex((n) => n.startsWith("About the data"))).toBeLessThan(
            reached.findIndex((n) => n.startsWith("Privacy notice")),
        );
        expect(reached.findIndex((n) => n.startsWith("About the data"))).toBeGreaterThanOrEqual(0);
        // Back up: the print button and the register link come before the notice, in the strip above it.
        await notice.focus();
        await page.keyboard.press("Shift+Tab");
        const before = await page.evaluate(() =>
            (document.activeElement?.textContent ?? "").trim(),
        );
        expect(before).toMatch(/Find an energy certificate|EPC register/);
    },
);

Given(/^the visitor is on a phone, 390 px wide$/, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await open(page);
});

Given(/^the visitor is on a desktop, 1440 px wide$/, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page);
});

When("the visitor reads a result", async ({ page }) => {
    await search(page, "0000-0000-0000-0000-0001");
});

Then(
    "every section is stacked in one column, and the estimates and star ratings stay readable without scrolling sideways",
    async ({ page }) => {
        const [rating, costs] = [
            await page.getByRole("region", { name: "Energy rating" }).boundingBox(),
            await page.locator("section[aria-labelledby='epc-costs']").boundingBox(),
        ];
        expect(costs!.y).toBeGreaterThan(rating!.y + rating!.height - 1);
        const xs = await page
            .locator(".epc-part")
            .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().x));
        expect(new Set(xs).size).toBe(1);
        expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        ).toBe(true);
        for (const locator of [
            page.locator(".epc-money").first(),
            page.locator(".epc-star-text").first(),
        ]) {
            const box = (await locator.boundingBox())!;
            expect(box.x + box.width).toBeLessThanOrEqual(390);
        }
    },
);

Then(
    "the same sections are shown in the same order, with no fact that appears only on one size",
    async ({ page }) => {
        const read = async () => ({
            headings: await page.locator("main h2, main h3").allInnerTexts(),
            text: await mainText(page),
        });
        const desktop = await read();
        await page.setViewportSize({ width: 390, height: 900 });
        const phone = await read();
        expect(phone.headings).toEqual(desktop.headings);
        expect(phone.text).toBe(desktop.text);
    },
);

// ---- ENERGY-56, ENERGY-58: the field and the form without JavaScript ----

When("the visitor looks at the number field", async ({ page }) => {
    await expect(field(page)).toBeVisible();
});

Then(
    /^it is `autocomplete="off"` and is marked masked for any analytics or session-replay tool, so the browser does not offer the number back next time and no tool records what was typed$/,
    async ({ page }) => {
        await expect(field(page)).toHaveAttribute("autocomplete", "off");
        await expect(field(page)).toHaveAttribute("data-private", "");
        await expect(field(page)).toHaveAttribute("data-sentry-mask", "");
    },
);

Given("the visitor's browser runs no JavaScript", async ({ page, browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const noScript = await context.newPage();
    state(page).page = noScript;
});

When(/^the visitor types a sample number and presses "Search"$/, async ({ page, baseURL }) => {
    const noScript = state(page).page!;
    const posts: Request[] = [];
    noScript.on("request", (r) => {
        if (r.method() === "POST") posts.push(r);
    });
    await noScript.goto(`${baseURL}${PAGE}`);
    await noScript.getByLabel("Certificate number").fill("0000-0000-0000-0000-0001");
    await Promise.all([
        noScript.waitForLoadState("load"),
        noScript.getByRole("button", { name: "Search" }).click(),
    ]);
    await noScript.waitForURL(`**${PAGE}`);
    state(page).requests.push(...posts);
});

Then(
    /^the form is sent with `method="post"`, the address bar still reads "\/energy-certificate", and the result is shown$/,
    async ({ page }) => {
        const noScript = state(page).page!;
        await expect(noScript.locator("form")).toHaveAttribute("method", /post/i);
        expect(new URL(noScript.url()).pathname + new URL(noScript.url()).search).toBe(PAGE);
        await expect(noScript.getByRole("heading", { name: "Energy rating" })).toBeVisible();
        expect(lookups(page).length).toBeGreaterThan(0);
    },
);

Then(
    /^a request that carries a certificate number in its query string is refused with a 400 status that says nothing about the number, and the number is not logged$/,
    async ({ page, baseURL }) => {
        // Only the 400 is checked here. "The number is not logged" is ENERGY-40's log audit, which is not built yet (e2e/in-scope.ts),
        // so this test does not prove it; no code on the lookup's path logs the number.
        const response = await page.request.get(
            `${baseURL}${PAGE}?certificate_number=0000-0000-0000-0000-0001`,
        );
        expect(response.status()).toBe(400);
        const body = await response.text();
        expect(body).not.toMatch(/\d{4}/);
        await state(page).page!.context().close();
    },
);
