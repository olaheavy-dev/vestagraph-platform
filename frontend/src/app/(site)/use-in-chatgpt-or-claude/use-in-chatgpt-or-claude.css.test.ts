// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

// The page's motion rules (founder, 13 Dec 2026, on #603): "Still on arrival and completely disabled under prefers-reduced-motion:
// reduce". Read from the CSS file, as globals.test.ts does for the landing's rise.
const css = readFileSync(join(__dirname, "use-in-chatgpt-or-claude.css"), "utf8");
const REDUCE = "@media (prefers-reduced-motion: reduce)";

/** The text of the reduced-motion block (balanced braces). */
function reduceBlock(): string {
    const start = css.indexOf(REDUCE);
    expect(start).toBeGreaterThan(-1);
    let depth = 0;
    for (let i = css.indexOf("{", start); i < css.length; i++) {
        if (css[i] === "{") depth++;
        if (css[i] === "}" && --depth === 0) return css.slice(start, i + 1);
    }
    throw new Error("unbalanced reduced-motion block");
}

/** Each rule outside the reduced-motion block, as [selector, body]. */
function rulesOutsideReduce(): [string, string][] {
    const outside = css.replace(reduceBlock(), "");
    return [...outside.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [m[1]!.trim(), m[2]!]);
}

/** The rules inside the reduced-motion block, as [selectors, body]. */
function rulesInsideReduce(): [string[], string][] {
    const inner = reduceBlock().slice(reduceBlock().indexOf("{") + 1, -1);
    return [...inner.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [
        m[1]!.split(",").map((selector) => selector.trim()),
        m[2]!,
    ]);
}

const resetBy = (selector: string, property: RegExp) =>
    rulesInsideReduce().some(
        ([selectors, body]) => selectors.includes(selector) && property.test(body),
    );

describe("Use in ChatGPT or Claude: motion", () => {
    it("motion_everyTransitionAnimationAndHoverMove_isTurnedOffUnderReducedMotion", () => {
        const moving = rulesOutsideReduce().filter(
            ([selector, body]) =>
                /(?:^|[\s;])(?:transition|animation)\s*:/.test(body) ||
                (/transform\s*:/.test(body) && /:hover|\[data-copied="true"\]/.test(selector)),
        );
        expect(moving.length).toBeGreaterThan(5);
        for (const [selector, body] of moving) {
            for (const one of selector.split(",").map((s) => s.trim())) {
                if (/(?:^|\s)transition\s*:/.test(body))
                    expect(resetBy(one, /transition:\s*none/), `${one}: transition`).toBe(true);
                if (/(?:^|\s)animation\s*:/.test(body))
                    expect(resetBy(one, /animation:\s*none/), `${one}: animation`).toBe(true);
                if (/transform\s*:/.test(body) && /:hover|\[data-copied="true"\]/.test(one))
                    expect(resetBy(one, /transform:\s*none/), `${one}: transform`).toBe(true);
            }
        }
    });

    it("reveal_runsOnlyAfterAnAppChange_withBackwardsFill", () => {
        // The reveal is tied to data-reveal="true", which the stepboard sets only after the visitor changes app (still on arrival).
        const reveal = rulesOutsideReduce().find(([, body]) =>
            /animation:\s*howto-rise/.test(body),
        );
        expect(reveal?.[0]).toBe('.howto-grid[data-reveal="true"] .howto-card');
        // `backwards`, not `both`: the end state would otherwise override the hover lift after a switch (review P2-6).
        expect(reveal?.[1]).toMatch(/animation:\s*howto-rise 180ms ease-out backwards;/);
        expect(resetBy('.howto-grid[data-reveal="true"] .howto-card', /animation:\s*none/)).toBe(
            true,
        );
    });

    it("arrival_noRuleAnimatesWithoutTheRevealSwitch", () => {
        const animated = rulesOutsideReduce().filter(([, body]) =>
            /(?:^|\s)animation\s*:/.test(body),
        );
        for (const [selector] of animated) expect(selector).toContain('[data-reveal="true"]');
    });
});

// The chosen tab's pill against the tab bar (and so against the unchosen tab, which has no fill), and its ink against the pill, in each
// theme (WCAG 1.4.11: 3:1 for a selected-state indicator; 1.4.3: 4.5:1 for the tab's text). The colours are read from tokens.css: the
// first value of a token is the light one, the second is the `[data-theme="dark"]` one (the system-dark block repeats it).
const tokens = readFileSync(join(__dirname, "../../../styles/tokens.css"), "utf8");

function tokenValues(name: string): { light: string; dark: string } {
    const values = [...tokens.matchAll(new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`, "g"))].map(
        (m) => m[1]!,
    );
    expect(values.length, name).toBeGreaterThanOrEqual(3);
    // The dark block and the system-dark block agree.
    expect(values[2], `${name} system dark`).toBe(values[1]);
    return { light: values[0]!, dark: values[1]! };
}

function contrast(a: string, b: string): number {
    const lum = (hex: string) => {
        const [r, g, bl] = [1, 3, 5].map((i) => {
            const c = parseInt(hex.slice(i, i + 2), 16) / 255;
            return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
    };
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi! + 0.05) / (lo! + 0.05);
}

/** The token a `--howto-chosen-*` variable takes in a theme, from this page's CSS. */
function chosen(variable: "bg" | "text", theme: "light" | "dark"): string {
    const blocks: Record<typeof theme, RegExp> = {
        light: /\.howto-page \{([^}]*)\}/,
        dark: /:root\[data-theme="dark"\] \.howto-page \{([^}]*)\}/,
    };
    const body = blocks[theme].exec(css)?.[1] ?? "";
    const token = new RegExp(`--howto-chosen-${variable}:\\s*var\\(--([a-z-]+)\\)`).exec(body)?.[1];
    expect(token, `${variable} in ${theme}`).toBeDefined();
    return tokenValues(token!)[theme];
}

describe("Use in ChatGPT or Claude: the chosen tab stands out", () => {
    it.each(["light", "dark"] as const)(
        "chosenTab_%s_hasAtLeast3To1AgainstTheBarAndReadableInk",
        (theme) => {
            const bar = tokenValues("color-land-linen")[theme];
            const pill = chosen("bg", theme);
            const ink = chosen("text", theme);
            expect(contrast(pill, bar)).toBeGreaterThanOrEqual(3);
            expect(contrast(ink, pill)).toBeGreaterThanOrEqual(4.5);
        },
    );

    it("chosenTab_systemDark_usesTheSameColoursAsTheDarkChoice", () => {
        const system = /:root:not\(\[data-theme="light"\]\) \.howto-page \{([^}]*)\}/.exec(
            css,
        )?.[1];
        const dark = /:root\[data-theme="dark"\] \.howto-page \{([^}]*)\}/.exec(css)?.[1];
        expect(system?.replace(/\s+/g, " ").trim()).toBe(dark?.replace(/\s+/g, " ").trim());
    });

    it("pillAndCopied_useTheChosenColours", () => {
        expect(css).toMatch(/\.howto-tab-pill \{[^}]*background-color: var\(--howto-chosen-bg\)/);
        expect(css).toMatch(
            /\.howto-tab\[aria-selected="true"\] \{[^}]*color: var\(--howto-chosen-text\)/,
        );
        expect(css).toMatch(
            /\.howto-copy\[data-copied="true"\] \{[^}]*background-color: var\(--howto-chosen-bg\)/,
        );
    });
});
