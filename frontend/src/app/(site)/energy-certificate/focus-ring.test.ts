// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Visual review P2-1: the element a search moves the focus to (notice, sample note or panel line) gets the site's focus ring on :focus,
// not only :focus-visible, because script focus after a mouse press is not :focus-visible. The ring is globals.css's: 2 px, the
// --focus-offset gap (3 px), the focus colour token and the dark theme's halo.
const css = readFileSync(join(__dirname, "energy-certificate.css"), "utf8");

describe("the energy certificate page's focus ring for a moved focus", () => {
    it("draws the site's ring on [data-epc-focus]:focus", () => {
        const rule = /\[data-epc-focus\]:focus\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
        expect(rule).toContain("outline: 2px solid var(--color-border-focus)");
        expect(rule).toContain("outline-offset: var(--focus-offset)");
        expect(rule).toContain("box-shadow: var(--focus-halo)");
    });

    it("has no rule that removes the outline", () => {
        expect(css).not.toMatch(/outline:\s*none/);
    });
});

// Codex P2 on #621: the printout resets the page's surfaces and text tokens to the light palette, so a dark theme never prints black on
// near-black. The selector must outrank the dark-theme blocks (`:root[data-theme="dark"] .epc-page`, specificity 0,3,0).
describe("the energy certificate printout's colours", () => {
    const print = /@media print\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";

    it("redefines the surfaces and the text tokens on the page, with a selector above the dark theme's", () => {
        const block = /:root:root \.epc-page\.epc-page\s*\{([^}]*)\}/.exec(print)?.[1] ?? "";
        for (const token of [
            "--epc-card: #ffffff",
            "--epc-linen: #f1ede3",
            "--epc-paper: #ffffff",
            "--color-text-primary: #000000",
            "--color-text-secondary: #333333",
            "color-scheme: light",
        ])
            expect(block).toContain(token);
    });
});
