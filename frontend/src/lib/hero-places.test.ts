import { describe, expect, it } from "vitest";
import {
    HERO_PIN_SLOTS,
    HERO_RING_CENTRE,
    HERO_RING_METRES,
    HERO_RING_RADIUS,
    HERO_VIEWBOX,
} from "@/components/art/HeroMapArt";
import type { GeneratedAreaResult } from "./fixtures/types/generated-area-result";
import type { PostcodeArea } from "./fixtures/types/postcode-area";
import areaResultJson from "./generated/area-result.json";
import postcodeAreaJson from "./generated/postcode-area.json";
import pilotTopics from "./generated/pilot-topics.json";
import {
    buildHeroPlaces,
    categoryLabel,
    heroPlaces,
    KIND_LABEL,
    splitDistance,
    stripSyntheticSuffix,
} from "./hero-places";

const areaResult = areaResultJson as unknown as GeneratedAreaResult;
const postcodeArea = postcodeAreaJson as unknown as PostcodeArea;
const generated = areaResult.postcodes[0]!;

describe("heroPlaces", () => {
    it("heroPlaces_sampleData_rowsAreTheGeneratedNearbyPlacesInOrder", () => {
        const { rows } = heroPlaces();
        expect(rows.map((r) => r.recordId)).toEqual(
            generated.nearbyPlaces.places.map((p) => p.recordId),
        );
        expect(rows.map((r) => r.display)).toEqual(
            generated.nearbyPlaces.places.map((p) => p.display),
        );
    });

    it("heroPlaces_sampleData_moreNearbyAndRingAreTheGeneratedValues", () => {
        const places = heroPlaces();
        expect(places.moreNearby).toBe(generated.nearbyPlaces.moreNearby);
        expect(places.ringDisplay).toBe(generated.nearbyPlaces.ringDisplay);
    });

    it("heroPlaces_sampleData_namesAreTheRecordLabelsWithoutTheSyntheticSuffix", () => {
        for (const row of heroPlaces().rows) {
            const label = postcodeArea.area.find((r) => r.id === row.recordId)?.label;
            expect(label).toBeDefined();
            expect(row.name).toBe(label!.replace(/ \(synthetic\)$/, ""));
            expect(row.name).not.toMatch(/synthetic/i);
        }
    });

    it("heroPlaces_sampleData_everyRowHasAWordedCategory", () => {
        for (const row of heroPlaces().rows)
            expect(row.category).toMatch(/^[A-Z][a-z]+( [a-z]+)*$/);
        expect(heroPlaces().rows.map((r) => r.category)).toEqual([
            "Bus stop",
            "Pharmacy",
            "Supermarket",
            "Primary school",
        ]);
    });

    it("heroPlaces_sampleData_pinsCarryTheNameCategoryAndDistanceOfEverySlot", () => {
        const { pins } = heroPlaces();
        const ids = new Set(HERO_PIN_SLOTS.desktop.map((s) => s.recordId));
        expect(new Set(pins.map((p) => p.recordId))).toEqual(ids);
        for (const slot of HERO_PIN_SLOTS.phone) expect(ids.has(slot.recordId)).toBe(true);
        const distances = new Map(generated.distances.map((d) => [d.recordId, d.display]));
        for (const pin of pins) {
            expect(pin.display).toBe(distances.get(pin.recordId));
            expect(pin.name).not.toMatch(/synthetic/i);
        }
    });

    it("heroPlaces_unknownPostcode_hasNoRowsAndNoCount", () => {
        const places = heroPlaces("ZZ1 1ZZ");
        expect(places.rows).toEqual([]);
        expect(places.pins).toEqual([]);
        expect(places.moreNearby).toBeUndefined();
    });
});

describe("buildHeroPlaces", () => {
    const withPlaces = (count: number, moreNearby: number): GeneratedAreaResult => {
        const copy = structuredClone(areaResult);
        const nearby = copy.postcodes[0]!.nearbyPlaces;
        nearby.places = nearby.places.slice(0, count) as typeof nearby.places;
        nearby.moreNearby = moreNearby;
        return copy;
    };

    it("buildHeroPlaces_fewerThanFourPlaces_inventsNoRow", () => {
        expect(buildHeroPlaces(withPlaces(2, 0), postcodeArea, "NB1 4XY").rows).toHaveLength(2);
        expect(buildHeroPlaces(withPlaces(0, 0), postcodeArea, "NB1 4XY").rows).toHaveLength(0);
    });

    it("buildHeroPlaces_countOfZero_isUndefinedNotZero", () => {
        expect(
            buildHeroPlaces(withPlaces(4, 0), postcodeArea, "NB1 4XY").moreNearby,
        ).toBeUndefined();
    });

    it("buildHeroPlaces_aNearbyTopicNotFound_isMarkedIncomplete", () => {
        const copy = structuredClone(areaResult);
        expect(buildHeroPlaces(copy, postcodeArea, "NB1 4XY").incomplete).toBe(false);
        copy.postcodes[0]!.topics.find((t) => t.key === "everyday-places")!.outcome = "not-known";
        expect(buildHeroPlaces(copy, postcodeArea, "NB1 4XY").incomplete).toBe(true);
    });

    it("buildHeroPlaces_missingDistance_isNotKnownNotZero", () => {
        const copy = structuredClone(areaResult);
        copy.postcodes[0]!.distances = [];
        const places = buildHeroPlaces(copy, postcodeArea, "NB1 4XY");
        expect(places.pins.length).toBeGreaterThan(0);
        expect(places.pins.every((p) => p.display === "Not known" && !p.known)).toBe(true);
    });

    it("buildHeroPlaces_aRecordWithNoRecordInTheSource_hasNoPin", () => {
        const area = structuredClone(postcodeArea);
        const record = area.area.find((r) => r.id === "NB1-4XY-AREA-AMENITY-1")!;
        record.status = "no-record-in-source";
        const pins = buildHeroPlaces(areaResult, area, "NB1 4XY").pins;
        expect(pins.some((p) => p.recordId === record.id)).toBe(false);
        expect(pins.length).toBe(HERO_PIN_SLOTS.desktop.length - 1);
    });

    it("buildHeroPlaces_aStaleRecord_keepsItsPin", () => {
        const area = structuredClone(postcodeArea);
        area.area.find((r) => r.id === "NB1-4XY-AREA-AMENITY-1")!.status = "stale";
        const pins = buildHeroPlaces(areaResult, area, "NB1 4XY").pins;
        expect(pins.some((p) => p.recordId === "NB1-4XY-AREA-AMENITY-1")).toBe(true);
    });
});

describe("categoryLabel", () => {
    it("categoryLabel_eachPin_isDerivedFromItsRecordsSubtypeStopTypeOrPhase", () => {
        const names = pilotTopics.subtypeNames as { [k: string]: string };
        const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
        for (const pin of heroPlaces().pins) {
            const record = postcodeArea.area.find((r) => r.id === pin.recordId)!;
            const value = record.value as { stopType?: string; phase?: string };
            const expected =
                record.subtype !== undefined
                    ? cap(names[record.subtype]!)
                    : value.stopType !== undefined
                      ? cap(value.stopType.replace(/-/g, " "))
                      : `${cap(value.phase!)} school`;
            expect(pin.category, pin.recordId).toBe(expected);
        }
    });

    it("categoryLabel_eachSlotCategory_hasItsWords", () => {
        const labels = HERO_PIN_SLOTS.desktop.map((s) =>
            categoryLabel(postcodeArea.area.find((r) => r.id === s.recordId)!),
        );
        expect(labels).toContain("Bus stop");
        expect(labels).toContain("Rail station");
        expect(labels).toContain("Place of worship");
        expect(labels).toContain("GP surgery");
        expect(labels).toContain("Police station");
        expect(labels).not.toContain(undefined);
    });
    it("KIND_LABEL_everyKind_hasAWord", () => {
        expect(Object.keys(KIND_LABEL).sort()).toEqual([
            "health",
            "parks",
            "schools",
            "shops",
            "transport",
        ]);
    });
    it("stripSyntheticSuffix_onlyTheTrailingSuffix", () => {
        expect(stripSyntheticSuffix("Mill Road supermarket (synthetic)")).toBe(
            "Mill Road supermarket",
        );
        expect(stripSyntheticSuffix("Plain name")).toBe("Plain name");
    });
});

// Review Focus 1, ruling R26: the DRAWING's ring is 400 m (the art's own constant); the 800 m of FE-97 is only the "+N" count.
describe("the pins against the drawn ring", () => {
    const { pins } = heroPlaces();
    const metres = (id: string) =>
        (postcodeArea.area.find((r) => r.id === id)!.value as { distanceMetres: number })
            .distanceMetres;
    for (const variant of ["desktop", "phone"] as const) {
        it(`pins_${variant}_areInsideTheDrawnRingExactlyWhenWithinTheRingMetres`, () => {
            const { width, height } = HERO_VIEWBOX[variant];
            const c = HERO_RING_CENTRE[variant];
            const r = HERO_RING_RADIUS[variant];
            expect(HERO_RING_METRES).toBe(400);
            for (const slot of HERO_PIN_SLOTS[variant]) {
                expect(pins.some((p) => p.recordId === slot.recordId)).toBe(true);
                const dx = ((slot.x * width) / 100 - c.x) / r.rx;
                const dy = ((slot.y * height) / 100 - c.y) / r.ry;
                expect(Math.hypot(dx, dy) <= 1, slot.recordId).toBe(
                    metres(slot.recordId) <= HERO_RING_METRES,
                );
            }
        });
    }
    it("ringCount_usesTheGeneratedRingNotTheDrawnOne", () => {
        expect(generated.nearbyPlaces.ringMetres).toBe(800);
        expect(heroPlaces().ringDisplay).toBe(generated.nearbyPlaces.ringDisplay);
    });
});

describe("splitDistance", () => {
    it("splitDistance_generatedDisplays_splitIntoNumberAndUnit", () => {
        expect(splitDistance("120 m")).toEqual({ value: "120", unit: "m" });
        expect(splitDistance("1,300 m")).toEqual({ value: "1,300", unit: "m" });
    });
    it("splitDistance_otherShape_isUndefined", () => {
        expect(splitDistance("Not known")).toBeUndefined();
    });
});

// WCAG 2.4.11 (a focused pin is not hidden by the card): the slot flags against the card's box, in each drawing's own units. The card
// sizes are the ones measured in the browser (e2e/parity/hero.spec.ts, P1-2): 220 by 222 at the bottom left of the 560 by 520 desktop
// panel, 22 in from the edges; 338 by 222 across the 358 by 400 phone panel, 10 in from the edges. A link is at least 44 by 44.
describe("the pin slots under the summary card", () => {
    const card = {
        desktop: { left: 22, right: 242, top: 520 - 22 - 222, bottom: 520 - 22 },
        phone: { left: 10, right: 348, top: 400 - 10 - 222, bottom: 400 - 10 },
    };
    for (const variant of ["desktop", "phone"] as const) {
        it(`slots_${variant}_areFlaggedExactlyWhenTheirLinkBoxMeetsTheCard`, () => {
            const { width, height } = HERO_VIEWBOX[variant];
            const c = card[variant];
            for (const slot of HERO_PIN_SLOTS[variant]) {
                const tipX = (slot.x * width) / 100;
                const tipY = (slot.y * height) / 100;
                const boxWidth = Math.max(44, 32 * slot.scale);
                const boxHeight = Math.max(44, 52 * slot.scale);
                const meets =
                    tipX - boxWidth / 2 < c.right &&
                    tipX + boxWidth / 2 > c.left &&
                    tipY - boxHeight < c.bottom &&
                    tipY > c.top;
                expect(slot.underCard === true, slot.recordId).toBe(meets);
            }
        });
    }
});
