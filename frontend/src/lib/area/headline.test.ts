import pilotTopicsJson from "@/lib/generated/pilot-topics.json";
import { sampleAnswer } from "./sample-answers";
import type { Found, TopicRegistry } from "./types";
import { resultView } from "./view";

const registry = pilotTopicsJson as unknown as TopicRegistry;
const view = (postcode: string) =>
    resultView(sampleAnswer(postcode) as Found, registry, { sample: true, placeName: null });
const headlines = (postcode: string) =>
    Object.fromEntries(view(postcode).topics.map((row) => [row.key, row.headline]));

// Worked from the records in packages/fixtures/data/postcode-area.json and the `display` strings in packages/fixtures/generated/
// area-result.json, not from the code: each headline is a figure the row's own summary already quotes.
//   Getting around: the nearest stop is Mill Court bus stop, display "120 m".
//   Everyday places: pharmacy 250 m is nearer than the supermarket (400 m) and the GP surgery (650 m).
//   Schools: Millbrook Primary School, 450 m, phase "primary". Places of worship: St Anne's Church, 600 m.
//   Planning: the one application, 40 m, status "granted". Sold nearby: the latest sale (2026-07) is 18,400,000 pence = £184,000.
//   Council tax: band A "1440.00" and band H "4320.00". Affordability: ratio "8.44". Broadband: gigabitCapablePercent "86".
//   Air quality: the first record, nitrogen dioxide "21.4" µg/m³. Radon: "Class 2 (synthetic example)" in a 1,000 m grid square.
//   Deprivation: decile 3. Transport connectivity: score "61.07" (F1b: a score, so no decile ruler).
describe("the topic headline (NB1 4XY)", () => {
    it("quotes one figure for each topic that has one", () => {
        const h = headlines("NB1 4XY");
        const short = (key: string) => {
            const entry = h[key];
            return entry ? [entry.value, entry.caption] : null;
        };
        expect(short("getting-around")).toEqual(["120 m", "nearest stop"]);
        expect(short("everyday-places")).toEqual(["250 m", "pharmacy"]);
        expect(short("schools")).toEqual(["450 m", "primary"]);
        expect(short("places-of-worship")).toEqual(["600 m", "nearest"]);
        expect(short("planning-nearby")).toEqual(["40 m", "granted"]);
        expect(short("sold-nearby")).toEqual(["£184,000", "latest sale"]);
        expect(short("council-tax-by-band")).toEqual(["£1,440–£4,320", "per year"]);
        expect(short("housing-affordability")).toEqual(["8.44×", "price / earnings"]);
        expect(short("broadband")).toEqual(["86%", "coverage"]);
        expect(short("air-quality")).toEqual(["21.4", "µg/m³ NO₂"]);
        expect(short("radon")).toEqual(["Class 2", "1 km square"]);
        expect(short("deprivation")).toEqual(["3/10", "decile"]);
        expect(short("transport-connectivity")).toEqual(["61.07", "score, 0 to 100"]);
    });

    it("draws a decile ruler only for a record that holds a decile, and a bar only for a published percentage", () => {
        const h = headlines("NB1 4XY");
        expect(h.deprivation).toMatchObject({ decile: 3, percent: null });
        expect(h["transport-connectivity"]).toMatchObject({ decile: null, percent: null });
        expect(h.broadband).toMatchObject({ decile: null, percent: "86" });
        // Green space draws the answer's green-space bar (DA-48), the area package's whole percent of the published share ("94" in
        // postcode-area.json's homesWithinPercent), quoted from the answer, not worked out here.
        const bar = (sampleAnswer("NB1 4XY") as Found).result.greenSpaceBar;
        expect(h["green-space"]).toMatchObject({ decile: null, percent: String(bar?.percent) });
    });

    it("has no headline for a topic with no single figure (flood, crime, the Family view)", () => {
        const h = headlines("NB1 4XY");
        expect(h.flood).toBeNull();
        expect(h.crime).toBeNull();
        expect(h["family-view"]).toBeNull();
    });
});

describe("the topic headline (NB7 1RR, gaps)", () => {
    it("is never made for a topic whose record is a gap, so nothing reads as zero (rule 7)", () => {
        const h = headlines("NB7 1RR");
        for (const key of [
            "flood",
            "radon",
            "broadband",
            "sold-nearby",
            "housing-affordability",
            "air-quality",
            "transport-connectivity",
            "green-space",
        ])
            expect(h[key], key).toBeNull();
        for (const entry of Object.values(h))
            if (entry) expect(entry.value).not.toMatch(/^(0|£0|0%|0 m)$/);
    });
});

describe("the Schools headline caption on real data (6D review)", () => {
    const caption = (phase: string, kindLabel: string) => {
        const answer = structuredClone(sampleAnswer("NB1 4XY") as Found);
        const school = answer.records.find((r) => r.id === "NB1-4XY-AREA-SCHOOL-1")!;
        Object.assign(school.value as Record<string, unknown>, { phase, kindLabel });
        return resultView(answer, registry, { sample: true, placeName: null }).topics.find(
            (t) => t.key === "schools",
        )?.headline?.caption;
    };
    it.each([
        ["not-applicable", "School, special academy", "school, special academy"],
        ["16-plus", "School for ages 16 and over, academy", "school for ages 16 and over, academy"],
        [
            "middle-deemed-primary",
            "Middle school (deemed primary), academy",
            "middle school (deemed primary), academy",
        ],
    ])(
        "a %s school's caption quotes the answer's words, not the code",
        (phase, label, expected) => {
            expect(caption(phase, label)).toBe(expected);
        },
    );
    it("the sample keeps its phase word", () => {
        expect(headlines("NB1 4XY").schools?.caption).toBe("primary");
    });
});
