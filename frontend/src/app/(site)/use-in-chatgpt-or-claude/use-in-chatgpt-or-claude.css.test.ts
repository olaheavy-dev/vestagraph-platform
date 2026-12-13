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
