import { expect, type Page } from "@playwright/test";

// The verdict-words check shared by LAND-10 and HOW-10 (AGENTS.md rule 4): the visible text never calls an area or a home
// "safe", "verified" or "approved", and never gives a score, rating or ranking. The one allowed place is an element marked
// `data-never-statement` (HOW-05's sentences that say Vestagraph never does this).
const VERDICT = /\b(?:safe|verified|approved|score|rating|ranking)\b/gi;

/** The verdict words in a text (whole words, any case), as written. */
export function verdictWordsIn(text: string): string[] {
    return text.match(VERDICT) ?? [];
}

/** The page's visible text, without anything inside a `data-never-statement` element. */
export async function visibleText(page: Page): Promise<string> {
    return page.evaluate(() => {
        // A closed <details> hides its text (an FAQ answer): open them all first so that text is checked too.
        for (const details of document.querySelectorAll("details")) details.open = true;
        const parts: string[] = [];
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const element = node.parentElement;
            if (!element || element.closest("[data-never-statement], script, style, noscript"))
                continue;
            if (!element.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
                continue;
            parts.push(node.textContent ?? "");
        }
        return parts.join(" ");
    });
}

/** Fails when the page's visible text holds a verdict word outside a `data-never-statement` element. */
export async function expectNoVerdictWords(page: Page): Promise<void> {
    expect(verdictWordsIn(await visibleText(page)), "verdict words in the visible text").toEqual(
        [],
    );
}
