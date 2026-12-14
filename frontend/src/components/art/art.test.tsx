import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import postcodeArea from "@/lib/generated/postcode-area.json";
import { BrandMark } from "./BrandMark";
import {
    HERO_PIN_SLOTS,
    HERO_RING_CENTRE,
    HERO_RING_METRES,
    HERO_RING_RADIUS,
    HERO_VIEWBOX,
    HeroMapArt,
} from "./HeroMapArt";
import { HeroPinGlyph, Icon, ICON_NAMES, type PinCategory } from "./Icon";
import { SchoolPinArt } from "./SchoolPinArt";
import { StepArt } from "./StepArt";

const markup = (ui: React.ReactElement) => render(ui).container.innerHTML;

const ART: Record<string, React.ReactElement> = {
    "hero desktop": <HeroMapArt variant="desktop" />,
    "hero phone": <HeroMapArt variant="phone" />,
    "step 1": <StepArt step={1} />,
    "step 2": <StepArt step={2} />,
    "step 3": <StepArt step={3} />,
    "school pin": <SchoolPinArt />,
    "brand mark": <BrandMark size={34} />,
};

describe("the board artwork is text-free (AGENTS.md rule 2)", () => {
    for (const [name, ui] of Object.entries(ART)) {
        it(`test_${name.replace(/ /g, "_")}_markup_hasNoTextNoImageNoHostNoDistance`, () => {
            const html = markup(ui);
            expect(html).not.toMatch(/<text|<image|<tspan/);
            expect(html).not.toMatch(/href=|https?:/);
            expect(html).not.toMatch(/\d[\d,]*\s?(m|metres|miles)\b/);
            // Colours come from variables. The brand mark's mask is plain white and black, which is not a colour of the drawing.
            if (name !== "brand mark") expect(html).not.toMatch(/#[0-9a-fA-F]{6}\b/);
        });
    }
});

describe("accessible names", () => {
    it("test_StepArt_label_isTheAccessibleName", () => {
        render(<StepArt step={2} label="Step two" />);
        expect(screen.getByRole("img", { name: "Step two" })).toBeInTheDocument();
    });
    it("test_labelledArt_defaultLabel_isTheBoardText", () => {
        for (const ui of [<HeroMapArt key="h" variant="phone" />, <StepArt key="s" step={1} />]) {
            const { unmount } = render(ui);
            expect(screen.getByRole("img")).toHaveAccessibleName();
            unmount();
        }
    });
    it("test_decorativeArt_isHiddenFromAssistiveTech", () => {
        for (const ui of [
            <BrandMark key="b" size={26} />,
            <SchoolPinArt key="s" />,
            <Icon key="i" name="chat" />,
            <HeroPinGlyph key="p" category="bus" />,
        ]) {
            const { container, unmount } = render(ui);
            expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
            expect(screen.queryByRole("img")).toBeNull();
            unmount();
        }
    });
});

describe("icons", () => {
    it.each([...ICON_NAMES])("test_Icon_%s_renders", (name) => {
        const { container } = render(<Icon name={name} />);
        expect(container.querySelectorAll("svg > *").length).toBeGreaterThan(0);
    });
    it.each([
        "bus",
        "rail",
        "shop",
        "school",
        "park",
        "health",
        "pharmacy",
        "police",
        "worship",
    ] as PinCategory[])("test_HeroPinGlyph_%s_renders", (category) => {
        const { container } = render(<HeroPinGlyph category={category} />);
        expect(container.querySelectorAll("g > *").length).toBeGreaterThan(0);
    });
});

describe("the batch 5 icons (FE-121 (1))", () => {
    const BATCH_5 = [
        "shield",
        "shield-check",
        "house",
        "map-folded",
        "panel",
        "sprout",
        "archive",
        "eye",
        "plug",
        "lock",
        "bolt",
        "speech-square",
    ] as const;
    it("test_ICON_NAMES_batch5_areAllRegistered", () => {
        for (const name of BATCH_5) expect(ICON_NAMES).toContain(name);
        expect(new Set(ICON_NAMES).size).toBe(ICON_NAMES.length);
    });
    it.each([...BATCH_5])("test_Icon_%s_isAnOutlineInTheSetsStyle", (name) => {
        const { container } = render(<Icon name={name} />);
        const svg = container.querySelector("svg")!;
        // The set's frame: 24 point grid, 1.75 stroke in the text colour, no fill.
        expect(svg).toHaveAttribute("viewBox", "0 0 24 24");
        expect(svg).toHaveAttribute("stroke-width", "1.75");
        expect(svg).toHaveAttribute("fill", "none");
        // Outline only: no child sets its own fill or stroke width.
        for (const el of svg.querySelectorAll("*")) {
            expect(el.getAttribute("fill"), name).toBeNull();
            expect(el.getAttribute("stroke-width"), name).toBeNull();
        }
    });
});

// The points a path passes through or bends towards (end points and curve control points), made absolute. Arc radii, rotation
// and flags are not positions, so only an arc's end point counts.
const PATH_ARGS: Record<string, number> = {
    M: 2,
    L: 2,
    H: 1,
    V: 1,
    C: 6,
    S: 4,
    Q: 4,
    T: 2,
    A: 7,
    Z: 0,
};
function pathPoints(d: string): [number, number][] {
    const tokens = d.match(/[A-Za-z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) ?? [];
    const points: [number, number][] = [];
    let [x, y, startX, startY, i] = [0, 0, 0, 0, 0];
    let command = "";
    const take = () => Number(tokens[i++]);
    // An arc flag is one digit, and SVG lets flags run into the next number ("a1 1 0 01 2 2").
    const flag = () => {
        const token = tokens[i]!;
        if (token.length > 1 && /^[01]/.test(token)) {
            tokens[i] = token.slice(1);
            return Number(token[0]);
        }
        i++;
        return Number(token);
    };
    while (i < tokens.length) {
        if (/^[A-Za-z]$/.test(tokens[i]!)) command = tokens[i++]!;
        const upper = command.toUpperCase();
        const relative = command !== upper;
        if (upper === "Z") {
            [x, y] = [startX, startY];
            continue;
        }
        const args: number[] = [];
        for (let k = 0; k < PATH_ARGS[upper]!; k++) {
            args.push(upper === "A" && (k === 3 || k === 4) ? flag() : take());
        }
        if (upper === "H") x = relative ? x + args[0]! : args[0]!;
        else if (upper === "V") y = relative ? y + args[0]! : args[0]!;
        else {
            const pairs = upper === "A" ? [args.slice(5)] : [];
            if (upper !== "A")
                for (let k = 0; k < args.length; k += 2) pairs.push(args.slice(k, k + 2));
            for (const [px, py] of pairs) {
                const point: [number, number] = relative ? [x + px!, y + py!] : [px!, py!];
                points.push(point);
            }
            [x, y] = relative
                ? [x + pairs.at(-1)![0]!, y + pairs.at(-1)![1]!]
                : [pairs.at(-1)![0]!, pairs.at(-1)![1]!];
        }
        if (upper === "H" || upper === "V") points.push([x, y]);
        if (upper === "M") {
            [startX, startY] = [x, y];
            command = relative ? "l" : "L";
        }
    }
    return points;
}

describe("every icon stays on the 24 point grid", () => {
    it("test_pathPoints_relativeAndArcs_areMadeAbsolute", () => {
        // Worked by hand: M2 3 -> (2,3); h4 -> (6,3); v2 -> (6,5); l-1 1 -> (5,6); a1 1 0 01 2 2 -> end (7,8); Z back to (2,3);
        // L20 21 -> (20,21).
        expect(pathPoints("M2 3h4v2l-1 1a1 1 0 01 2 2zL20 21")).toEqual([
            [2, 3],
            [6, 3],
            [6, 5],
            [5, 6],
            [7, 8],
            [20, 21],
        ]);
        expect(pathPoints("M26 4h1")).toContainEqual([26, 4]);
    });
    it.each([...ICON_NAMES])("test_Icon_%s_everyPointIsInsideTheGrid", (name) => {
        const { container } = render(<Icon name={name} />);
        const svg = container.querySelector("svg")!;
        const shapes = svg.querySelectorAll("path, rect, circle");
        expect(shapes.length, name).toBeGreaterThan(0);
        const points: [number, number][] = [];
        for (const el of shapes) {
            if (el.tagName === "path") points.push(...pathPoints(el.getAttribute("d") ?? ""));
            else if (el.tagName === "rect") {
                const [x, y, w, h] = ["x", "y", "width", "height"].map((a) =>
                    Number(el.getAttribute(a) ?? 0),
                );
                points.push([x!, y!], [x! + w!, y! + h!]);
            } else {
                const [cx, cy, r] = ["cx", "cy", "r"].map((a) => Number(el.getAttribute(a) ?? 0));
                points.push([cx! - r!, cy! - r!], [cx! + r!, cy! + r!]);
            }
        }
        for (const [px, py] of points) {
            expect(px, `${name} x`).toBeGreaterThanOrEqual(0);
            expect(px, `${name} x`).toBeLessThanOrEqual(24);
            expect(py, `${name} y`).toBeGreaterThanOrEqual(0);
            expect(py, `${name} y`).toBeLessThanOrEqual(24);
        }
    });
});

describe("hero pin slots", () => {
    const records = new Map(postcodeArea.area.map((r) => [r.id, r]));
    for (const variant of ["desktop", "phone"] as const) {
        it(`test_HERO_PIN_SLOTS_${variant}_recordIdsExistWithADistance`, () => {
            expect(HERO_PIN_SLOTS[variant].length).toBeGreaterThan(0);
            for (const slot of HERO_PIN_SLOTS[variant]) {
                const record = records.get(slot.recordId);
                expect(record, slot.recordId).toBeDefined();
                expect((record?.value as { distanceMetres?: number }).distanceMetres).toEqual(
                    expect.any(Number),
                );
                expect(slot.x).toBeGreaterThan(0);
                expect(slot.x).toBeLessThan(100);
                expect(slot.y).toBeGreaterThan(0);
                expect(slot.y).toBeLessThan(100);
            }
        });
        it(`test_HERO_PIN_SLOTS_${variant}_insideTheRingExactlyWhenWithinRingMetres`, () => {
            const { width, height } = HERO_VIEWBOX[variant];
            const c = HERO_RING_CENTRE[variant];
            const r = HERO_RING_RADIUS[variant];
            for (const slot of HERO_PIN_SLOTS[variant]) {
                const metres = (records.get(slot.recordId)?.value as { distanceMetres: number })
                    .distanceMetres;
                const dx = ((slot.x * width) / 100 - c.x) / r.rx;
                const dy = ((slot.y * height) / 100 - c.y) / r.ry;
                expect(Math.hypot(dx, dy) <= 1, slot.recordId).toBe(metres <= HERO_RING_METRES);
            }
        });
        it(`test_HERO_RING_${variant}_isInsideTheViewBox`, () => {
            expect(HERO_RING_CENTRE[variant].x).toBeGreaterThan(HERO_RING_RADIUS[variant].rx);
        });
    }
});

describe("the --art-* palette", () => {
    const css = readFileSync(join(__dirname, "../../styles/art-palette.css"), "utf8");
    const vars = (block: string) =>
        new Set([...block.matchAll(/(--art-[a-z0-9-]+):/g)].map((m) => m[1]));
    const light = css.slice(css.indexOf(":root {"), css.indexOf('[data-theme="dark"]'));
    const dark = css.slice(css.indexOf('[data-theme="dark"]'), css.indexOf("@media"));
    const system = css.slice(css.indexOf("@media"), css.indexOf(".vga-"));
    it("test_artPalette_everyVariableIsDefinedInLightAndBothDarkBlocks", () => {
        const used = new Set([...css.matchAll(/var\((--art-[a-z0-9-]+)\)/g)].map((m) => m[1]));
        expect(used.size).toBeGreaterThan(50);
        const [l, d, s] = [vars(light), vars(dark), vars(system)];
        for (const v of used) {
            expect(l.has(v), `light ${v}`).toBe(true);
            expect(d.has(v), `dark ${v}`).toBe(true);
            expect(s.has(v), `system dark ${v}`).toBe(true);
        }
    });
    it("test_globalsCss_importsTheArtPalette", () => {
        expect(readFileSync(join(__dirname, "../../app/globals.css"), "utf8")).toContain(
            "art-palette.css",
        );
    });
});
