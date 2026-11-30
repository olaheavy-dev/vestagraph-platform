import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import launchPlaceholders from "./generated/launch-placeholders.json";
import { PLACEHOLDERS } from "./placeholders";

function sourceFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return sourceFiles(path);
        return /\.(ts|tsx)$/.test(name) ? [path] : [];
    });
}

describe("PLACEHOLDERS", () => {
    it("takes every value from the launch placeholder list", () => {
        for (const value of Object.values(PLACEHOLDERS)) {
            expect(launchPlaceholders).toContain(value);
        }
    });

    it("is imported, never retyped: no source file outside placeholders.ts holds a listed string", () => {
        const src = join(__dirname, "..");
        const offenders: string[] = [];
        for (const file of sourceFiles(src)) {
            const rel = relative(src, file);
            if (rel.startsWith("lib/generated") || rel === "lib/placeholders.ts") continue;
            const text = readFileSync(file, "utf8");
            for (const literal of launchPlaceholders) {
                if (text.includes(literal)) offenders.push(`${rel}: ${literal}`);
            }
        }
        expect(offenders).toEqual([]);
    });
});
