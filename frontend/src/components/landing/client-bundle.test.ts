import { readdirSync, readFileSync } from "node:fs";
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

// The hero's drawing is big generated code. It is rendered by the server page and passed to HeroMap, so no browser file imports it
// (final fix wave A, C-P3-2). The pin overlay's numbers come from hero-map-slots.ts, which holds no art.
describe("the landing's browser code and the hero art", () => {
    it.each(["HeroMap.tsx", "HeroCard.tsx", "HeroPin.tsx", "SearchBox.tsx"])(
        "%s imports neither HeroMapArt nor the generated art",
        (file) => {
            const source = readFileSync(join(__dirname, file), "utf8");
            expect(source).not.toMatch(/from "[^"]*(HeroMapArt|hero-art\.generated)"/);
        },
    );

    it("hero-map-slots.ts, which the pin overlay imports, holds no art import", () => {
        const slots = readFileSync(join(__dirname, "../art/hero-map-slots.ts"), "utf8");
        expect(slots).not.toMatch(/hero-art\.generated/);
    });
});

// Check an area runs in the browser too (AreaCheck is "use client"). The topic registry and the sample postcodes arrive as props from
// the server page, and the sample answers load with a dynamic import() only when a sample is checked (design, "Approaches"), so no
// browser file imports a generated data module as a value.
describe("Check an area's browser code", () => {
    const AREA_DATA_MODULES = [
        "@/lib/generated/[a-z-]+\\.json",
        "@/lib/area/samples",
        "@/lib/area/sample-answers",
        "@/lib/sample-school",
        "@/lib/hero-places",
    ];
    const dir = join(__dirname, "../area");
    const files = readdirSync(dir).filter(
        (file) => /\.tsx?$/.test(file) && !file.endsWith(".test.ts") && !file.endsWith(".test.tsx"),
    );

    it("has files to check", () => {
        expect(files.length).toBeGreaterThan(0);
    });

    it.each(files)("%s imports no data module as a value", (file) => {
        const source = readFileSync(join(dir, file), "utf8");
        for (const dataModule of AREA_DATA_MODULES) {
            const valueImport = new RegExp(`^import (?!type )[^;]*from "${dataModule}";`, "m");
            expect(source).not.toMatch(valueImport);
        }
    });

    it("check.ts loads the sample answers only with a dynamic import()", () => {
        const source = readFileSync(join(__dirname, "../../lib/area/check.ts"), "utf8");
        expect(source).toMatch(/import\("\.\/sample-answers"\)/);
        expect(source).not.toMatch(/^import [^;]*from "\.\/sample-answers";/m);
    });
});
