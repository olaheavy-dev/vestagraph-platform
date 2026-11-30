import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { grepFor, IMPLEMENTED, IN_SCOPE } from "./in-scope";

// The two specification files the harness reads in place (playwright.config.ts).
const FEATURE_FILES = [
    "../../docs/specs/screens/01-landing.feature",
    "../../docs/specs/pilot/public-pages.feature",
];

interface Scenario {
    id: string;
    tags: string[];
}

/** Every `Scenario:` whose title starts with an ID, with the tags written on the lines just above it. */
function scenarios(): Scenario[] {
    const found: Scenario[] = [];
    for (const file of FEATURE_FILES) {
        let tags: string[] = [];
        const text = readFileSync(fileURLToPath(new URL(file, import.meta.url)), "utf8");
        for (const raw of text.split("\n")) {
            const line = raw.trim();
            if (line.startsWith("@")) tags = line.split(/\s+/);
            else if (line.startsWith("#") || line === "") continue;
            else {
                const match = /^Scenario(?: Outline)?:\s+([A-Z0-9]+-\d+)\b/.exec(line);
                if (match?.[1]) found.push({ id: match[1], tags });
                tags = [];
            }
        }
    }
    return found;
}

describe("in-scope @ui scenarios", () => {
    const all = scenarios();

    it("has no repeated ID", () => {
        expect(new Set(IN_SCOPE).size).toBe(IN_SCOPE.length);
    });

    it.each(IN_SCOPE)("%s exists as an @ui scenario that is not @withdrawn", (id) => {
        const matches = all.filter((scenario) => scenario.id === id);
        expect(matches, `${id} is not a scenario title in the two files`).toHaveLength(1);
        expect(matches[0]?.tags).toContain("@ui");
        expect(matches[0]?.tags).not.toContain("@withdrawn");
    });

    it("runs only IDs that are in scope", () => {
        expect(IMPLEMENTED.filter((id) => !IN_SCOPE.includes(id))).toEqual([]);
    });

    it("selects whole IDs only: LAND-1 does not match LAND-13", () => {
        expect(grepFor(["LAND-13"]).test("LAND-13 the how-to")).toBe(true);
        expect(grepFor(["LAND-13"]).test("LAND-130 something")).toBe(false);
        expect(grepFor(["LAND-01"]).test("LAND-013 something")).toBe(false);
    });
});
