import { readFileSync } from "node:fs";
import { expect, type Locator, type Page } from "@playwright/test";
import { Given, Then, When } from "../support/fixtures";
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
    expect(expected).toEqual(SECTION_NAMES);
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
            `Where the facts come from The facts come from named official and open sources. See ${name}.`,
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
    await expect(body).toContainText(
        "“Not yet covered” means we do not cover that place or that topic yet. Wales, Scotland and Northern Ireland are not covered yet. A topic can also be not covered for a place in England.",
    );
});

Then(
    "it says the source stamp on a fact shows where the fact came from, with a link to the source",
    async ({ page }) => {
        await expect(section(page, "What “Not known” and the source stamp mean")).toContainText(
            "The source stamp on a fact shows where the fact came from, with a link to the source.",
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
            "We only count reports for each fact to see what needs checking.",
        );
        await expect(body.getByRole("link", { name, exact: true })).toHaveAttribute(
            "href",
            "/privacy",
        );
    },
);

// HOW-10
When("the user reads the whole page", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 2 })).toHaveCount(7);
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
            return `${el.tagName}|${el.closest("main") ? (el.getAttribute("href") ?? "") : "outside-main"}|${visible ? "focus-visible" : "no-focus-style"}`;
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
        const inMain = await page
            .getByRole("main")
            .getByRole("link")
            .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
        // Reading order: the page's own links are reached in the order they appear.
        expect(reached.filter((href) => href !== "outside-main")).toEqual(inMain);
        for (const stop of stops) expect(stop, "focus indicator").toContain("focus-visible");
        // Standalone links and buttons (not inside a paragraph) are at least 44 px tall.
        for (const control of await page
            .getByRole("main")
            .locator("a[href]:not(p a), button")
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
