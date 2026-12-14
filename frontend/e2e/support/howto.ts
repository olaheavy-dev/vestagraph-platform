import { expect, type Locator, type Page } from "@playwright/test";

// "Use in ChatGPT or Claude" (HOWTO-*): where each part the specification names lives on the page. The approved design (#603) keeps the
// steps on a two-tab stepboard and the other parts in three closed disclosures, so reading a part first opens its tab or disclosure.

export const HOWTO_PATH = "/use-in-chatgpt-or-claude";

/** The disclosure that holds each part, by the part's name in the specification. */
const DISCLOSURE_OF: Record<string, string> = {
    "What this is": "What Vestagraph shares",
    "What Vestagraph gives your assistant": "What Vestagraph shares",
    "What your assistant app sees": "What is kept (privacy)",
    "What Vestagraph keeps": "What is kept (privacy)",
    "Setting to know about · ChatGPT": "ChatGPT setting & plan notes",
    "What it means": "ChatGPT setting & plan notes",
    "What you trade off": "ChatGPT setting & plan notes",
    "Who can add a server in ChatGPT": "ChatGPT setting & plan notes",
};

/** The design has no middots (pilot design direction), so the specification's "Setting to know about · ChatGPT" reads with a colon. */
const HEADING_OF: Record<string, string> = {
    "Setting to know about · ChatGPT": "Setting to know about: ChatGPT",
};

export const isHowtoPart = (name: string) =>
    name in DISCLOSURE_OF || name === "Connect in ChatGPT" || name === "Connect in Claude";

/** Chooses an app's tab and returns its panel. */
export async function chooseApp(page: Page, app: "ChatGPT" | "Claude"): Promise<Locator> {
    const tab = page.getByRole("tab", { name: new RegExp(`^${app}\\b`) });
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    const panel = page.getByRole("tabpanel");
    await expect(panel.getByRole("heading", { name: `Connect in ${app}` })).toBeAttached();
    // Switching app plays the cards' short reveal (fade and rise). Wait for it to finish, so a check reads the settled page: a contrast
    // or position check made mid-reveal measures part-transparent cards (seen in CI on HOWTO-35).
    await panel.evaluate((el) =>
        Promise.all(el.getAnimations({ subtree: true }).map((animation) => animation.finished)),
    );
    return panel;
}

/** Opens a closed disclosure by its chip and returns it. */
export async function openDisclosure(page: Page, title: string): Promise<Locator> {
    const details = page.locator("details").filter({
        has: page.locator("summary", { hasText: title }),
    });
    if ((await details.getAttribute("open")) === null) await details.locator("summary").click();
    await expect(details).toHaveAttribute("open", "");
    return details;
}

/**
 * Opens the part named in the specification and returns it: a tab's panel for "Connect in …", otherwise the section under its h3 (or,
 * for an h4 such as "What it means", the section that holds it).
 */
export async function openPart(page: Page, name: string): Promise<Locator> {
    if (name === "Connect in ChatGPT" || name === "Connect in Claude") {
        const panel = await chooseApp(page, name === "Connect in ChatGPT" ? "ChatGPT" : "Claude");
        opened.set(page, panel);
        return panel;
    }
    const disclosure = DISCLOSURE_OF[name];
    if (disclosure === undefined) throw new Error(`No part named "${name}" on ${HOWTO_PATH}`);
    const details = await openDisclosure(page, disclosure);
    const headingName = HEADING_OF[name] ?? name;
    const heading = details.getByRole("heading", { name: headingName, exact: true });
    await heading.scrollIntoViewIfNeeded();
    await expect(heading).toBeVisible();
    // A `has` locator is matched inside each section, so it is built from the page, not from `details`.
    const section = details
        .locator("section")
        .filter({ has: page.getByRole("heading", { name: headingName, exact: true }) });
    await expect(section).toHaveCount(1);
    opened.set(page, section);
    return section;
}

/** The part the last "When" opened, for the "Then" steps (the shared "the user reads …" step opens it too). */
const opened = new WeakMap<Page, Locator>();

export function setOpenedPart(page: Page, part: Locator): void {
    opened.set(page, part);
}

export function openedPart(page: Page): Locator {
    const found = opened.get(page);
    if (found === undefined) throw new Error("No part of the page was opened first");
    return found;
}

/** A part's text with its white space collapsed. */
export async function textOf(part: Locator): Promise<string> {
    return (await part.innerText()).replace(/\s+/g, " ").trim();
}
