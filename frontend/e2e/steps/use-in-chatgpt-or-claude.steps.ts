import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page } from "@playwright/test";
import { Given, Then, When } from "../support/fixtures";
import {
    chooseApp,
    HOWTO_PATH,
    openDisclosure,
    openedPart,
    openPart,
    setOpenedPart,
    textOf,
} from "../support/howto";
import { expectNoVerdictWords } from "../support/verdict-words";

// Use in ChatGPT or Claude (docs/specs/pilot/use-in-chatgpt-or-claude.feature): HOWTO-01 to HOWTO-28, HOWTO-31, HOWTO-35 to HOWTO-37,
// HOWTO-38 and HOWTO-40, on the approved Papercraft Hero + Visual Stepboard design (#603). The expected sentences are the scenarios' own
// (each step's captured text), so the page is checked against the specification, not against itself. Shared steps used here: "the user is
// on the landing page" (common), "the user chooses …" (landing-search), "the landing page opens", "the user reads the whole page" and "the
// user works through the page by keyboard" (public-pages), "the user reads …" and "it reads …" (landing-sections, which opens this
// page's parts through support/howto.ts).

const DISCLOSURES = [
    "What Vestagraph shares",
    "What is kept (privacy)",
    "ChatGPT setting & plan notes",
] as const;

/** The part each "Then" reads: the one the last "When" opened (support/howto.ts keeps it). */
const part = openedPart;
const remember = (page: Page, name: string) => openPart(page, name);

/** The words of a sentence the scenario quotes, matched with any white space between them. */
const said = (text: string) => text.replace(/\s+/g, " ").trim();

async function expectSays(page: Page, partName: string, ...sentences: string[]) {
    const text = await textOf(await remember(page, partName));
    for (const sentence of sentences) expect(text, partName).toContain(said(sentence));
}

/** An outbound link by the name the specification gives it: it opens the maker's site in a new tab. */
async function expectOutboundLink(scope: Locator, name: string) {
    const link = scope.getByRole("link", {
        name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`),
    });
    await expect(link.first()).toBeVisible();
    await expect(link.first()).toHaveAttribute("href", /^https:\/\//);
    await expect(link.first()).toHaveAttribute("target", "_blank");
}

Given('the user has opened "Use in ChatGPT or Claude"', async ({ page }) => {
    await page.goto(HOWTO_PATH);
    await expect(
        page.getByRole("heading", { level: 1, name: "Use in ChatGPT or Claude" }),
    ).toHaveCount(1);
});

// HOWTO-01
When('the user opens "Use in ChatGPT or Claude"', async ({ page }) => {
    await page
        .getByRole("contentinfo")
        .getByRole("link", { name: "Use in ChatGPT or Claude", exact: true })
        .click();
    await expect(page).toHaveURL(new RegExp(`${HOWTO_PATH}$`));
});

Then(
    /^the page heading is "([^"]+)" and the line under it reads "([^"]+)"$/,
    async ({ page }, heading: string, line: string) => {
        const h1 = page.getByRole("heading", { level: 1 });
        await expect(h1).toHaveText(heading);
        await expect(h1.locator("xpath=following-sibling::p[1]")).toHaveText(line);
    },
);

// HOWTO-03
Then(
    /^it says that MCP, the Model Context Protocol, is the standard way an AI app connects to an outside service, and that connecting lets the user’s own ChatGPT or Claude look up public area and council facts, with their sources, while they chat$/,
    async ({ page }) => {
        await expectSays(
            page,
            "What this is",
            "MCP, the Model Context Protocol, is the standard way an AI app connects to an outside service.",
            "Connecting lets your own ChatGPT or Claude look up public area and council facts, with their sources, while you chat.",
        );
    },
);

Then(
    /^it says "(Your own ChatGPT or Claude does the AI work[^"]+)"$/,
    async ({ page }, sentence: string) => {
        expect(await textOf(part(page))).toContain(said(sentence));
    },
);

// HOWTO-04: the first line under the heading.
Then(/^the first line reads "([^"]+)"$/, async ({ page }, line: string) => {
    await expect(part(page).locator("h3 + p")).toHaveText(line);
});

// HOWTO-05
Then(/^the council line reads "([^"]+)"$/, async ({ page }, line: string) => {
    expect(await textOf(part(page))).toContain(said(line));
});

Then(
    /^the fields it names are the fields the council tools return \(TOOLS-52 and TOOLS-53\)$/,

    async ({ page }) => {
        // The seven fields TOOLS-52 lists, as council-area.json records them, each with the words the council line uses for it.
        const NAMED: Record<string, string> = {
            population: "population",
            bands: "council tax by band",
            rentSeries: "average rent",
            priceSeries: "and price",
            affordabilitySeries: "the affordability ratio",
            tenure: "who rents and who owns",
            connectivity: "connectivity",
        };
        const { councils } = JSON.parse(
            readFileSync("../packages/fixtures/data/council-area.json", "utf8"),
        ) as { councils: Record<string, unknown>[] };
        const council = councils.find((entry) => entry.code === "E06999001");
        expect(council, "council E06999001 in council-area.json").toBeDefined();
        for (const field of Object.keys(NAMED)) expect(council, field).toHaveProperty(field);
        const text = await textOf(part(page));
        for (const words of Object.values(NAMED)) expect(text).toContain(words);
    },
);

// HOWTO-06
Then(
    /^it says the area card, a map of the nearest places, is an optional widget, and that "([^"]+)"$/,
    async ({ page }, sentence: string) => {
        const text = await textOf(part(page));
        expect(text).toContain(
            "The area card, a map of the nearest places, is an optional widget.",
        );
        expect(text).toContain(said(sentence));
    },
);

Then(
    /^for whether the card shows in ChatGPT for a server you add yourself, and in Claude for a connector added by address, it shows a "not known" line and states nothing \(rule 1\)$/,
    async ({ page }) => {
        const notKnown = part(page).locator("p", { hasText: /^Not known:/ });
        await expect(notKnown).toHaveText([
            "Not known: whether the area card shows in ChatGPT for a server you add yourself.",
            "Not known: whether the area card shows in Claude for a connector added by address.",
        ]);
        // No claim either way.
        expect(await textOf(part(page))).not.toMatch(
            /(?<!whether the area )card (?:shows|does not show|works) in (?:ChatGPT|Claude)/,
        );
    },
);

// HOWTO-07
When(
    "the user reads the lines about the area card in ChatGPT and about connectors in Claude",
    async ({ page }) => {
        await remember(page, "What Vestagraph gives your assistant");
    },
);

Then(
    /^the ChatGPT line links "([^"]+)", and the Claude lines link "([^"]+)" and "([^"]+)"$/,
    async ({ page }, chatgpt: string, claudeA: string, claudeB: string) => {
        const scope = part(page);
        for (const name of [chatgpt, claudeA, claudeB]) await expectOutboundLink(scope, name);
        // Each link follows its own "Not known" line.
        const order = await scope
            .locator("p, a")
            .evaluateAll((nodes) =>
                nodes.map((node) => (node.textContent ?? "").replace(/\s+/g, " ").trim()),
            );
        const index = (start: string) => order.findIndex((text) => text.startsWith(start));
        expect(index("Not known: whether the area card shows in ChatGPT")).toBeLessThan(
            index(chatgpt),
        );
        expect(index(chatgpt)).toBeLessThan(
            index("Not known: whether the area card shows in Claude"),
        );
        expect(index("Not known: whether the area card shows in Claude")).toBeLessThan(
            index(claudeA),
        );
    },
);

// HOWTO-08
Then(
    /^it says the tools return no cost estimate, no listing and no ranking or verdict of a place, and "([^"]+)"$/,
    async ({ page }, sentence: string) => {
        const text = await textOf(part(page));
        expect(text).toContain(
            "The tools return no cost estimate, no listing and no ranking or verdict of a place.",
        );
        expect(text).toContain(said(sentence));
    },
);

// HOWTO-09 (its Then is landing-sections' "it reads …", an exact visible text)
When(/^the user reads the end of "([^"]+)"$/, async ({ page }, name: string) => {
    const found = await remember(page, name);
    const last = found.locator("p").last();
    await last.scrollIntoViewIfNeeded();
    // "The end of" the part: the closing sentence the Then quotes ("it reads …") is the part's last paragraph (HOWTO-09).
    await expect(last).toHaveText(
        /Your assistant’s own wording is outside Vestagraph’s control\.$/,
    );
});

// HOWTO-10
Then(
    /^"ChatGPT may send, with a tool call" is followed by an anonymised user ID, .+ and the requested language$/,
    async ({ page }) => {
        const scope = part(page);
        const lead = scope.getByText("ChatGPT may send, with a tool call:", { exact: true });
        await expect(lead).toBeVisible();
        const items = scope
            .getByRole("list", { name: "What ChatGPT may send" })
            .getByRole("listitem");
        await expect(items).toHaveText([
            "an anonymised user ID",
            "an anonymised conversation ID",
            /^an anonymised organisation ID, when there is one$/,
            /^a coarse location hint \(city, region, country, time zone, longitude, latitude\), which may be missing$/,
            /^an optional device and app hint, which may be missing$/,
            "the requested language",
        ]);
    },
);

Then(/^the list links "([^"]+)"$/, async ({ page }, name: string) => {
    await expectOutboundLink(part(page), name);
});

// HOWTO-11
Then(
    /^it says "(Vestagraph does not put[^"]+)" and "([^"]+)"$/,
    async ({ page }, a: string, b: string) => {
        const text = await textOf(part(page));
        expect(text).toContain(said(a));
        expect(text).toContain(said(b));
    },
);

// HOWTO-12
Then(
    /^it says the details are read only to add to anonymous daily totals by tool, host, outcome, city, region, country and language \(location and language come from ChatGPT only\), then dropped$/,
    async ({ page }) => {
        expect(await textOf(part(page))).toContain(
            "Vestagraph reads these details only to add to anonymous daily totals by tool, host, outcome, city, region, country and language (location and language come from ChatGPT only), then drops them.",
        );
    },
);

Then(
    /^it says "(Nothing that identifies you is stored[^"]+)"$/,
    async ({ page }, sentence: string) => {
        expect(await textOf(part(page))).toContain(said(sentence));
    },
);

// HOWTO-13
Then(
    /^it says "(A count below 10 shows as[^"]+)" and that when a hidden count could be worked out from a total or another count, that one is hidden too, checked automatically before any totals are shown$/,
    async ({ page }, sentence: string) => {
        const text = await textOf(part(page));
        expect(text).toContain(said(sentence));
        expect(text).toContain(
            "When a hidden count could be worked out from a total or another count, that one is hidden too. This is checked automatically before any totals are shown.",
        );
    },
);

// HOWTO-14
When(/^the user reads the "Claude" part of "What Vestagraph keeps"$/, async ({ page }) => {
    const keeps = await remember(page, "What Vestagraph keeps");
    await expect(
        keeps.getByRole("heading", { level: 4, name: "Claude", exact: true }),
    ).toBeVisible();
});

Then(
    /^it says Anthropic’s documentation does not say what Claude sends with a tool call beyond the request itself, that connections come from Anthropic’s cloud, and "([^"]+)"$/,
    async ({ page }, sentence: string) => {
        const text = await textOf(part(page));
        expect(text).toContain(
            "Anthropic’s documentation does not say what Claude sends with a tool call beyond the request itself.",
        );
        expect(text).toContain("Connections come from Anthropic’s cloud.");
        expect(text).toContain(said(sentence));
    },
);

Then(/^the line links "([^"]+)"$/, async ({ page }, name: string) => {
    await expectOutboundLink(part(page), name);
});

// HOWTO-15
Then(
    /^no sentence says Vestagraph keeps a postcode, a place name, a question or an ID \(decision 0057, 0014\)$/,
    async ({ page }) => {
        const sentences = (await textOf(part(page))).split(/(?<=[.:])\s+/);
        expect(sentences.length).toBeGreaterThan(1);
        for (const sentence of sentences) {
            // A sentence that says something is kept or stored, and is not a "nothing … no …" sentence, names none of these.
            if (
                /\b(?:keeps?|stores?|stored|kept)\b/i.test(sentence) &&
                !/\b(?:nothing|no|not)\b/i.test(sentence)
            )
                expect(sentence).not.toMatch(/postcode|place name|question|\bID\b/);
        }
    },
);

// HOWTO-16
Then("the privacy notice opens", async ({ page }) => {
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByRole("heading", { level: 1, name: "Privacy notice" })).toBeVisible();
});

// HOWTO-17
When(/^the user tabs to "([^"]+)"$/, async ({ page }, name: string) => {
    const link = page.getByRole("link", { name, exact: true });
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    for (let i = 0; i < 60; i++) {
        await page.keyboard.press("Tab");
        if (await link.evaluate((element) => element === document.activeElement)) break;
    }
    await expect(link).toBeFocused();
    setOpenedPart(page, link);
});

Then(
    "the link takes focus with a visible outline, and activating it with Enter opens the privacy notice",
    async ({ page }) => {
        const link = part(page);
        const ring = await link.evaluate((element) => {
            const style = getComputedStyle(element);
            return style.outlineStyle !== "none" || style.boxShadow !== "none";
        });
        expect(ring, "a visible focus outline").toBe(true);
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(/\/privacy$/);
        await expect(page.getByRole("heading", { level: 1, name: "Privacy notice" })).toBeVisible();
    },
);

// HOWTO-18
Then(
    /^it says "(OpenAI’s current documentation describes adding a server as a plugin)" and that its text no longer mentions developer mode, with links "([^"]+)" and "([^"]+)"$/,
    async ({ page }, sentence: string, a: string, b: string) => {
        const text = await textOf(part(page));
        expect(text).toContain(said(sentence));
        expect(text).toContain("Its text no longer mentions developer mode.");
        await expectOutboundLink(part(page), a);
        await expectOutboundLink(part(page), b);
    },
);

// HOWTO-19
When(/^the user reads "What it means" under developer mode$/, async ({ page }) => {
    await remember(page, "What it means");
});

Then(
    /^the page shows a "not known" line instead of a claim about whether developer mode exists for an account or what switching it on changes \(rule 1\)$/,
    async ({ page }) => {
        const heading = part(page).getByRole("heading", { level: 4, name: "What it means" });
        const line = heading.locator("xpath=following-sibling::p[1]");
        await expect(line).toHaveText(
            /^Not known: whether developer mode still exists for an account/,
        );
    },
);

// HOWTO-20
Then(
    /^it quotes OpenAI: "([^"]+)", says write actions need confirmation by default and that remembering an approval for a conversation means later write actions in it may run without asking, and ends "([^"]+)"$/,
    async ({ page }, quote: string, end: string) => {
        const heading = part(page).getByRole("heading", { level: 4, name: "What you trade off" });
        const line = heading.locator("xpath=following-sibling::p[1]");
        const text = said(await line.innerText());
        expect(text).toContain(`“${quote}”`);
        expect(text).toContain("Write actions need confirmation by default.");
        expect(text).toContain(
            "If you remember an approval for a conversation, later write actions in it may run without asking.",
        );
        expect(text.endsWith(said(end))).toBe(true);
    },
);

// HOWTO-21
Then(/^the six steps are numbered 1 to 6: .+$/, async ({ page }) => {
    const list = part(page).locator("ol");
    const steps = list.locator("> li");
    await expect(steps).toHaveCount(6);
    // The list's own numbers, and the card's 01 to 06.
    await expect(steps.locator("[data-step-badge]")).toHaveText([
        "01",
        "02",
        "03",
        "04",
        "05",
        "06",
    ]);
    const texts = steps.locator("[data-step-text]");
    await expect(texts).toHaveText([
        /ChatGPT Plugins \(chatgpt\.com\/plugins\)/,
        /plus button, then “Add custom MCP server”/,
        /a name and, under Connection, the server address/,
        /authentication, choose “No authentication”/,
        /risk warning and select “I understand and want to continue”, then “Create as a plugin”/,
        /install it, then start a new conversation with the plugin enabled/i,
    ]);
});

// HOWTO-22
Given(/^the user has opened "Connect in ChatGPT" or "Connect in Claude"$/, async ({ page }) => {
    await page.goto(HOWTO_PATH);
});

When(
    "the user reads the server address in step 3 of ChatGPT and step 2 of Claude",
    async ({ page }) => {
        await chooseApp(page, "ChatGPT");
    },
);

Then(
    /^it is the server's one public HTTPS address, the same in both, and the page shows no address until the server is built$/,
    async ({ page }) => {
        // The server is not built yet (#603): the pill says so, there is nothing to copy, and no step names an address.
        for (const app of ["ChatGPT", "Claude"] as const) {
            const panel = await chooseApp(page, app);
            const address = page.locator("[data-server-address]");
            await expect(address).toHaveText(/^Server address:\s*published when live$/);
            await expect(address.getByRole("button")).toHaveCount(0);
            expect(await textOf(panel)).not.toMatch(/https?:\/\//);
            const step = panel.locator("ol > li").nth(app === "ChatGPT" ? 2 : 1);
            await expect(step.locator("[data-step-text]")).toContainText("the server address");
        }
    },
);

// HOWTO-23 and HOWTO-26 (HOWTO-23's Then is landing-sections' "it reads …")
When(
    /^the user reads step (\d) of "Connect in (ChatGPT|Claude)"$/,
    async ({ page }, n: string, app: string) => {
        const panel = await chooseApp(page, app as "ChatGPT" | "Claude");
        const step = panel.locator("ol > li").nth(Number(n) - 1);
        await step.scrollIntoViewIfNeeded();
        setOpenedPart(page, step);
    },
);

// HOWTO-24 and HOWTO-27
When(
    /^the user reads the note under "Connect in (ChatGPT|Claude)"$/,
    async ({ page }, app: string) => {
        if (app === "ChatGPT") {
            // The design keeps the ChatGPT plan note in the "ChatGPT setting & plan notes" disclosure (#603).
            await remember(page, "Who can add a server in ChatGPT");
            return;
        }
        const panel = await chooseApp(page, "Claude");
        const note = panel.locator("[data-claude-note]");
        await note.scrollIntoViewIfNeeded();
        // The note comes after the Claude steps.
        const [steps, box] = await Promise.all([
            panel.locator("ol").boundingBox(),
            note.boundingBox(),
        ]);
        expect(box!.y).toBeGreaterThan(steps!.y);
        setOpenedPart(page, note);
    },
);

Then(
    /^it says that on Business only admins and owners can create and publish, that on Enterprise and Edu an admin can give selected members creation rights with the permission "([^"]+)", off by default in Enterprise workspaces, and that this is "([^"]+)"$/,
    async ({ page }, permission: string, marker: string) => {
        const text = await textOf(part(page));
        expect(text).toContain("On Business, only admins and owners can create and publish.");
        expect(text).toContain(
            `On Enterprise and Edu, an admin can give selected members creation rights with the permission “${permission}”, which is off by default in Enterprise workspaces.`,
        );
        expect(text).toContain(marker);
    },
);

Then(
    /^for Free, Plus and Pro, and for whether "No authentication" is offered on every plan, it shows a "not known" line and states nothing \(rule 1\)$/,
    async ({ page }) => {
        await expect(part(page).locator("p", { hasText: /^Not known:/ })).toHaveText([
            "Not known: whether ChatGPT Free, Plus and Pro can add a server.",
            "Not known: whether “No authentication” is offered on every plan.",
        ]);
    },
);

// HOWTO-25
Then(
    /^step 1 reads "([^"]+)", step 2 says to enter a name and the server address and select Continue, and step 3 says to choose the authentication option "No sign-in", then Add, then Connect if shown$/,
    async ({ page }, first: string) => {
        const steps = part(page).locator("ol > li");
        await expect(steps).toHaveCount(4);
        const texts = steps.locator("[data-step-text]");
        await expect(texts.nth(0)).toHaveText(first);
        await expect(texts.nth(1)).toHaveText(
            "Enter a name and the server address, then select Continue.",
        );
        await expect(texts.nth(2)).toHaveText(
            "Choose the authentication option “No sign-in”, then Add, then Connect if shown.",
        );
    },
);

Then(
    /^it says that on Team and Enterprise an Owner \(on Enterprise, also a member with a custom role that can manage libraries\) adds it in Organization settings, then Connectors, then Add, Custom, Web, and that members then select Connect under Customize, then Connectors$/,
    async ({ page }) => {
        await expect(part(page).locator("[data-step-text]")).toHaveText(
            "On Team and Enterprise, an Owner (on Enterprise, also a member with a custom role that can manage libraries) adds it in Organization settings, then Connectors, then Add, Custom, Web. Members then select Connect under Customize, then Connectors.",
        );
    },
);

// HOWTO-27
Then(
    /^it says the free plan allows one custom connector, that Claude connects from Anthropic’s cloud so the address must be public HTTPS on port 443, and that Anthropic warns Claude can access and perform actions within the services you connect$/,
    async ({ page }) => {
        const text = await textOf(part(page));
        expect(text).toContain("On the free plan, Claude allows one custom connector.");
        expect(text).toContain(
            "Claude connects from Anthropic’s cloud, so the server address must be public HTTPS on port 443.",
        );
        expect(text).toContain(
            "Anthropic warns that Claude can access and perform actions within the services you connect.",
        );
    },
);

Then(
    /^it links "(Claude: custom connectors)" and "(Claude help: custom connectors)"$/,
    async ({ page }, a: string, b: string) => {
        await expectOutboundLink(part(page), a);
        await expectOutboundLink(part(page), b);
    },
);

// HOWTO-28
When(
    /^the user reads the end of "Connect in ChatGPT" and of "Connect in Claude"$/,
    async ({ page }) => {
        await chooseApp(page, "ChatGPT");
    },
);

Then(
    /^each shows "Try a question:" followed by one example question, and no question appears until it has been run against the tools$/,
    async ({ page }) => {
        // No question has been run against the live tools yet (the server is not built), so each app's bar holds the placeholder line.
        for (const app of ["ChatGPT", "Claude"] as const) {
            const panel = await chooseApp(page, app);
            const bar = panel.locator("[data-try-question]");
            await expect(bar).toBeVisible();
            await expect(bar).toHaveText(/^Try a question:/);
            // It is the panel's last part, after the steps.
            const last = panel.locator(":scope > *").last();
            await expect(last).toHaveAttribute("data-try-question", "");
            expect(await bar.innerText()).not.toContain("?");
        }
    },
);

// HOWTO-31
Given("the user is on any page of the site with the footer", async ({ page }) => {
    await page.goto("/about-the-data");
    await expect(page.getByRole("contentinfo")).toBeVisible();
});

When(/^the user chooses "([^"]+)" in the footer$/, async ({ page }, name: string) => {
    await page.getByRole("contentinfo").getByRole("link", { name, exact: true }).click();
});

Then('"Use in ChatGPT or Claude" opens', async ({ page }) => {
    await expect(page).toHaveURL(new RegExp(`${HOWTO_PATH}$`));
    await expect(
        page.getByRole("heading", { level: 1, name: "Use in ChatGPT or Claude" }),
    ).toBeVisible();
});

Then(/^on the how-to page the footer reads (.+)$/, async ({ page }, list: string) => {
    const names = [...list.matchAll(/"([^"]+)"/g)].map((match) => match[1]!);
    expect(names).toHaveLength(4); // the Accessibility link left on 13 Dec 2026 (#606, FE-118)
    await expect(page.getByRole("navigation", { name: "Footer" }).getByRole("link")).toHaveText(
        names,
    );
});

// HOWTO-35
Given(/^the user is on "Use in ChatGPT or Claude" or on the landing page$/, async ({ page }) => {
    await page.goto(HOWTO_PATH);
});

/** Every heading, step and sentence of the page: both apps' panels and all three disclosures, open. */
async function wholeText(page: Page): Promise<string> {
    const parts: string[] = [];
    for (const app of ["ChatGPT", "Claude"] as const)
        parts.push(await textOf(await chooseApp(page, app)));
    for (const title of DISCLOSURES) parts.push(await textOf(await openDisclosure(page, title)));
    parts.push(await textOf(page.getByRole("main")));
    return parts.join("\n");
}

async function contrastProblems(page: Page): Promise<string[]> {
    const { violations } = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
    return violations.flatMap(({ nodes }) => nodes.map((node) => node.target.join(" ")));
}

When(/^the user picks the dark theme in "Display"$/, async ({ page, $test }) => {
    // It reads the whole page twice, with every part open, and runs axe twice: more than the default 30 s on a busy machine.
    $test.slow();
    // The wording in light first, with every part open.
    await page.emulateMedia({ colorScheme: "light" });
    await page.reload();
    lightText.set(page, await wholeText(page));
    await page.reload();
    await page.getByRole("button", { name: /^Display/ }).click();
    // As theme.spec.ts does: the choices are radios chosen by keyboard.
    await page.getByRole("radio", { name: "Dark" }).focus();
    await page.keyboard.press("Space");
    await page.keyboard.press("Escape");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

const lightText = new WeakMap<Page, string>();

Then(
    /^the same headings, steps and quoted wording are shown, and the contrast of every line is at least 4\.5:1$/,
    async ({ page }) => {
        expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
            "rgb(13, 17, 23)",
        );
        // Contrast with the ChatGPT steps and every disclosure open, then with the Claude steps and note.
        const dark = await wholeText(page);
        expect(dark).toBe(lightText.get(page));
        expect(await contrastProblems(page), "contrast, Claude and disclosures").toEqual([]);
        await chooseApp(page, "ChatGPT");
        expect(await contrastProblems(page), "contrast, ChatGPT").toEqual([]);
        // "… or on the landing page": the landing's section in dark, with its HOWTO-33 wording, in AA contrast. The Display choice is
        // kept for one page view only (preferences.ts), so the landing is opened in the device's dark theme.
        await page.emulateMedia({ colorScheme: "dark" });
        await page.goto("/");
        expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
            "rgb(13, 17, 23)",
        );
        const section = page.locator("section", {
            has: page.getByRole("heading", {
                name: "Use Vestagraph in ChatGPT or Claude",
                exact: true,
            }),
        });
        await section.scrollIntoViewIfNeeded();
        await expect(section).toContainText(
            "Bring Vestagraph’s sourced area and council facts directly into your own ChatGPT or Claude conversations.",
        );
        await expect(section).toContainText("In development");
        const { violations } = await new AxeBuilder({ page })
            .include("section:has(#in-assistant)")
            .withRules(["color-contrast"])
            .analyze();
        expect(
            violations.flatMap(({ nodes }) => nodes.map((node) => node.target.join(" "))),
            "contrast, landing section",
        ).toEqual([]);
    },
);

// HOWTO-36 (changed 14 Dec 2026, FE-123): the Main nav from md, and on a phone the Display button with the Menu beside it.
Given(
    /^the user opens "Use in ChatGPT or Claude" on desktop and then on a phone 390 pixels wide$/,
    async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(HOWTO_PATH);
    },
);

Then(
    /^on desktop the header shows "([^"]+)" and "([^"]+)", and on the phone it shows the logo link "([^"]+)", "([^"]+)" and "([^"]+)", whose sheet lists "([^"]+)"$/,
    async (
        { page },
        navLink: string,
        display: string,
        logo: string,
        phoneDisplay: string,
        menu: string,
        inMenu: string,
    ) => {
        const header = page.getByRole("banner");
        const displayButton = (name: string) =>
            header.getByRole("button", { name: new RegExp(`^${name}\\b`) });
        await expect(
            header.getByRole("navigation", { name: "Main" }).getByRole("link", { name: navLink }),
        ).toBeVisible();
        await expect(displayButton(display)).toBeVisible();
        await expect(header.getByRole("button", { name: menu, exact: true })).toBeHidden();
        await page.setViewportSize({ width: 390, height: 900 });
        await expect(header.getByRole("navigation", { name: "Main" })).toBeHidden();
        await expect(header.getByRole("link", { name: logo })).toBeVisible();
        await expect(displayButton(phoneDisplay)).toBeVisible();
        const menuButton = header.getByRole("button", { name: menu, exact: true });
        await expect(menuButton).toBeVisible();
        await menuButton.click();
        const sheet = page.getByRole("dialog", { name: menu });
        await expect(sheet.getByRole("link", { name: inMenu })).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(sheet).toBeHidden();
    },
);

Then(/^no header link reads "([^"]+)" until that page exists$/, async ({ page }, name: string) => {
    // At 1440 px, so the Main nav shows; hidden links (the nav below md) are counted too.
    await page.setViewportSize({ width: 1440, height: 900 });
    const header = page.getByRole("banner");
    await expect(header.getByRole("navigation", { name: "Main" })).toBeVisible();
    await expect(header.getByRole("link", { name, includeHidden: true })).toHaveCount(0);
});

// HOWTO-37
Given(
    /^the user opens "Use in ChatGPT or Claude" on a phone 390 pixels wide$/,
    async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 900 });
        await page.goto(HOWTO_PATH);
    },
);

When("the user reads the page from top to bottom", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

Then(
    /^every section and every numbered step is in one column in the same order as on desktop, and nothing scrolls sideways$/,
    async ({ page }) => {
        for (const app of ["ChatGPT", "Claude"] as const) {
            const panel = await chooseApp(page, app);
            const boxes = await panel.locator("ol > li").evaluateAll((items) =>
                items.map((item) => {
                    const rect = item.getBoundingClientRect();
                    return {
                        x: Math.round(rect.left),
                        y: rect.top,
                        badge: item.querySelector("[data-step-badge]")?.textContent,
                    };
                }),
            );
            // One column: every card starts at the same x, and the steps run down the page in their number order.
            expect(new Set(boxes.map((box) => box.x)).size).toBe(1);
            for (let i = 1; i < boxes.length; i++)
                expect(boxes[i]!.y).toBeGreaterThan(boxes[i - 1]!.y);
            expect(boxes.map((box) => box.badge)).toEqual(
                boxes.map((_, i) => String(i + 1).padStart(2, "0")),
            );
        }
        // The page's parts, top to bottom: the title, the tabs, the steps, the disclosures, the privacy link.
        const ys = await Promise.all(
            [
                page.getByRole("heading", { level: 1 }),
                page.getByRole("tablist"),
                page.getByRole("tabpanel").locator("ol"),
                ...DISCLOSURES.map((title) => page.locator("summary", { hasText: title })),
                page.getByRole("link", { name: "Read the privacy notice", exact: true }),
            ].map(async (locator) => (await locator.boundingBox())!.y),
        );
        expect([...ys].sort((a, b) => a - b)).toEqual(ys);
        expect(
            await page.evaluate(
                () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
            ),
        ).toBeLessThanOrEqual(0);
    },
);

// HOWTO-38
Given(/^the user is on "Use in ChatGPT or Claude"$/, async ({ page }) => {
    await page.goto(HOWTO_PATH);
});

Then(
    /^every link and button can be reached in reading order with a visible focus outline, each is at least 44 by 44 pixels, and each link names where it goes$/,
    async ({ page }) => {
        // Tab through the main part of the page from the top, with every disclosure open.
        for (const title of DISCLOSURES) await openDisclosure(page, title);
        // Start at the top of the main part (the skip link's target), so the first Tab reaches its first control.
        await page.locator("#main").focus();
        const controls = page
            .getByRole("main")
            .locator('a[href], button, summary, [role="tabpanel"]')
            .filter({ visible: true });
        // The reading order: the tab bar is one stop (only the chosen tab is in the tab order).
        const expected = await controls.evaluateAll((elements) =>
            elements
                .filter((element) => element.getAttribute("tabindex") !== "-1")
                .map((element) => element.outerHTML.slice(0, 80)),
        );
        const reached: string[] = [];
        for (let i = 0; i < 80 && reached.length < expected.length; i++) {
            await page.keyboard.press("Tab");
            const stop = await page.evaluate(() => {
                const element = document.activeElement as HTMLElement | null;
                if (!element?.closest("main")) return null;
                const style = getComputedStyle(element);
                return {
                    html: element.outerHTML.slice(0, 80),
                    ring: style.outlineStyle !== "none" || style.boxShadow !== "none",
                };
            });
            if (stop === null) continue;
            expect(stop.ring, `focus outline on ${stop.html}`).toBe(true);
            reached.push(stop.html);
        }
        expect(reached).toEqual(expected);
        for (const control of await controls.all()) {
            const box = await control.boundingBox();
            const name = (await control.innerText()).trim();
            expect(box!.height, name).toBeGreaterThanOrEqual(44);
            expect(box!.width, name).toBeGreaterThanOrEqual(44);
        }
        // Each link has a name that says where it goes: never blank, never only "here", "more" or an arrow.
        for (const link of await page.getByRole("main").getByRole("link").all()) {
            const name = (await link.innerText()).replace(/[→↗←]/g, "").trim();
            expect(name.length, (await link.getAttribute("href")) ?? "").toBeGreaterThan(3);
            expect(name).not.toMatch(/^(?:here|more|click here|read more)$/i);
        }
    },
);

// HOWTO-40 (the When is public-pages' "the user reads the whole page")
Then(
    /^no text calls an area, a council or a home "safe", "verified" or "approved", and none gives a score, rating or verdict of Vestagraph’s own \(AGENTS\.md rule 4, decision 0054\)$/,
    async ({ page }) => {
        // visibleText opens every disclosure; the Claude panel is checked too.
        await expectNoVerdictWords(page);
        await chooseApp(page, "Claude");
        await expectNoVerdictWords(page);
    },
);
