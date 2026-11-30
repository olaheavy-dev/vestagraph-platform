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
