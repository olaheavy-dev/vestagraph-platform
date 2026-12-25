import type { Page } from "@playwright/test";

/**
 * No word is split across two lines (landing review F3; #682): each word's Range is measured, and a word whose line boxes sit at
 * different heights has been broken in the middle. A break after a hyphen or an en dash (a range such as "£1,440–£4,320") is a real
 * break point, so words end there. Hidden text is skipped.
 *
 * `scope` is either the headings whose sections to check (the landing showcase) or one CSS selector for the root to check.
 */
export async function splitWords(
    page: Page,
    scope: { headings: string[] } | { root: string },
): Promise<string[]> {
    return page.evaluate((s) => {
        const roots: [string, Element][] = [];
        if ("headings" in s) {
            for (const name of s.headings) {
                const heading = [...document.querySelectorAll("h2")].find(
                    (h) => h.textContent === name,
                );
                const section = heading?.closest("section");
                if (!section) throw new Error(`no section for ${name}`);
                roots.push([name, section]);
            }
        } else {
            const root = document.querySelector(s.root);
            if (!root) throw new Error(`no element for ${s.root}`);
            roots.push([s.root, root]);
        }
        const split: string[] = [];
        for (const [name, root] of roots) {
            const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
                const parent = node.parentElement;
                if (!parent?.checkVisibility() || parent.closest(".sr-only")) continue;
                const text = node.textContent ?? "";
                for (const m of text.matchAll(/[^\s\-–]+[-–]?/g)) {
                    const range = document.createRange();
                    range.setStart(node, m.index);
                    range.setEnd(node, m.index + m[0].length);
                    const tops = new Set(
                        [...range.getClientRects()]
                            .filter((r) => r.width > 0)
                            .map((r) => Math.round(r.top)),
                    );
                    // Rects of one line can differ by a pixel or two (glyph boxes); a real split is a whole line apart.
                    const sorted = [...tops].sort((a, b) => a - b);
                    if (sorted.length > 1 && sorted[sorted.length - 1]! - sorted[0]! > 8)
                        split.push(`${name}: "${m[0]}"`);
                }
            }
        }
        return split;
    }, scope);
}
