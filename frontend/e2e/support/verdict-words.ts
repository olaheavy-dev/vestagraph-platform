import { type Page } from "@playwright/test";

// The verdict-words check shared by LAND-10 and HOW-10 (AGENTS.md rule 4): the visible text never calls an area or a home
// "safe", "verified" or "approved", and never gives a score, rating or ranking. The allowed places are elements marked
// `data-never-statement` (HOW-05's sentences on How it works, and the landing's callout 2 sentence "No made-up overall score.", that say
// Vestagraph never does this).
const VERDICT =
    /\b(?:safe|verified|approved|scor(?:e|es|ed|ing)|rat(?:ing|ings|ed)|rank(?:s|ed|ing|ings)?)\b/gi;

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

/** Fails when the text is blank (a blank page must not pass) or holds a verdict word. */
export function assertNoVerdictWords(text: string): void {
    if (text.trim() === "") throw new Error("The visible text is empty, so nothing was checked.");
    const found = verdictWordsIn(text);
    if (found.length > 0) throw new Error(`Verdict words in the visible text: ${found.join(", ")}`);
}

/** Fails when the page's visible text is blank or holds a verdict word outside a `data-never-statement` element. */
export async function expectNoVerdictWords(page: Page): Promise<void> {
    assertNoVerdictWords(await visibleText(page));
}
