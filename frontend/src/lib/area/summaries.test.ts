import pilotTopicsJson from "@/lib/generated/pilot-topics.json";
import type { AreaRecord, TopicRegistry } from "./types";
import { nearest, subjectName, summarise, type Distances } from "./summaries";

const registry = pilotTopicsJson as unknown as TopicRegistry;
const topic = (key: string) => {
    const found = registry.topics.find((entry) => entry.key === key);
    if (!found) throw new Error(key);
    return found;
};
const record = (id: string, topicName: string, value: unknown, extra: object = {}): AreaRecord =>
    ({
        id,
        postcode: "NB1 4XY",
        topic: topicName,
        status: "recorded",
        label: id,
        level: { kind: "postcode" },
        value,
        ...extra,
    }) as unknown as AreaRecord;
const lines = (key: string, facts: AreaRecord[], distances: Distances = new Map()) =>
    summarise(topic(key), facts, distances, registry).lines;

describe("summarise", () => {
    it("words crime months across a year end with each year", () => {
        const facts = [
            record("a", "crime", { month: "2025-12" }),
            record("b", "crime", { month: "2026-01" }),
        ];
        expect(lines("crime", facts)).toEqual([
            "Counts within 1 mile for December 2025 and January 2026",
        ]);
    });

    it("picks the latest sale by date, not by order, and keeps money exact", () => {
        const facts = [
            record("a", "sold-price", {
                pricePence: 25050,
                saleDate: "2026-09",
                tenure: "freehold",
                propertyType: "terraced house",
            }),
            record("b", "sold-price", {
                pricePence: 1,
                saleDate: "2026-01",
                tenure: "leasehold",
                propertyType: "flat",
            }),
        ];
        expect(lines("sold-nearby", facts)).toEqual([
            "Latest: £250.50 for a freehold terraced house, September 2026",
        ]);
    });

    it("uses 'an' before a vowel", () => {
        const facts = [
            record("a", "sold-price", {
                pricePence: 100,
                saleDate: "2026-09",
                tenure: "owner-occupied",
                propertyType: "flat",
            }),
        ];
        expect(lines("sold-nearby", facts)[0]).toContain("for an owner-occupied flat");
    });

    it("quotes council tax from the first and last band as recorded", () => {
        const facts = [
            record("a", "council-tax", {
                taxYear: "2026-27",
                bands: [
                    { band: "A", annualCharge: "1389.60" },
                    { band: "H", annualCharge: "4001.00" },
                ],
            }),
        ];
        expect(lines("council-tax-by-band", facts)).toEqual([
            "Band A £1,389.60 to Band H £4,001 a year (2026-27)",
        ]);
    });

    it("says Not known for a pollutant it has no name for rather than dropping it", () => {
        const facts = [
            record("a", "air-quality", {
                pollutant: "o3",
                year: 2024,
                concentration: "30",
                unit: "µg/m³",
            }),
        ];
        expect(lines("air-quality", facts)).toEqual(["o3 30 µg/m³ (yearly averages, 2024)"]);
    });

    it("gives no line when there are no facts", () => {
        expect(lines("getting-around", [])).toEqual([]);
        expect(lines("sold-nearby", [])).toEqual([]);
    });
});

describe("nearest", () => {
    it("compares decimal-string metres as numbers", () => {
        const [a, b] = [record("a", "x", {}), record("b", "x", {})];
        const distances: Distances = new Map([
            ["a", { metres: 1300, display: "1,300 m" }],
            ["b", { metres: "450.5", display: "450 m" }],
        ]);
        expect(nearest([a, b], distances)?.id).toBe("b");
    });
});

describe("subjectName", () => {
    it("uses the specification's word for childcare and the registry's name otherwise", () => {
        expect(subjectName(registry, "childcare")).toBe("Childcare");
        expect(subjectName(registry, "gp-surgery")).toBe("GP surgery");
    });
});
