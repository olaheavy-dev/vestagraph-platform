import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { isCompletePostcode, normalisePostcode } from "./postcode";

// The worked cases (register line FE-90) were worked out by hand from the official pattern, not from this code.
interface Case {
    id: string;
    input: string;
    complete: boolean;
    normalised?: string;
}
// Vitest runs from frontend/, so the repository root is one folder up.
const file = resolve(process.cwd(), "../packages/fixtures/test-cases/postcode-format.json");
const { cases } = JSON.parse(readFileSync(file, "utf8")) as { cases: Case[] };

describe("the complete-postcode rule", () => {
    it("has worked cases for every outward shape", () => {
        const ids = cases.map((c) => c.id);
        for (const shape of ["a9", "a99", "aa9", "aa99", "a9a", "aa9a"])
            expect(ids).toContain(`complete-shape-${shape}`);
    });

    it.each(cases.map((c) => [c.id, c] as const))(
        "isCompletePostcode: %s gives the worked answer",
        (_id, c) => {
            expect(isCompletePostcode(c.input)).toBe(c.complete);
        },
    );

    it.each(cases.filter((c) => c.complete).map((c) => [c.id, c] as const))(
        "normalisePostcode: %s gives the worked text",
        (_id, c) => {
            expect(normalisePostcode(c.input)).toBe(c.normalised);
        },
    );

    it("normalisePostcode leaves text that is not a postcode upper-cased with its spacing removed", () => {
        expect(normalisePostcode("  sheffield ")).toBe("SHEFFIELD");
        expect(normalisePostcode("  new  castle ")).toBe("NEWCASTLE");
    });
});
