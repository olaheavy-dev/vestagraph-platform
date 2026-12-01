import { readFileSync } from "node:fs";
import { join } from "node:path";

// The hero map runs in the browser (HeroMap is "use client" and renders HeroCard). Neither may import a module that reads the
// generated data files as a value, or every visitor downloads them; type-only imports are fine.
const DATA_MODULES = ["@/lib/hero-places", "@/lib/sample-school"];

describe("the landing's browser code", () => {
    it.each(["HeroMap.tsx", "HeroCard.tsx"])("%s imports no data module as a value", (file) => {
        const source = readFileSync(join(__dirname, file), "utf8");
        for (const dataModule of DATA_MODULES) {
            const valueImport = new RegExp(`^import (?!type )[^;]*from "${dataModule}";`, "m");
            expect(source).not.toMatch(valueImport);
        }
    });
});
