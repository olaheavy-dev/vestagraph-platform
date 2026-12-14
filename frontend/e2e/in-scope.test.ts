import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FEATURE_TITLES, grepFor, IMPLEMENTED, IN_SCOPE } from "./in-scope";

// The specification files the harness reads in place (playwright.config.ts).
const FEATURE_FILES = [
    "../../docs/specs/screens/01-landing.feature",
    "../../docs/specs/pilot/public-pages.feature",
    "../../docs/specs/screens/14-check-an-area.feature",
    "../../docs/specs/pilot/area-glance.feature",
    "../../docs/specs/pilot/area-topics.feature",
    "../../docs/specs/pilot/area-share.feature",
    "../../docs/specs/pilot/area-display.feature",
    "../../docs/specs/pilot/about-the-data.feature",
    "../../docs/specs/pilot/report-a-problem.feature",
    "../../docs/specs/pilot/energy-certificate.feature",
    "../../docs/specs/pilot/chat.feature",
    "../../docs/specs/pilot/use-in-chatgpt-or-claude.feature",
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
        expect(matches, `${id} is not a scenario title in the specification files`).toHaveLength(1);
        expect(matches[0]?.tags).toContain("@ui");
        expect(matches[0]?.tags).not.toContain("@withdrawn");
    });

    it("runs only IDs that are in scope", () => {
        expect(IMPLEMENTED.filter((id) => !IN_SCOPE.includes(id))).toEqual([]);
    });

    it("names every feature as the files do", () => {
        for (const title of FEATURE_TITLES) {
            const found = FEATURE_FILES.some((file) =>
                readFileSync(fileURLToPath(new URL(file, import.meta.url)), "utf8")
                    .split("\n")
                    .some((line) => line.trim() === `Feature: ${title}`),
            );
            expect(found, title).toBe(true);
        }
    });

    it("selects a scenario by the ID its title starts with, not by an ID its title mentions", () => {
        const feature = FEATURE_TITLES[1];
        const priv02 = readFileSync(
            fileURLToPath(new URL(FEATURE_FILES[1] ?? "", import.meta.url)),
            "utf8",
        )
            .split("\n")
            .find((line) => line.trim().startsWith("Scenario: PRIV-02 "))
            ?.trim()
            .replace("Scenario: ", "");
        expect(priv02).toContain("PRIV-19");
        // The test's full title in the list reporter: project, file, feature, scenario.
        const full = (title: string, project = "light-390") =>
            `[${project}] \u203a pilot/public-pages.feature.spec.js:9:7 \u203a ${feature} \u203a ${title}`;
        expect(grepFor(["PRIV-19"]).test(full(priv02 ?? ""))).toBe(false);
        expect(grepFor(["PRIV-02"]).test(full(priv02 ?? ""))).toBe(true);
        // The same without the separators (the title path joined by spaces).
        expect(grepFor(["PRIV-19"]).test(`${feature} ${priv02}`)).toBe(false);
        expect(grepFor(["PRIV-02"]).test(`${feature} ${priv02}`)).toBe(true);
        expect(grepFor(["LAND-13"]).test("Landing LAND-13 the how-to")).toBe(true);
        expect(grepFor(["LAND-13"]).test("Landing LAND-130 something")).toBe(false);
        expect(grepFor(["LAND-01"]).test("Landing LAND-013 something")).toBe(false);
    });
});
