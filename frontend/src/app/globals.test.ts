// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

function breakpoints(file: string): Record<string, string> {
    const css = readFileSync(join(__dirname, file), "utf8");
    return Object.fromEntries(
        [...css.matchAll(/--breakpoint-(sm|md|lg|xl|2xl):\s*([^;]+);/g)].map((m) => [
            m[1]!,
            m[2]!.trim(),
        ]),
    );
}

describe("the Tailwind breakpoints", () => {
    it("equal the breakpoint tokens in tokens.css (decision 0048, FE-02)", () => {
        const tokens = breakpoints("../styles/tokens.css");
        expect(Object.keys(tokens)).toHaveLength(5);
        expect(breakpoints("globals.css")).toEqual(tokens);
    });
});

const css = readFileSync(join(__dirname, "globals.css"), "utf8");
const tokens = readFileSync(join(__dirname, "../styles/tokens.css"), "utf8");

/** The declarations of the first rule that has `selector` in its selector list. */
function rule(selector: string, source = css): string {
    // Escape every character that has a meaning in a regular expression, the backslash included.
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = new RegExp(`^\\s*${escaped}\\s*(?:\\{|,[^{]*\\{)([^}]*)\\}`, "m").exec(source);
    if (match === null) throw new Error(`no rule for ${selector}`);
    return match[1]!;
}

describe("the soft gloss utilities (S-1)", () => {
    it("surface-card reads the sheen, the shadow and the edge border tokens", () => {
        const body = rule(".surface-card");
        expect(body).toContain("var(--surface-sheen)");
        expect(body).toContain("var(--surface-edge-border)");
        expect(body).toContain("var(--surface-shadow)");
    });

    it("surface-page reads the radiance, with no peach wash (S-8)", () => {
        expect(rule(".surface-page")).toContain("var(--page-radiance)");
        expect(tokens).not.toMatch(/255, 241, 220/);
    });

    it("btn-primary reads the gradient, the bevel and the glow", () => {
        const body = rule(".btn-primary");
        expect(body).toContain("var(--accent-gradient)");
        expect(body).toContain("var(--accent-bevel)");
        expect(body).toContain("var(--accent-glow)");
    });

    it("field reads the inset shadow", () => {
        expect(rule(".field")).toContain("var(--field-shadow)");
    });

    it("glass-header is glass with a solid page-colour fallback under reduced transparency (H-6)", () => {
        expect(rule(".glass-header")).toContain("var(--glass-header)");
        expect(rule(".glass-header")).toContain("blur(");
        const media =
            /@media \(prefers-reduced-transparency: reduce\)\s*\{\s*\.glass-header\s*\{([^}]*)\}/.exec(
                css,
            );
        expect(media?.[1]).toContain("background: var(--color-bg-primary)");
        expect(media?.[1]).toContain("backdrop-filter: none");
    });

    it("rise is the page-entrance fade and slide, with the same delays (S-6; kept on the landing by the founder, 13 Dec 2026)", () => {
        expect(rule(".rise")).toContain("animation: vg-rise");
        expect(rule(".rise-d1")).toContain("animation-delay: 50ms");
        expect(rule(".rise-d2")).toContain("animation-delay: 100ms");
        expect(rule(".rise-d3")).toContain("animation-delay: 150ms");
        expect(css).toMatch(/@keyframes vg-rise\s*\{\s*from\s*\{[^}]*translateY\(14px\)/);
    });

    it("prefers-reduced-motion: reduce turns the rise off completely (S-6)", () => {
        const media = /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.rise\s*\{([^}]*)\}/.exec(
            css,
        );
        expect(media?.[1]).toContain("animation: none");
    });

    it("the focus ring has a 3 px offset token and the dark block adds the halo (S-7)", () => {
        expect(rule(":focus-visible")).toContain("outline-offset: var(--focus-offset)");
        expect(tokens).toMatch(/--focus-offset: 3px/);
        expect(tokens).toMatch(/\[data-theme="dark"\][\s\S]*--focus-halo: 0 0 0 6px/);
        expect(tokens).toMatch(/--color-border-focus: #2F7A5F/);
    });

    it("the type tokens exist: 72 px display, the two trackings, the heading colour", () => {
        expect(tokens).toMatch(/--font-size-display: 4\.5rem/);
        expect(tokens).toMatch(/--letter-spacing-display-tight: -0\.04em/);
        expect(tokens).toMatch(/--letter-spacing-section: -0\.03em/);
        expect(tokens).toMatch(/--color-text-heading: #F5F6F7/);
    });

    it("the text sizes are the board's 118.75% and 137.5% (D-4)", () => {
        expect(css).toMatch(/data-text-size="large"\]\s*\{\s*font-size: 118\.75%/);
        expect(css).toMatch(/data-text-size="larger"\]\s*\{\s*font-size: 137\.5%/);
    });
});
