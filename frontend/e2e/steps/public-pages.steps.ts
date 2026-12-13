import { readFileSync } from "node:fs";
import { expect, type Locator, type Page } from "@playwright/test";
import { Given, Then, When } from "../support/fixtures";
import { openAllRows, openSection } from "../support/privacy-rows";
import { expectNoVerdictWords } from "../support/verdict-words";

// The public pages' scenarios (docs/specs/pilot/public-pages.feature): How it works (HOW-01 to HOW-14). Page-wide checks
// (axe, target sizes, skip link, sideways scroll, CSP) run once per page in pages.spec.ts.

const HOW = "/how-it-works";
const SECTION_NAMES = [
    "What Vestagraph is",
    "Where the facts come from",
    "What it never does",
    "What “Not known” and the source stamp mean",
    "Explain this",
    "Use in ChatGPT or Claude",
    "Report a problem",
];

const PRIVACY = "/privacy";
// The live sections (SE-13). The sections kept for later (Maps, Using Vestagraph in ChatGPT or Claude, Energy certificate numbers, The chat) return with
// their features: each feature's pull request adds its name here, its count in PLACEHOLDERS_PER_SECTION and its scenarios in in-scope.ts.
const PRIV_SECTION_NAMES = [
    "Who we are",
    "What we collect and what we never collect",
    "Checking an area",
    "Remembering things on your device",
    "Report a problem counts",
    "The bot check",
    "Rate limits",
    "Links to other sites",
    "Hosting and security",
    "Your rights",
    "Contact",
];

const section = (page: Page, name: string): Locator =>
    page.getByRole("region", { name, exact: true });

Given('the user has opened "How it works"', async ({ page }) => {
    await page.goto(HOW);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
});

// HOW-01
When('the user opens "How it works" from the footer', async ({ page }) => {
    await page
        .getByRole("contentinfo")
        .getByRole("link", { name: "How it works", exact: true })
        .click();
});

Then(
    /^the page "([^"]+)" opens with the heading "([^"]+)"$/,
    async ({ page }, path: string, heading: string) => {
        await expect(page).toHaveURL(new RegExp(`${path}$`));
        await expect(
            page.getByRole("heading", { level: 1, name: heading, exact: true }),
        ).toBeVisible();
    },
);

Then(
    /^a line under it says what the page is for, in plain words \(proposed wording: "([^"]+)"\)$/,
    async ({ page }, line: string) => {
        const heading = page.getByRole("heading", { level: 1 });
        await expect(heading.locator("xpath=following-sibling::p[1]")).toHaveText(line);
    },
);

// HOW-02
When("the user reads the page from the top", async ({ page }) => {
    await page.evaluate(() => window.scrollTo(0, 0));
});

Then(/^the section headings are, in this order: (.+)$/, async ({ page }, list: string) => {
    const expected = [...list.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
    // The same sentence opens HOW-02 and PRIV-02: the page it is read on says which list applies.
    expect(expected).toEqual(
        new URL(page.url()).pathname === PRIVACY ? PRIV_SECTION_NAMES : SECTION_NAMES,
    );
    await expect(page.getByRole("main").getByRole("heading", { level: 2 })).toHaveText(
        expected as string[],
    );
});

Then(/^there are no other sections \(.+\)$/, async ({ page }) => {
    await expect(page.getByRole("main").getByRole("heading", { level: 2 })).toHaveCount(7);
    await expect(page.getByRole("main").getByRole("region")).toHaveCount(7);
});

// HOW-03
Then(
    /^it says that Vestagraph shows facts about an area in England, each with where it came from and its date, and that it needs no account to check an area$/,
    async ({ page }) => {
        const body = section(page, "What Vestagraph is");
        await expect(body).toContainText(
            "Vestagraph shows facts about an area in England, each with where it came from and its date.",
        );
        await expect(body).toContainText("You do not need an account to check an area.");
    },
);

Then(/^it says other parts of the UK show "([^"]+)" \(rule 6\)$/, async ({ page }, gap: string) => {
    await expect(section(page, "What Vestagraph is")).toContainText(
        `Other parts of the UK show “${gap}”.`,
    );
});

// HOW-04
Then(
    /^it says the facts come from named official and open sources, and links "([^"]+)"$/,
    async ({ page }, name: string) => {
        const body = section(page, "Where the facts come from");
        await expect(body).toContainText("The facts come from named official and open sources.");
        await expect(body.getByRole("link", { name, exact: true })).toHaveAttribute(
            "href",
            "/about-the-data",
        );
    },
);

Then(
    /^"([^"]+)" opens the list of sources and their dates \(AREA-44\), and the page names no source or date of its own \(rule 1\)$/,
    async ({ page }, name: string) => {
        const body = section(page, "Where the facts come from");
        await body.getByRole("link", { name, exact: true }).click();
        await expect(page).toHaveURL(/\/about-the-data$/);
        await page.goBack();
        // The section names no date (a year) and no source of its own: only the words and the link.
        const text = (await body.innerText()).replace(/\s+/g, " ");
        expect(text).toBe(
            `Where the facts come from The facts come from named official and open sources. Each fact names its source; dates are on About the data. ${name} →`,
        );
    },
);

// HOW-05
Then(
    /^it says Vestagraph never says a place or a home is "safe", never scores or ranks places, and never gives a verdict, so the choice stays the visitor's \(rules 4 and 7; 0054\)$/,
    async ({ page }) => {
        const never = section(page, "What it never does").locator("[data-never-statement]");
        await expect(never.first()).toContainText(
            "Vestagraph never says a place or a home is “safe”. It never scores or ranks places. It never gives a verdict, so the choice stays yours.",
        );
    },
);

Then(
    "it says missing data is never shown as zero, a favourable value or a clean result",
    async ({ page }) => {
        await expect(
            section(page, "What it never does").locator("[data-never-statement]").nth(1),
        ).toContainText(
            "Missing data is never shown as zero, a favourable value or a clean result.",
        );
    },
);

// HOW-06
Then(/^it says "Not known right now" means .+$/, async ({ page }) => {
    const body = section(page, "What “Not known” and the source stamp mean");
    await expect(body).toContainText(
        "“Not known right now” means we hold no figure for that fact and have not guessed one.",
    );
    // Board HW-6: the same words, in separate paragraphs.
    await expect(body).toContainText(
        "“Not yet covered” means we do not cover that place or that topic yet.",
    );
    await expect(body).toContainText(
        "Wales, Scotland and Northern Ireland are not covered yet. A topic can also be not covered for a place in England.",
    );
});

Then(
    "it says the source stamp on a fact shows where the fact came from, with a link to the source",
    async ({ page }) => {
        await expect(section(page, "What “Not known” and the source stamp mean")).toContainText(
            "The source stamp on a fact shows where the fact came from.",
        );
    },
);

// HOW-07
Then(
    /^it says each "Explain this" is a short text written in advance and reviewed by a person, and is not written by an AI at the time you read it$/,
    async ({ page }) => {
        await expect(section(page, "Explain this")).toContainText(
            "Each “Explain this” is a short text written in advance and reviewed by a person. It is not written by an AI at the time you read it.",
        );
    },
);

Then(
    /^a topic with no reviewed text says it is not yet available \(TOPIC-24\)$/,
    async ({ page }) => {
        await expect(section(page, "Explain this")).toContainText(
            "A topic with no reviewed text says it is not yet available.",
        );
    },
);

// HOW-08
When(/^the user reads "([^"]+)" and chooses its link$/, async ({ page }, name: string) => {
    await section(page, name).getByRole("link", { name, exact: true }).click();
});

Then(
    /^it says, in one or two lines, that you can connect your own ChatGPT or Claude to Vestagraph's public area and council facts, and "([^"]+)" opens \(HOWTO-01\)$/,
    async ({ page }, name: string) => {
        await expect(page).toHaveURL(/\/use-in-chatgpt-or-claude$/);
        await expect(page.getByRole("heading", { level: 1, name, exact: true })).toBeVisible();
        // The words sit in the section on the How it works page.
        await page.goBack();
        const body = section(page, name);
        await expect(body).toContainText(
            "You can connect your own ChatGPT or Claude to Vestagraph’s public area and council facts.",
        );
        const lines = (await body.locator("p").allInnerTexts()).length;
        expect(lines).toBeLessThanOrEqual(2);
    },
);

Then(/^the page names no host setting or plan \(.+\)$/, async ({ page }) => {
    const text = await section(page, "Use in ChatGPT or Claude").innerText();
    expect(text).not.toMatch(
        /\b(?:settings?|plans?|developer mode|connectors?|pricing|subscription|plus|pro|team|enterprise)\b/i,
    );
});

// HOW-09
Then(
    /^it says a fact's detail has a "Report a problem" link with three choices, "Wrong", "Out of date" and "Missing something", with no free text and no reply$/,
    async ({ page }) => {
        await expect(section(page, "Report a problem")).toContainText(
            "A fact’s detail has a “Report a problem” link with three choices: “Wrong”, “Out of date” and “Missing something”. There is no free text and no reply.",
        );
    },
);

Then(
    /^it says we only count reports for each fact to see what needs checking, and links "([^"]+)" for what is kept \(PRIV-07\)$/,
    async ({ page }, name: string) => {
        const body = section(page, "Report a problem");
        await expect(body).toContainText(
            "We only count reports for each fact, to see what needs checking.",
        );
        await expect(body.getByRole("link", { name, exact: true })).toHaveAttribute(
            "href",
            "/privacy",
        );
    },
);

// HOW-10
// Shared by HOW-10 and A11Y-04 (the section count is HOW-02's and the heading-order step's).
When("the user reads the whole page", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("main")).not.toBeEmpty();
});

Then(
    /^it never calls an area, council or home "verified", "safe" or "approved" and shows no score, rating or ranking \(rule 4\), except where a sentence says Vestagraph never does \(HOW-05\)$/,
    async ({ page }) => {
        await expectNoVerdictWords(page);
    },
);

// HOW-11
When("the user looks at the page", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

Then(
    /^there is at most one illustration, in the isometric style \(FE-10\), with an alternative text that says what it shows or marked as decoration$/,
    async ({ page }) => {
        const pictures = page.getByRole("main").locator("img, svg[role='img'], [role='img']");
        expect(await pictures.count()).toBeLessThanOrEqual(1);
        for (const picture of await pictures.all()) {
            const alt =
                (await picture.getAttribute("alt")) ?? (await picture.getAttribute("aria-label"));
            expect(alt, "an illustration needs an alternative text").toBeTruthy();
        }
    },
);

Then(/^if there is one, it is recorded in `docs\/assets\/README\.md`$/, async ({ page }) => {
    const sources = await page
        .getByRole("main")
        .locator("img")
        .evaluateAll((images) => images.map((image) => image.getAttribute("src") ?? ""));
    const record = readFileSync("../docs/assets/README.md", "utf8");
    for (const source of sources)
        expect(record, `${source} in docs/assets/README.md`).toContain(source.split("/").pop());
});

// HOW-12
Then("the landing page opens", async ({ page }) => {
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByLabel("Postcode, town or city", { exact: true })).toBeVisible();
});

Then(
    /^"([^"]+)" is in the footer of every page \(HOWTO-31\) and is reached from the landing's "([^"]+)" section \(LAND-25\)$/,
    async ({ page }, name: string, section: string) => {
        for (const path of ["/", HOW]) {
            await page.goto(path);
            await expect(
                page.getByRole("contentinfo").getByRole("link", { name, exact: true }),
            ).toHaveAttribute("href", HOW);
        }
        await page.goto("/");
        const landing = page.locator("section", {
            has: page.getByRole("heading", { name: section, exact: true }),
        });
        await expect(
            landing.getByRole("link", { name: "More on how it works", exact: true }),
        ).toHaveAttribute("href", HOW);
    },
);

// HOW-13
Given(
    /^the user has opened "How it works" on a phone \(390 px wide\) and on desktop$/,
    async ({ page }) => {
        await page.goto(HOW);
        const width = page.viewportSize()?.width ?? 0;
        expect([390, 1440]).toContain(width);
    },
);

When("the user works through the page by keyboard", async ({ page }) => {
    // Tab from the top and record each stop; the list is the reading order of the links.
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const stops: string[] = [];
    for (let i = 0; i < 40; i++) {
        await page.keyboard.press("Tab");
        const stop = await page.evaluate(() => {
            const el = document.activeElement as HTMLElement | null;
            if (!el || el === document.body) return "";
            const style = getComputedStyle(el);
            const visible = style.outlineStyle !== "none" || style.boxShadow !== "none";
            // A disclosure row's summary (the Privacy notice, #605) is recorded by its heading, so its place in the order can be checked.
            const target =
                el.tagName === "SUMMARY"
                    ? (el.querySelector("h2")?.textContent ?? "")
                    : (el.getAttribute("href") ?? "");
            return `${el.tagName}|${el.closest("main") ? target : "outside-main"}|${visible ? "focus-visible" : "no-focus-style"}`;
        });
        if (stop === "") break;
        stops.push(stop);
        if (stops.filter((s) => s.startsWith("A|")).length > 40) break;
    }
    expect(stops.length).toBeGreaterThan(0);
    keyboardStops.set(page, stops);
});

const keyboardStops = new WeakMap<Page, string[]>();

Then(
    /^every link can be reached and used in reading order, each button and standalone link at least 44 px tall .+$/,
    async ({ page }) => {
        const stops = keyboardStops.get(page) ?? [];
        const reached = stops
            .filter((stop) => stop.startsWith("A|"))
            .map((stop) => stop.split("|")[1]);
        // Only the links that show: the contents' "Check an area" card is hidden below 1024 px (#593), and a hidden link is not a stop.
        const inMain = await page
            .getByRole("main")
            .getByRole("link")
            .evaluateAll((links) =>
                links
                    .filter((link) => link.checkVisibility())
                    .map((link) => link.getAttribute("href")),
            );
        // Reading order: the page's own links are reached in the order they appear.
        expect(reached.filter((href) => href !== "outside-main")).toEqual(inMain);
        for (const stop of stops) expect(stop, "focus indicator").toContain("focus-visible");
        // Standalone links and buttons (not inside a paragraph) are at least 44 px tall.
        for (const control of await page
            .getByRole("main")
            .locator("a[href]:not(p a), button")
            .filter({ visible: true })
            .all()) {
            const box = await control.boundingBox();
            expect(box?.height ?? 0, await control.innerText()).toBeGreaterThanOrEqual(44);
        }
        expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        ).toBe(true);
    },
);

Then(
    "the heading order is one level-1 heading and the seven sections as level-2 headings",
    async ({ page }) => {
        const levels = await page
            .getByRole("main")
            .getByRole("heading")
            .evaluateAll((headings) => headings.map((heading) => heading.tagName));
        expect(levels).toEqual(["H1", ...Array<string>(7).fill("H2")]);
    },
);

// HOW-14
Given("the user has chosen the dark theme", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
});

When('the user opens "How it works"', async ({ page }) => {
    await page.goto(HOW);
});

Then(
    /^the same sections and wording show, with text and links in WCAG 2.2 AA contrast$/,
    async ({ page }) => {
        const readPage = async () =>
            (await page.getByRole("main").innerText()).replace(/\s+/g, " ");
        const dark = await readPage();
        expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
            "rgb(13, 17, 23)",
        );
        await page.emulateMedia({ colorScheme: "light" });
        await page.reload();
        expect(await readPage()).toBe(dark);
        // Contrast in both themes is checked by axe in pages.spec.ts (checkPage).
    },
);

// ---- Privacy notice (PRIV-01 to PRIV-25; the live scenarios are those in in-scope.ts, SE-13) ----
// The decision 0065 file list keeps the controller's name out of this file: the name is read from the scenario's own text.

const privSection = (page: Page, name: string): Locator => section(page, name);

/** The section's text with its whitespace collapsed, placeholders included (its row opened first). */
async function sectionText(page: Page, name: string): Promise<string> {
    await openSection(page, name);
    return (await privSection(page, name).innerText()).replace(/\s+/g, " ");
}

/** The sentences a section must hold, each exactly as written (curly quotes included). */
async function expectSentences(page: Page, name: string, sentences: readonly string[]) {
    const text = await sectionText(page, name);
    for (const sentence of sentences) expect(text, sentence).toContain(sentence);
}

/**
 * The section's legal placeholder boxes (the draft line apart): one per scenario sentence that lists them (R21), each reading
 * exactly `text` and carrying the label "Placeholder · <what it covers>" above it (public-pages.feature, "Boards" line).
 */
async function expectBoxes(page: Page, name: string, text: string, labels: readonly string[]) {
    const boxes = privSection(page, name).locator("[data-placeholder]:not([data-draft])");
    await expect(boxes).toHaveText(labels.map(() => text));
    for (const [index, label] of labels.entries()) {
        await expect(
            boxes.nth(index).locator("xpath=preceding-sibling::*[1]"),
            `${name} box ${index + 1}`,
        ).toHaveText(label);
    }
}

// One placeholder is left in the notice: the mail service that receives privacy@ email, in "Contact" (PRIV-24, SE-13).
const PLACEHOLDERS_PER_SECTION: Record<string, number> = {
    "Who we are": 0,
    "What we collect and what we never collect": 0,
    "Checking an area": 0,
    "Remembering things on your device": 0,
    "Report a problem counts": 0,
    "The bot check": 0,
    "Rate limits": 0,
    "Links to other sites": 0,
    "Hosting and security": 0,
    "Your rights": 0,
    Contact: 1,
};

Given('the user has opened "Privacy notice"', async ({ page }) => {
    await page.goto(PRIVACY);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
});

// PRIV-01
When('the user opens "Privacy notice" from the footer', async ({ page }) => {
    await page
        .getByRole("contentinfo")
        .getByRole("link", { name: "Privacy notice", exact: true })
        .click();
});

Then(
    /^a line under it says the notice is unfinished and that the parts marked "([^"]+)" are not yet written \(proposed wording\)$/,
    async ({ page }, marker: string) => {
        const heading = page.getByRole("heading", { level: 1 });
        await expect(heading.locator("xpath=following-sibling::p[1]")).toHaveText(
            `This notice is not finished. The parts marked “${marker}” are not yet written.`,
        );
    },
);

// PRIV-02
Then(
    "the headings are proposed wording; the topics and their order are the design's",
    async ({ page }) => {
        await expect(page.getByRole("main").getByRole("heading", { level: 2 })).toHaveCount(11);
        await expect(page.getByRole("main").getByRole("region")).toHaveCount(11);
    },
);

// PRIV-03
When(
    "the user looks for the controller details, the lawful basis, the retention wording and the rights wording",
    async ({ page }) => {
        await expect(page.locator("[data-placeholder]").first()).toBeVisible();
    },
);

Then(/^each of them reads exactly "([^"]+)", except that .+$/, async ({ page }, text: string) => {
    for (const [name, count] of Object.entries(PLACEHOLDERS_PER_SECTION)) {
        const boxes = privSection(page, name).locator("[data-placeholder]:not([data-draft])");
        await expect(boxes, name).toHaveCount(count);
        for (const box of await boxes.all()) await expect(box, name).toHaveText(text);
    }
});

Then(/^each is shown in a visibly different style from finished text .+$/, async ({ page }) => {
    const boxes = page.getByRole("main").locator("[data-placeholder]");
    expect(await boxes.count()).toBeGreaterThan(0);
    for (const box of await boxes.all()) {
        await expect(box).toBeVisible();
        const style = await box.evaluate((el) => {
            const css = getComputedStyle(el);
            const body = getComputedStyle(
                el.closest("section")!.querySelector("h2 ~ p:not([data-placeholder])") ??
                    document.body,
            );
            const boxCss = getComputedStyle(el.parentElement!);
            return {
                border: boxCss.borderTopStyle,
                hatched: boxCss.backgroundImage.includes("gradient"),
                // Mono label and text against the page's body font.
                monoFont: css.fontFamily !== body.fontFamily,
                labelFont: getComputedStyle(
                    el.parentElement!.querySelector("[data-placeholder-label]")!,
                ).fontFamily,
                bodyFont: body.fontFamily,
            };
        });
        expect(style.border).toBe("dashed");
        expect(style.hatched).toBe(true);
        expect(style.monoFont).toBe(true);
        expect(style.labelFont).not.toBe(style.bodyFont);
    }
});

// PRIV-04
Then(/^it says what Vestagraph is in one line \(the same facts as HOW-03\)$/, async ({ page }) => {
    await expectSentences(page, "Who we are", [
        "Vestagraph shows facts about an area in England, each with where it came from and its date.",
        "You do not need an account to check an area.",
    ]);
});

Then(
    /^it names the controller as ([^,]+), a private individual \(0063 point 6, 0065\)$/,
    async ({ page }, name: string) => {
        await expectSentences(page, "Who we are", [
            `The controller is ${name}, a private individual.`,
        ]);
    },
);

Then(
    /^it gives (\S+@\S+) as the contact \(0063 point 6, 0065; Article 13\(1\)\(a\)\)$/,
    async ({ page }, email: string) => {
        const body = privSection(page, "Who we are");
        await expectSentences(page, "Who we are", [`You can contact the controller at ${email}.`]);
        await expect(body.getByRole("link", { name: email, exact: true })).toHaveAttribute(
            "href",
            `mailto:${email}`,
        );
    },
);

Then(/^it names no company and no postal address \(none is decided\)$/, async ({ page }) => {
    const text = await sectionText(page, "Who we are");
    expect(text).not.toMatch(/\b(?:company|limited|ltd|plc|street|road|lane|avenue)\b/i);
    expect(text).not.toMatch(/\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b/);
});

// PRIV-05
const COLLECT = "What we collect and what we never collect";

Then(
    /^it says that the postcode you type is only used to show your result, .+$/,
    async ({ page }) => {
        await expectSentences(page, COLLECT, [
            "The postcode you type is only used to show your result.",
            "It travels in the part of the link after the “#” or in the body of a request, never in a query string or an address that reaches a log.",
        ]);
    },
);

Then(/^it says searches are not kept against you \(0014\)$/, async ({ page }) => {
    await expectSentences(page, COLLECT, ["Searches are not kept against you."]);
});

Then(
    /^it says that when you visit, Cloudflare and our server receive your IP address and browser details, and points to "([^"]+)" \(0069 assessment 1\)$/,
    async ({ page }, hosting: string) => {
        await expectSentences(page, COLLECT, [
            `When you visit, Cloudflare and our server receive your IP address and browser details. “${hosting}” says what each keeps.`,
        ]);
    },
);

Then(
    /^it says IP addresses are dropped or anonymised before our own logs are written \(0014; .+\), so Cloudflare's own records are not claimed to be covered$/,
    async ({ page }) => {
        await expectSentences(page, COLLECT, [
            "IP addresses are dropped or anonymised before our own logs are written.",
        ]);
    },
);

Then(
    /^it points to (".+") for why, on what basis and for how long \(PRIV-22\), with no placeholder$/,
    async ({ page }, list: string) => {
        const names = [...list.matchAll(/"([^"]+)"/g)].map((match) => `“${match[1]}”`);
        const last = names.pop();
        await expectSentences(page, COLLECT, [
            `Why we handle each thing, on what basis and for how long is in ${names.join(", ")} and ${last}.`,
        ]);
        await expect(privSection(page, COLLECT).locator("[data-placeholder]")).toHaveCount(0);
    },
);

// PRIV-06
const DEVICE = "Remembering things on your device";

Then(
    /^it names "([^"]+)", which is off until you press "([^"]+)", and says nothing is stored before then \(RECENT-01, RECENT-02; 0014\)$/,
    async ({ page }, name: string, turnOn: string) => {
        await expectSentences(page, DEVICE, [
            `There is one choice: “${name}”. It is off until you press “${turnOn}”, and nothing is stored before then.`,
        ]);
    },
);

Then(
    /^it says that when it is on your browser keeps the last 5 postcodes you check, .+ \(RECENT-05, RECENT-11; .+\)$/,
    async ({ page }) => {
        await expectSentences(page, DEVICE, [
            "When it is on, your browser keeps the last 5 postcodes you check, each with the date you checked it, in this browser’s storage. They are never sent to us. Anyone using this device can see them.",
        ]);
    },
);

Then(
    /^it says an entry is kept at most 12 months and older entries are dropped automatically, that "([^"]+)" deletes the list and leaves the setting on, and that "([^"]+)" deletes the list and the setting .+$/,
    async ({ page }, clear: string, turnOff: string) => {
        await expectSentences(page, DEVICE, [
            "An entry is kept at most 12 months, and older entries are dropped automatically.",
            `“${clear}” deletes the list and leaves the setting on. “${turnOff}” deletes the list and the setting.`,
        ]);
    },
);

Then(
    /^it says why and on what basis: to let you open a postcode again without typing it, and that storing the list on your device needs your consent under .+$/,
    async ({ page }) => {
        await expectSentences(page, DEVICE, [
            "Why, and on what basis. To let you open a postcode again without typing it. Storing the list on your device needs your consent under the Privacy and Electronic Communications Regulations (PECR). Pressing “Turn on” gives it, and “Turn off” withdraws it.",
        ]);
        await expect(privSection(page, DEVICE).locator("[data-placeholder]")).toHaveCount(0);
    },
);

Then(
    /^it names no other thing stored on your device: no cookie, and no choice for councils or priorities .+$/,
    async ({ page }) => {
        const text = await sectionText(page, DEVICE);
        expect(text).not.toMatch(
            /cookie|local storage|session storage|theme|text size|council|priorit/i,
        );
        expect([...text.matchAll(/“Remember [^”]+”/g)]).toHaveLength(1);
    },
);

// PRIV-07
const REPORT = "Report a problem counts";

Then(
    /^it says a chosen reason \("Wrong", "Out of date" or "Missing something"\) adds one to that day's count .+ \(FE-74; BE-50\)$/,
    async ({ page }) => {
        await expectSentences(page, REPORT, [
            "When you choose a reason (“Wrong”, “Out of date” or “Missing something”) for a fact, we add one to that day’s count for the fact’s source and topic, the council where our data holds one, and the reason. There is no free text.",
        ]);
    },
);

Then(
    /^it says the postcode, any client key and your IP address are never stored, that the counts hold no row for each report and no time finer than the day, and that each of a report's two requests writes only the log line .+$/,
    async ({ page }) => {
        await expectSentences(page, REPORT, [
            "The postcode, any client key and your IP address are never stored. The counts hold no row for each report and no time finer than the day.",
            "Sending a report makes two requests to our app: one for the bot check and one with the report. Each writes the log line that every request to our app writes: the method, the route, the status, the time, how long it took and a random request number. These lines hold no IP address and none of the report.",
        ]);
    },
);

Then(
    /^it says the counts are kept in the server's memory and are lost when it restarts until our database exists, then kept 90 days, .+$/,
    async ({ page }) => {
        await expectSentences(page, REPORT, [
            "Until our database exists, the counts are kept only in the server’s memory and are lost when it restarts. Once they are in a database, they are kept 90 days.",
            "A finished day’s counts are also written to our app’s log, which is kept by size, not by date.",
            "The counts are used only by us to see what needs checking and are never published.",
        ]);
    },
);

Then(
    /^it says the counts are not personal data once counted, and why and on what basis: .+, with no placeholder$/,
    async ({ page }) => {
        await expectSentences(page, REPORT, [
            "Counts are not personal data once they are counted.",
            "Why, and on what basis. To find facts that may be wrong, out of date or missing, so they can be checked. Receiving a report is on legitimate interests.",
        ]);
        await expect(privSection(page, REPORT).locator("[data-placeholder]")).toHaveCount(0);
        // The record ID is always empty today (#349), and the chat is not live (SE-13).
        expect(await sectionText(page, REPORT)).not.toMatch(/record ID|chat/i);
    },
);

// PRIV-08
const BOT = "The bot check";

Then(
    /^it says that when you report a problem your device works out an ALTCHA proof of work, .+ \(0063 point 4; BE-42; BE-50; REPORT-13; 0069 assessment 1\)$/,
    async ({ page }) => {
        await expectSentences(page, BOT, [
            "When you report a problem, your device works out an ALTCHA proof of work: a small calculation that makes it costly for a program to send many reports. Our own server sets and checks it, so no outside bot-check service is used. Like every request, it passes through Cloudflare, described in “Hosting and security”.",
        ]);
    },
);

Then(
    /^it says the check sets no cookies and stores nothing on your device \(0063; REPORT-16\)$/,
    async ({ page }) => {
        await expectSentences(page, BOT, [
            "The bot check sets no cookies and stores nothing on your device.",
        ]);
    },
);

Then(
    /^it says the site accepts at most 60 reports an hour in total, .+ \(0069 assessment 3; BE-50; #484; report_store.py OverallCap\)$/,
    async ({ page }) => {
        await expectSentences(page, BOT, [
            "The site accepts at most 60 reports an hour in total. This is a starting value and may change. To keep to it, our server keeps the time of each report that passes the bot check for one hour, in its memory only, with nothing else about the report. Cloudflare’s limit on requests from one IP address, described in “Rate limits”, applies as well.",
        ]);
    },
);

Then(
    /^it says our server keeps each proof it has accepted until the proof expires so the same proof is not accepted twice, .+$/,
    async ({ page }) => {
        await expectSentences(page, BOT, [
            "Our server keeps each proof it accepts until the proof expires, so the same proof is not accepted twice. This list is kept only in the server’s memory and is lost when it restarts.",
        ]);
    },
);

Then(
    /^it says why and on what basis \(to stop one actor flooding the counts, on legitimate interests\) and how long \(each used proof until it expires, and the time of each report for one hour\), with no placeholder \(0069 assessment 3\)$/,
    async ({ page }) => {
        await expectSentences(page, BOT, [
            "Why, and on what basis. To stop one actor flooding the counts. This is on legitimate interests.",
            "How long we keep it. Each used proof is kept in the server’s memory until it expires, and the time of each report for one hour.",
        ]);
        await expect(privSection(page, BOT).locator("[data-placeholder]")).toHaveCount(0);
        expect(await sectionText(page, BOT)).not.toMatch(/chat|record ID/i);
    },
);

// PRIV-09
const RATE = "Rate limits";

Then(
    /^it says Cloudflare limits how many requests one IP address can send to our API, 60 requests in 10 seconds, .+$/,
    async ({ page }) => {
        await expectSentences(page, RATE, [
            "Cloudflare limits how many requests one IP address can send to our API: 60 requests in 10 seconds. These are starting values and may change.",
        ]);
    },
);

Then(/^it says an IP address can be personal data \(0014\)$/, async ({ page }) => {
    await expectSentences(page, RATE, ["An IP address can be personal data."]);
});

Then(
    /^it says why and on what basis \(to block abuse and keep the site available and secure; .+\) and for how long \(we keep no count ourselves; .+\), with no placeholder$/,
    async ({ page }) => {
        await expectSentences(page, RATE, [
            "Why, and on what basis. To block abuse and keep the site available and secure. This is on legitimate interests.",
            "How long we keep it. We keep no count ourselves. Cloudflare’s own records are described in “Hosting and security”.",
        ]);
        await expect(privSection(page, RATE).locator("[data-placeholder]")).toHaveCount(0);
    },
);

Then(
    /^it describes no limit for the chat, ChatGPT or Claude, the energy certificate lookup or Report a problem \(SE-13\)$/,
    async ({ page }) => {
        expect(await sectionText(page, RATE)).not.toMatch(
            /chat|ChatGPT|Claude|energy|certificate|report/i,
        );
    },
);

// PRIV-10
const LINKS = "Links to other sites";

Then(
    /^it says one link on a result carries the postcode to another site, "([^"]+)", that Google will see this postcode, and that nothing is sent until you choose the link .+$/,
    async ({ page }, link: string) => {
        await expectSentences(page, LINKS, [
            `One link on a result carries your postcode to another site: “${link}”. Google will see this postcode. Nothing is sent until you choose the link.`,
        ]);
    },
);

Then(
    /^it says the other links on a result, such as those to GOV\.UK, Ofcom and UKradon, open another site and carry no postcode, .+$/,
    async ({ page }) => {
        await expectSentences(page, LINKS, [
            "The other links on a result, such as those to GOV.UK, Ofcom and UKradon, open another site and carry no postcode. That site sees your visit once you follow the link.",
        ]);
    },
);

Then(
    /^it says every link opens in a new tab with no referrer, that the other site's own privacy notice applies .+$/,
    async ({ page }) => {
        await expectSentences(page, LINKS, [
            "Every link opens in a new tab with no referrer, so the other site is not told which page you came from. The other site’s own privacy notice applies to what it receives. The links never pass through our logs.",
        ]);
    },
);

Then(
    /^it links "([^"]+)" \(PRIV-15\) and names no satellite link, because none is built$/,
    async ({ page }, name: string) => {
        await expect(
            privSection(page, LINKS).getByRole("link", { name, exact: true }),
        ).toHaveAttribute("href", "/about-the-data");
        expect(await sectionText(page, LINKS)).not.toMatch(/satellite/i);
    },
);

// PRIV-11
const HOSTS = "Using Vestagraph in ChatGPT or Claude";

Then(
    /^it says your own ChatGPT or Claude does the AI work under its own terms, and Vestagraph's server only returns sourced facts \(0056\)$/,
    async ({ page }) => {
        await expectSentences(page, HOSTS, [
            "Your own ChatGPT or Claude does the AI work under its own terms, and Vestagraph’s server only returns sourced facts.",
        ]);
    },
);

Then(
    /^it says ChatGPT may send, with a tool call, an anonymised user ID .+ \(0057\)$/,
    async ({ page }) => {
        await expectSentences(page, HOSTS, [
            "ChatGPT may send, with a tool call, an anonymised user ID and conversation ID, an anonymised organisation ID when there is one, a rough location, a device hint and your language. We do not ask for these. Claude sends nothing documented beyond the question’s details.",
        ]);
    },
);

Then(/^it says we keep none of it, count calls per day by tool, .+ \(0057\)$/, async ({ page }) => {
    await expectSentences(page, HOSTS, [
        "We keep none of it. We count calls per day by tool, host, outcome, city, region, country and language, and never keep what you asked. Any daily total below 10 is shown as “fewer than 10”. The totals have no end date.",
    ]);
});

Then(
    /^the section carries a visible line that its wording is a draft to be confirmed before launch, .+ \(proposed wording: "([^"]+)"\)$/,
    async ({ page }, draft: string) => {
        const line = privSection(page, HOSTS).locator("[data-placeholder][data-draft]");
        await expect(line).toHaveText(draft);
        await expect(line).toBeVisible();
    },
);

Then(
    /^the lawful basis and the retention wording around the totals read exactly "([^"]+)" .+$/,
    async ({ page }, text: string) => {
        await expectBoxes(page, HOSTS, text, [
            "Placeholder · lawful basis and retention wording around the totals",
        ]);
    },
);

// PRIV-12
const ENERGY = "Energy certificate numbers";

Then(
    /^it says that when you enter a certificate number, we send the number to the government's energy certificate register .+$/,
    async ({ page }) => {
        await expectSentences(page, ENERGY, [
            "When you enter a certificate number, we send the number to the government’s energy certificate register to fetch that certificate. The number is never logged and never stored.",
        ]);
    },
);

Then(
    /^it says the lookup limit is counted in memory by IP address and never by the certificate number \(DA-35\)$/,
    async ({ page }) => {
        await expectSentences(page, ENERGY, [
            "The lookup limit is counted in memory by IP address and never by the certificate number.",
        ]);
    },
);

Then(
    /^it says only the certificate's open building fields are shown, never the address or postcode fields \(DA-09\)$/,
    async ({ page }) => {
        await expectSentences(page, ENERGY, [
            "Only the certificate’s open building fields are shown, never the address or postcode fields.",
        ]);
    },
);

Then(/^the lawful basis reads exactly "([^"]+)"$/, async ({ page }, text: string) => {
    await expectBoxes(page, ENERGY, text, ["Placeholder · lawful basis"]);
});

// PRIV-13, PRIV-20, PRIV-21
const CHAT = "The chat";

Then(
    /^it says there is no sign-in in the pilot: no account, saved area or chat history is kept, and the chat works without one \(0063 point 2\)$/,
    async ({ page }) => {
        await expectSentences(page, CHAT, [
            "There is no sign-in in the pilot. No account, saved area or chat history is kept, and the chat works without one.",
        ]);
    },
);

Then(
    /^it says your messages, including any health or similar details you type, go to Anthropic, .+$/,
    async ({ page }) => {
        await expectSentences(page, CHAT, [
            "Your messages, including any health or similar details you type, go to Anthropic. Anthropic processes them in the US or “global”, deletes them within 30 days, and keeps content its systems flag for up to 2 years. The safeguard for the transfer is the UK Addendum to Anthropic’s data processing agreement.",
        ]);
    },
);

Then(
    /^it says the words of real chats are kept 14 days in our own Neon database \(London\), .+$/,
    async ({ page }) => {
        await expectSentences(page, CHAT, [
            "The words of real chats are kept 14 days in our own Neon database (London), with the identifier filter and the consent receipt, then deleted. They are gone from Neon’s 7-day history a week later.",
        ]);
    },
);

Then(
    /^it says traces without the words go to LangSmith \(LangChain\) in its EU region \(the Netherlands\), .+$/,
    async ({ page }) => {
        await expectSentences(page, CHAT, [
            "Traces without the words go to LangSmith (LangChain) in its EU region (the Netherlands), as a processor of trace data only.",
        ]);
    },
);

Then(
    /^it says the IP address is used in memory for the day's count of 15 messages and is never stored \(0063 point 3\)$/,
    async ({ page }) => {
        await expectSentences(page, CHAT, [
            "The IP address is used in memory for the day’s count of 15 messages and is never stored.",
        ]);
    },
);

Then(
    /^it says special category details, such as health details, are handled only on your explicit consent, given when you tap "([^"]+)" .+$/,
    async ({ page }, tap: string) => {
        await expectSentences(page, CHAT, [
            `Special category details, such as health details, are handled only on your explicit consent, given when you tap “${tap}”.`,
        ]);
    },
);

Then(
    /^it says the chat sets no cookies and stores nothing on your device \(0063\)$/,
    async ({ page }) => {
        await expectSentences(page, CHAT, [
            "The chat sets no cookies and stores nothing on your device.",
        ]);
    },
);

Then(
    /^it says the AI model that writes chat answers may not use your chats for training .+$/,
    async ({ page }) => {
        await expectSentences(page, CHAT, [
            "The AI model that writes chat answers may not use your chats for training.",
        ]);
    },
);

Then(
    /^for each processing it says its purpose and its lawful basis \(Article 13\(1\)\(c\)\): .+$/,
    async ({ page }) => {
        await expectSentences(page, CHAT, [
            "Answering your questions, and the day’s limit and bot check, are on legitimate interests.",
            "Keeping chat words 14 days to fix problems is on legitimate interests.",
            "Special category details such as health details are on your explicit consent.",
            "Answering privacy requests is on legal obligation.",
        ]);
    },
);

Then(
    /^it says anonymous daily counts are not personal data \(0063 point 9\)$/,
    async ({ page }) => {
        await expectSentences(page, CHAT, ["Anonymous daily counts are not personal data."]);
    },
);

Then(
    /^no lawful basis is stated for a processing that no record decides \(rule 1\)$/,
    async ({ page }) => {
        // The three lawful bases are stated only where a record decides them, in "The chat" (rule 1).
        const outside = (
            await page
                .getByRole("main")
                .getByRole("region")
                .evaluateAll((sections) =>
                    sections
                        .filter((el) => el.querySelector("h2")?.textContent !== "The chat")
                        .map((el) => (el as HTMLElement).innerText),
                )
        ).join(" ");
        expect(outside).not.toMatch(/legitimate interests|legal obligation|explicit consent/i);
        const text = await sectionText(page, CHAT);
        expect([
            ...text.matchAll(/legitimate interests|legal obligation|explicit consent/g),
        ]).toHaveLength(5);
        await expect(privSection(page, CHAT).locator("[data-placeholder]")).toHaveCount(0);
    },
);

Then(/^it states each keeping period \(Article 13\(2\)\(a\)\): .+$/, async ({ page }) => {
    await expectSentences(page, CHAT, [
        "Anthropic deletes within 30 days and keeps flagged content up to 2 years.",
        "Our Neon table keeps the words 14 days and Neon’s history 7 days more.",
        "LangSmith keeps its traces, which have no words, 14 days.",
        "The IP address is not kept.",
    ]);
});

Then(
    /^it names no period that no record decides \(rule 1\), and gives no keeping period for the chat's daily totals .+$/,
    async ({ page }) => {
        const text = await sectionText(page, CHAT);
        const periods = [...text.matchAll(/\b\d+[- ](?:days?|years?|months?)\b|\bweek\b/gi)].map(
            (m) => m[0],
        );
        // Only the decided periods are named: 30 days, 2 years, 14 days, 7-day / 7 days, a week.
        for (const period of periods)
            expect(period).toMatch(/^(?:30 days|2 years|14 days|7[- ]days?|week)$/i);
        expect(text).not.toMatch(/daily (?:counts|totals)[^.]*\b(?:kept|keep)\b/i);
    },
);

// PRIV-14
Then(
    /^"Contact" gives (\S+@\S+), the same contact as "Who we are" \(PRIV-04\)$/,
    async ({ page }, email: string) => {
        await expectSentences(page, "Contact", [`You can contact us at ${email}.`]);
        await expect(
            privSection(page, "Contact").getByRole("link", { name: email, exact: true }),
        ).toHaveAttribute("href", `mailto:${email}`);
        await expect(
            privSection(page, "Who we are").getByRole("link", { name: email }),
        ).toBeVisible();
    },
);

Then(
    /^"Your rights" says you can ask for a copy of the data we hold about you, to have it corrected or erased, .+ \(Article 13\(2\)\(b\); Article 12\(3\); 0069, rights that follow; 0063 design section 7\)$/,
    async ({ page }) => {
        await expectSentences(page, "Your rights", [
            "You can ask for a copy of the data we hold about you, to have it corrected or erased, or to have its use restricted. We answer without undue delay and at the latest within one month. If a request is complex, the law may let us take longer, and we would tell you.",
        ]);
    },
);

Then(
    /^the right to object is in a paragraph of its own, led by "([^"]+)", apart from the other rights, .+ \(Article 21\(4\); .+\)$/,
    async ({ page }, lead: string) => {
        // Article 21(4): presented clearly and separately from any other information. The lead opens a paragraph that holds only this right.
        const paragraph = privSection(page, "Your rights")
            .locator("p", { has: page.locator("strong", { hasText: lead }) })
            .first();
        await expect(paragraph.locator("strong")).toHaveText(lead);
        const text = ((await paragraph.innerText()) as string).replace(/\s+/g, " ");
        expect(text).toBe(
            `${lead} You can object to our use of your data, because we use it on legitimate interests. We will stop unless we can show compelling legitimate grounds that override your interests, rights and freedoms, or the use is for legal claims. To object, email privacy@vestagraph.co.uk.`,
        );
        // The other rights are not in that paragraph.
        expect(text).not.toMatch(/erased|restricted|copy of the data/);
    },
);

Then(
    /^it says we hold almost nothing that identifies you, so we act on a request when you give enough to find your data .+$/,
    async ({ page }) => {
        await expectSentences(page, "Your rights", [
            "We hold almost nothing that identifies you, so we act on a request when you give enough to find your data.",
        ]);
    },
);

Then(
    /^it says we do not use your data for profiling \(0069 assessment 1: .+\)$/,
    async ({ page }) => {
        await expectSentences(page, "Your rights", ["We do not use your data for profiling."]);
    },
);

Then(
    /^it says you have the right to complain to the ICO and links "([^"]+)" to (https:\S+) \(founder copy review.*\)$/,
    async ({ page }, label: string, url: string) => {
        await expectSentences(page, "Your rights", [
            "You have the right to complain to the ICO, using",
        ]);
        await expect(
            privSection(page, "Your rights").getByRole("link", { name: label, exact: true }),
        ).toHaveAttribute("href", url);
    },
);

Then(
    /^it says you can withdraw your consent to "([^"]+)" at any time by pressing "([^"]+)", which deletes the list .+$/,
    async ({ page }, name: string, turnOff: string) => {
        await expectSentences(page, "Your rights", [
            `You can withdraw your consent to “${name}” at any time by pressing “${turnOff}”, which deletes the list.`,
        ]);
    },
);

Then(/^it has no placeholder for the other rights$/, async ({ page }) => {
    await expect(privSection(page, "Your rights").locator("[data-placeholder]")).toHaveCount(0);
});

// PRIV-15
Then(
    /^the section on links to other sites links "([^"]+)", and "([^"]+)" is in the footer of every page \(LAND-25\)$/,
    async ({ page }, data: string, notice: string) => {
        // The scenario's When chose "← Back to Vestagraph", so the privacy page is opened again here.
        await page.goto(PRIVACY);
        await openSection(page, LINKS);
        await expect(
            privSection(page, LINKS).getByRole("link", { name: data, exact: true }),
        ).toHaveAttribute("href", "/about-the-data");
        for (const path of ["/", PRIVACY]) {
            await page.goto(path);
            await expect(
                page.getByRole("contentinfo").getByRole("link", { name: notice, exact: true }),
            ).toHaveAttribute("href", PRIVACY);
        }
    },
);

// PRIV-16
Given(
    /^the user has opened "Privacy notice" on a phone \(390 px wide\) and on desktop$/,
    async ({ page }) => {
        await page.goto(PRIVACY);
        expect([390, 1440]).toContain(page.viewportSize()?.width ?? 0);
        // Every row open, so the keyboard pass reaches the links inside sections 03 to 09 too (#605). Opened by script, not by a click,
        // so the keyboard pass still starts from the top of the page (a click moves the starting point to the clicked summary).
        await page.evaluate(() => {
            for (const details of document.querySelectorAll("main details"))
                details.setAttribute("open", "");
        });
        await expect(page.locator("main details:not([open])")).toHaveCount(0);
    },
);

Then(
    /^every link can be reached and used in reading order, each at least 44 px tall, with the focus visible, and nothing scrolls sideways at 390 px$/,
    async ({ page }) => {
        const stops = keyboardStops.get(page) ?? [];
        const reached = stops
            .filter((stop) => stop.startsWith("A|"))
            .map((stop) => stop.split("|")[1]);
        // Only the links that show: the contents' "Check an area" card is hidden below 1024 px (#593), and a hidden link is not a stop.
        const inMain = await page
            .getByRole("main")
            .getByRole("link")
            .evaluateAll((links) =>
                links
                    .filter((link) => link.checkVisibility())
                    .map((link) => link.getAttribute("href")),
            );
        expect(reached.filter((href) => href !== "outside-main")).toEqual(inMain);
        for (const stop of stops) expect(stop, "focus indicator").toContain("focus-visible");
        // On the Privacy notice the seven rows' summaries are stops too, in reading order (#605). The Accessibility statement (A11Y-08)
        // shares this step and has no rows.
        if (new URL(page.url()).pathname === PRIVACY) {
            expect(
                stops
                    .filter((stop) => stop.startsWith("SUMMARY|"))
                    .map((stop) => stop.split("|")[1]),
            ).toEqual(
                await page
                    .getByRole("main")
                    .locator("summary h2")
                    .evaluateAll((headings) => headings.map((h) => h.textContent)),
            );
            await expect(page.getByRole("main").locator("summary")).toHaveCount(7);
        }
        // A link inside a sentence is exempt (WCAG 2.2 SC 2.5.8, inline targets); standalone links are 44 px tall.
        for (const control of await page
            .getByRole("main")
            .locator("a[href]:not(p a), button")
            .filter({ visible: true })
            .all()) {
            const box = await control.boundingBox();
            expect(box?.height ?? 0, await control.innerText()).toBeGreaterThanOrEqual(44);
        }
        expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        ).toBe(true);
    },
);

Then(
    /^a placeholder box is read by a screen reader as text, with its words "([^"]+)" and not hidden behind a style$/,
    async ({ page }, text: string) => {
        const boxes = page.getByRole("main").locator("[data-placeholder]:not([data-draft])");
        expect(await boxes.count()).toBeGreaterThan(0);
        for (const box of await boxes.all()) {
            await expect(box).toHaveText(text);
            await expect(box).not.toHaveAttribute("aria-hidden", /.*/);
            expect(
                await box.evaluate((el) => {
                    const css = getComputedStyle(el);
                    return (
                        css.display !== "none" &&
                        css.visibility === "visible" &&
                        !el.querySelector("[aria-hidden]")
                    );
                }),
            ).toBe(true);
        }
    },
);

// PRIV-17
When('the user opens "Privacy notice"', async ({ page }) => {
    await page.goto(PRIVACY);
});

Then(
    /^the same sections and wording show in WCAG 2.2 AA contrast, and each placeholder is still visibly different from finished text$/,
    async ({ page }) => {
        // Every row open first, so sections 03 to 09 are compared too (#605); the reload closes them, so they are opened again.
        const read = async () => {
            await openAllRows(page);
            return (await page.getByRole("main").innerText()).replace(/\s+/g, " ");
        };
        const dark = await read();
        for (const box of await page.locator("[data-placeholder]").all()) {
            expect(
                await box.locator("xpath=..").evaluate((el) => getComputedStyle(el).borderTopStyle),
            ).toBe("dashed");
        }
        await page.emulateMedia({ colorScheme: "light" });
        await page.reload();
        expect(await read()).toBe(dark);
        // Contrast in both themes is checked by axe in pages.spec.ts (checkPage).
    },
);

// PRIV-18
const MAPS = "Maps";

Then(
    /^it says the map's background tiles come from OpenFreeMap, .+ \(0059\)$/,
    async ({ page }) => {
        await expectSentences(page, MAPS, [
            "The map’s background tiles come from OpenFreeMap, a map service run by a company other than us.",
            "On a larger screen, such as a laptop or desktop computer, the map loads with your result. On a phone or other small screen, it loads only when you choose “Show map”.",
            "When the map loads, your browser asks OpenFreeMap for the tiles for the area on screen, which is the area around the postcode you checked, so OpenFreeMap receives your IP address and that area, under its own policy.",
        ]);
    },
);

Then(
    /^it says OpenFreeMap says it uses no cookies, no keys and no accounts, and its privacy policy \(read 19 Nov 2026\) says .+ \(0059\)$/,
    async ({ page }) => {
        await expectSentences(page, MAPS, [
            "OpenFreeMap says it uses no cookies, no keys and no accounts. Its privacy policy (read 19 Nov 2026) says it does not store IP addresses in its access logs, that an error log may include the IP address and the address requested, that if it detects abuse or a security threat it may switch IP logging on for up to 30 days to investigate, and that server logs are deleted after 7 days (after at most 30 days for a security incident).",
        ]);
    },
);

Then(
    /^it says OpenFreeMap's policy says it may use Cloudflare as a CDN, .+ \(0059\)$/,
    async ({ page }) => {
        await expectSentences(page, MAPS, [
            "OpenFreeMap’s policy says it may use Cloudflare as a CDN, and that Cloudflare may collect certain information under its own privacy policy.",
        ]);
    },
);

Then(
    /^our own lawful basis and retention wording read exactly "([^"]+)" .+$/,
    async ({ page }, text: string) => {
        await expectBoxes(page, MAPS, text, [
            "Placeholder · our own lawful basis and retention wording",
        ]);
    },
);

Then(/^it says that if the map cannot load, the facts still show \(MAP-27\)$/, async ({ page }) => {
    await expectSentences(page, MAPS, ["If the map cannot load, the facts still show."]);
});

// PRIV-19
const HOSTING = "Hosting and security";

When(
    /^the user reads "Hosting and security", which sits after "Links to other sites" \(PRIV-02\)$/,
    async ({ page }) => {
        const names = await page
            .getByRole("main")
            .getByRole("heading", { level: 2 })
            .allInnerTexts();
        expect(names.indexOf(HOSTING)).toBe(names.indexOf("Links to other sites") + 1);
    },
);

Then(
    /^it opens with a line that the services below take part when you visit, .+ and it names Cloudflare as the proxy for every request: .+ \(0046 note; 0060; 0069 assessment 1; Cloudflare customer DPA version 6\.4\)$/,
    async ({ page }) => {
        await expectSentences(page, HOSTING, [
            "These services take part when you visit:",
            "Cloudflare proxies every request to Vestagraph. It keeps its own request analytics, which hold IP addresses and no postcodes, for about 31 days. We never export or copy them. Cloudflare is a US company. Its customer data processing agreement relies on the UK extension to the EU-US Data Privacy Framework and, for UK data otherwise, on the EU standard clauses with the ICO’s UK Addendum.",
        ]);
    },
);

Then(
    /^it names DigitalOcean as the runner of our server in London, .+ \(0068\)$/,
    async ({ page }) => {
        await expectSentences(page, HOSTING, [
            "DigitalOcean runs our server in London. It is a US company. Its data processing agreement relies on the Data Privacy Framework’s UK Extension, then a UK addendum. It does not promise to keep data in London.",
        ]);
    },
);

Then(
    /^it names Caddy, the web server in front of the app, which keeps no access log for Vestagraph .+ \(infrastructure decision D4\)$/,
    async ({ page }) => {
        await expectSentences(page, HOSTING, [
            "Caddy, the web server in front of our app, keeps no access log for Vestagraph. Your IP address, the web address you asked for and the request headers are removed from its error entries.",
        ]);
    },
);

Then(
    /^it says the app never receives the IP address, because Caddy removes it first, .+ \(infrastructure decision D9; 0014\)$/,
    async ({ page }) => {
        await expectSentences(page, HOSTING, [
            "Our app never receives your IP address, because Caddy removes it first. Its logs hold no postcode and no IP address.",
        ]);
    },
);

Then(
    /^it says why and on what basis \(to deliver the pages and keep the site available and secure; .+\) and for how long \(Cloudflare about 31 days; .+\), with no placeholder$/,
    async ({ page }) => {
        await expectSentences(page, HOSTING, [
            "Why, and on what basis. To deliver the pages and keep the site available and secure. This is on legitimate interests.",
            "How long it is kept. Cloudflare keeps its analytics for about 31 days. Our app’s containers keep their logs by size, not by date: 3 files of 10 MB each, and the oldest lines are overwritten. Those logs hold no IP address or postcode. Caddy’s own error log holds no IP address, web address or headers and has no size limit yet.",
        ]);
        await expect(privSection(page, HOSTING).locator("[data-placeholder]")).toHaveCount(0);
    },
);

Then(
    /^it names no Neon, no chat service and no service that is not live \(SE-13\)$/,
    async ({ page }) => {
        expect(await sectionText(page, HOSTING)).not.toMatch(
            /Neon|LangSmith|Anthropic|OpenFreeMap|chat/i,
        );
    },
);

// PRIV-22 to PRIV-25 (SE-13, decision 0069)
const AREA = "Checking an area";

Then(
    /^it says the postcode you type travels after the "#" of the link and in the body of the request our server answers, .+ \(0014; 0069 assessment 2\)$/,
    async ({ page }) => {
        await expectSentences(page, AREA, [
            "When you check an area, the postcode you type travels after the “#” of the link and in the body of the request our server answers. It is used only to give you the result, and it is never stored or logged.",
        ]);
    },
);

Then(
    /^it says the sample postcodes \((.+)\) and "([^"]+)" use data inside the page and send nothing \(FE-105\)$/,
    async ({ page }, postcodes: string, trySample: string) => {
        await expectSentences(page, AREA, [
            `The sample postcodes (${postcodes}) and “${trySample}” use data inside the page and send nothing.`,
        ]);
    },
);

Then(
    /^it says that when you open or copy the address of a result, the postcode is after the "#", which your browser does not send to a server \(SHARE-06: .+\)$/,
    async ({ page }) => {
        await expectSentences(page, AREA, [
            "When you open or copy the address of a result, the postcode is after the “#”, which your browser does not send to a server.",
        ]);
    },
);

Then(
    /^it says you do not have to type a postcode, and can try the sample postcodes instead \(Article 13\(2\)\(e\); FE-105\); .+$/,
    async ({ page }) => {
        await expectSentences(page, AREA, [
            "You do not have to type a postcode: you can try the sample postcodes instead.",
        ]);
        // No statutory or contractual requirement is stated: no record decides one.
        expect(await sectionText(page, AREA)).not.toMatch(/required|requirement|obliged|contract/i);
    },
);

// PRIV-23 to PRIV-25 read several sections at once.
When(/^the user reads "([^"]+)", (".+)$/, async ({ page }, first: string, rest: string) => {
    const names = [first, ...[...rest.matchAll(/"([^"]+)"/g)].map((match) => match[1] as string)];
    for (const name of names) {
        await expect(privSection(page, name)).toBeVisible();
        await openSection(page, name);
    }
});

Then(
    /^each has a "([^"]+)" line naming its purpose and its lawful basis \(Article 13\(1\)\(c\)\): .+$/,
    async ({ page }, lead: string) => {
        const expected: Record<string, string> = {
            "Checking an area": `${lead} To give you the result you asked for. This is on legitimate interests.`,
            "Rate limits": `${lead} To block abuse and keep the site available and secure. This is on legitimate interests.`,
            "Report a problem counts": `${lead} To find facts that may be wrong, out of date or missing, so they can be checked. Receiving a report is on legitimate interests.`,
            "The bot check": `${lead} To stop one actor flooding the counts. This is on legitimate interests.`,
            "Hosting and security": `${lead} To deliver the pages and keep the site available and secure. This is on legitimate interests.`,
            Contact: `${lead} Answering a privacy request is on legal obligation.`,
        };
        for (const [name, sentence] of Object.entries(expected))
            await expectSentences(page, name, [sentence]);
    },
);

Then(/^no basis is stated that 0069 or 0063 does not decide \(rule 1\)$/, async ({ page }) => {
    // Only the bases the two records decide appear.
    const text = (await page.getByRole("main").innerText()).replace(/\s+/g, " ");
    const bases = [
        ...text.matchAll(
            /legitimate interests|legal obligation|contract|public task|vital interests/gi,
        ),
    ].map((match) => match[0].toLowerCase());
    expect(bases.length).toBeGreaterThan(0);
    for (const basis of bases) expect(basis).toMatch(/^(?:legitimate interests|legal obligation)$/);
});

// PRIV-24
Then(/^it gives (\S+@\S+) \(PRIV-14\)$/, async ({ page }, email: string) => {
    await expect(
        privSection(page, "Contact").getByRole("link", { name: email, exact: true }),
    ).toHaveAttribute("href", `mailto:${email}`);
});

Then(
    /^the sentence on the mail service that receives it and how long request emails are kept reads exactly "([^"]+)" in a box labelled "([^"]+)" \(SE-13, PRIV-25\)$/,
    async ({ page }, text: string, label: string) => {
        await expectBoxes(page, "Contact", text, [label]);
    },
);

Then(/^no other section of the notice has a placeholder \(PRIV-03\)$/, async ({ page }) => {
    await expect(page.getByRole("main").locator("[data-placeholder]")).toHaveCount(1);
    await expect(privSection(page, "Contact").locator("[data-placeholder]")).toHaveCount(1);
});

// PRIV-25
Then(
    /^"Checking an area" says nothing is kept, because the postcode is dropped when the answer is sent \(0069 assessment 2\)$/,
    async ({ page }) => {
        await expectSentences(page, AREA, [
            "How long we keep it. We do not keep it: the postcode is dropped when the answer is sent.",
        ]);
    },
);

Then(
    /^"Rate limits" says we keep no count ourselves, and points to "Hosting and security" for Cloudflare's own records$/,
    async ({ page }) => {
        await expectSentences(page, RATE, [
            "We keep no count ourselves. Cloudflare’s own records are described in “Hosting and security”.",
        ]);
    },
);

Then(
    /^"Hosting and security" gives Cloudflare's about 31 days and says our app containers' logs are overwritten by size, not by date, .+$/,
    async ({ page }) => {
        const text = await sectionText(page, HOSTING);
        expect(text).toContain("about 31 days");
        expect(text).toContain("by size, not by date: 3 files of 10 MB each");
        expect(text).toContain(
            "Caddy’s own error log holds no IP address, web address or headers and has no size limit yet.",
        );
        // Only the decided periods are named (rule 1): about 31 days, and the 3 files of 10 MB.
        const periods = [
            ...text.matchAll(/\b\d+[- ](?:days?|years?|months?|weeks?|hours?)\b/gi),
        ].map((match) => match[0]);
        for (const period of periods) expect(period).toBe("31 days");
    },
);

Then(
    /^"Report a problem counts" and "The bot check" give their keeping periods \(PRIV-07, PRIV-08\): .+$/,
    async ({ page }) => {
        await expectSentences(page, REPORT, [
            "How long we keep it. Until our database exists, the counts are kept only in the server’s memory and are lost when it restarts. Once they are in a database, they are kept 90 days.",
        ]);
        await expectSentences(page, BOT, [
            "How long we keep it. Each used proof is kept in the server’s memory until it expires, and the time of each report for one hour.",
        ]);
    },
);

Then(
    /^the keeping period of request emails is in the placeholder in "Contact" until the mailbox is set up \(PRIV-24\)$/,
    async ({ page }) => {
        await expect(privSection(page, "Contact").locator("[data-placeholder]")).toHaveCount(1);
    },
);

// Reading steps: the scenario's When only names the section(s); the Thens check its words. (The single-section step is in landing-sections.steps.ts.)
When(/^the user reads "([^"]+)" and "([^"]+)"$/, async ({ page }, a: string, b: string) => {
    for (const name of [a, b]) {
        await expect(privSection(page, name)).toBeVisible();
        await openSection(page, name);
    }
});

// ---- Accessibility statement (A11Y-01 to A11Y-09) ----

const ACCESSIBILITY = "/accessibility";
const mainText = async (page: Page): Promise<string> =>
    (await page.getByRole("main").innerText()).replace(/\s+/g, " ");

Given('the user has opened "Accessibility"', async ({ page }) => {
    await page.goto(ACCESSIBILITY);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
});

// A11Y-01
When('the user opens "Accessibility" from the footer', async ({ page }) => {
    await page
        .getByRole("contentinfo")
        .getByRole("link", { name: "Accessibility", exact: true })
        .click();
});

Then(
    /^it says the aim is to meet WCAG 2\.2 level AA and links the standard \(\[([^\]]+)\]\(([^)]+)\)\)$/,
    async ({ page }, name: string, href: string) => {
        expect(await mainText(page)).toMatch(/aim\b.*\bis to meet WCAG 2\.2 level AA/);
        // The link's accessible name is its visible name exactly, then ", opens in a new tab" (the browser puts a space before the comma).
        const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const link = page.getByRole("main").getByRole("link", {
            name: new RegExp(`^${escaped}\\s*, opens in a new tab$`),
        });
        await expect(link).toHaveAttribute("href", href);
        await expect(link).toContainText(name);
    },
);

Then(/^it says "aim" or "target", not that the aim is met$/, async ({ page }) => {
    const text = await mainText(page);
    expect(text).toMatch(/\b(aim|target)\b/);
    expect(text).not.toMatch(/\b(is met|are met|has been met|we meet|meets)\b/i);
});

// A11Y-02
When("the user reads the status", async ({ page }) => {
    await expect(page.getByRole("main")).toContainText("has not been tested yet");
});

Then(
    /^it says Vestagraph has not been tested yet, in the words "([^"]+)"$/,
    async ({ page }, words: string) => {
        expect(await mainText(page)).toContain(`Vestagraph ${words}`);
    },
);

// A11Y-03 and A11Y-05: the box reads exactly the text, labelled "Placeholder", and sits in its own section.
When("the user looks for the test results and known issues", async ({ page }) => {
    await expect(page.locator("[data-placeholder]").first()).toBeVisible();
});

Then(/^they read exactly "([^"]+)"$/, async ({ page }, text: string) => {
    await expectBoxes(page, "Test results and known issues", text, [
        "Placeholder · Test results and known issues",
    ]);
});

Then(
    /^the placeholder is shown plainly as a placeholder, not as finished text, and names no tool, date, score, result or issue \(rule 1\)$/,
    async ({ page }) => {
        const section = privSection(page, "Test results and known issues");
        expect(await section.innerText()).toMatch(
            /^Test results and known issues\s+PLACEHOLDER · TEST RESULTS AND KNOWN ISSUES\s+\S/,
        );
        const box = section.locator("[data-placeholder]");
        await expect(box).toHaveCount(1);
        expect(
            await box.locator("xpath=..").evaluate((el) => getComputedStyle(el).borderTopStyle),
        ).toBe("dashed");
        expect(await box.innerText()).not.toMatch(/\d/);
    },
);

// A11Y-04
Then(
    /^it never says the site "conforms", "complies", "is compliant", "is accessible to everyone" or "meets" WCAG, and states no conformance level as achieved$/,
    async ({ page }) => {
        const text = await mainText(page);
        expect(text).not.toMatch(
            /\b(conforms?|complies|complies with|is compliant|compliant|is accessible to everyone|meets|achieved|achieves)\b/i,
        );
        // The only conformance level named is the aim (A11Y-01), and every mention of it sits in the sentence that says "aim".
        for (const sentence of text.split(/(?<=\.)\s/).filter((s) => /level AA/.test(s)))
            expect(sentence).toMatch(/\baim\b/);
    },
);

// A11Y-05
When("the user looks for how to report an accessibility problem", async ({ page }) => {
    await expect(page.locator("[data-placeholder]").last()).toBeVisible();
});

Then(
    /^it reads exactly "([^"]+)", with no email address, form or phone number .+$/,
    async ({ page }, text: string) => {
        await expectBoxes(page, "Report an accessibility problem", text, ["Placeholder · Contact"]);
        const section = privSection(page, "Report an accessibility problem");
        await expect(section.locator("a, form, input, textarea, button")).toHaveCount(0);
        expect(await section.innerText()).not.toMatch(/@|\d{4}/);
    },
);

// A11Y-06
When("the user reads the page", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

Then(
    /^it names no regulator, no complaints procedure and no legal duty \(no record decides one; rule 1\)$/,
    async ({ page }) => {
        expect(await mainText(page)).not.toMatch(
            /\b(regulator|regulators|complain|complaint|complaints|enforcement|ombudsman|equality|law|laws|legal|legally|duty|duties|act|regulations?)\b/i,
        );
        // The standard's own link is the page's only link out; no other link leaves the site.
        const hrefs = await page
            .getByRole("main")
            .getByRole("link")
            .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
        expect(hrefs.filter((href) => href !== "/")).toEqual(["https://www.w3.org/TR/WCAG22/"]);
    },
);

// A11Y-07 (the When and "the landing page opens" are shared with HOW-12)
Then(/^"([^"]+)" is in the footer of every page \(HOWTO-31\)$/, async ({ page }, name: string) => {
    for (const path of ["/", ACCESSIBILITY, HOW, PRIVACY]) {
        await page.goto(path);
        await expect(
            page.getByRole("contentinfo").getByRole("link", { name, exact: true }),
        ).toHaveAttribute("href", ACCESSIBILITY);
    }
});

// A11Y-08 (the keyboard When and its Then are shared with HOW-13 and PRIV-16)
Given(
    /^the user has opened "Accessibility" on a phone \(390 px wide\) and on desktop$/,
    async ({ page }) => {
        await page.goto(ACCESSIBILITY);
        expect([390, 1440]).toContain(page.viewportSize()?.width ?? 0);
    },
);

// A11Y-09 (the dark theme Given is shared with HOW-14)
When('the user opens "Accessibility"', async ({ page }) => {
    await page.goto(ACCESSIBILITY);
});

Then(
    /^the same wording shows in WCAG 2\.2 AA contrast, and the placeholder is still visibly different from finished text$/,
    async ({ page }) => {
        const dark = await mainText(page);
        expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
            "rgb(13, 17, 23)",
        );
        const boxes = page.locator("[data-placeholder]");
        expect(await boxes.count()).toBeGreaterThan(0);
        for (const box of await boxes.all()) {
            expect(
                await box.locator("xpath=..").evaluate((el) => getComputedStyle(el).borderTopStyle),
            ).toBe("dashed");
        }
        await page.emulateMedia({ colorScheme: "light" });
        await page.reload();
        expect(await mainText(page)).toBe(dark);
        // Contrast in both themes is checked by axe in pages.spec.ts (checkPage).
    },
);
