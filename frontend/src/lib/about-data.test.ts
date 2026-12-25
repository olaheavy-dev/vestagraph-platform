import { aboutTheData, formatDataFrom, type SourceRegister } from "./about-data";

// Worked from packages/fixtures/data/postcode-area.json and pilot-topics.json by hand (ABOUT-02 to ABOUT-05), not from the module.
const rows = () => aboutTheData();
const row = (key: string) => {
    const found = rows().find((entry) => entry.key === key);
    if (!found) throw new Error(`no row for ${key}`);
    return found;
};

describe("aboutTheData", () => {
    it("gives getting-around the NaPTAN-shaped and the BODS-shaped sources, each dated 2026-10-23", () => {
        // Records NB1-4XY-AREA-TRANSPORT-STOP-1 and the NB1-4XY bus-departures records.
        expect(row("getting-around").name).toBe("Getting around");
        expect(row("getting-around").sources.map((source) => [source.label, source.dates])).toEqual(
            [
                ["Synthetic sample, shaped like the NaPTAN stop data", ["2026-10-23"]],
                [
                    "Synthetic sample, shaped like the Bus Open Data Service timetable data",
                    ["2026-10-23"],
                ],
            ],
        );
    });

    it("gives schools an Ofsted-shaped source dated 2025-01 and 2026-10-23, oldest first", () => {
        // NB1-4XY-AREA-SCHOOL-INSPECTION-1 is dated 2025-01; the other inspection records 2026-10-23.
        const ofsted = row("schools").sources.find((source) => source.label.includes("Ofsted"));
        expect(ofsted?.dates).toEqual(["2025-01", "2026-10-23"]);
        expect(row("schools").dates).toEqual(["2025-01", "2026-10-23"]);
    });

    it("keeps places of worship to its own records and gives family view its three sources", () => {
        // Places of worship: the amenity records whose subtype is place-of-worship (an OpenStreetMap-shaped extract).
        expect(row("places-of-worship").sources.map((source) => source.label)).toEqual([
            "Synthetic sample, shaped like an OpenStreetMap extract",
        ]);
        // Family view: school, amenity (childcare and park only) and school-demand records.
        expect(row("family-view").sources.map((source) => source.label)).toEqual([
            "Synthetic sample, shaped like the Get Information about Schools register",
            "Synthetic sample, shaped like an OpenStreetMap extract",
            "Synthetic sample, shaped like the council school admissions statistics",
        ]);
    });

    it("carries the radon record's own UKradon link", () => {
        // The NB1-4XY radon record: link.url and link.text.
        expect(row("radon").links).toEqual([
            {
                url: "https://www.ukradon.org/services/address_search",
                text: "Get a radon report for an address from UKradon (paid)",
            },
        ]);
    });

    it("quotes what a record does not establish and its coverage, once each", () => {
        // NB1-4XY-AREA-TRANSPORT-STOP-1 (and its siblings share the same sentence).
        expect(row("getting-around").doesNotEstablish).toContain(
            "Stop locations do not establish timetables, frequency, journey times, fares or step-free access.",
        );
        expect(row("getting-around").coverage).toContain("Great Britain (not Northern Ireland)");
        for (const list of [row("getting-around").doesNotEstablish, row("getting-around").coverage])
            expect(new Set(list).size).toBe(list.length);
    });

    it("lets a verdict word into a limit sentence only where the sentence denies it", () => {
        // ABOUT-06: crime's "Not a safety rating …" has no whole word "safe"; a sentence that names one must deny it (green space's "…open, safe,
        // clean…" was the example until DA-58 removed green space, 24 Dec 2026).
        for (const entry of rows())
            for (const sentence of entry.doesNotEstablish)
                if (/\b(safe|verified|approved)\b/i.test(sentence))
                    expect(sentence, entry.key).toMatch(/\b(not|no)\b/i);
    });

    it("quotes the distance and walking methods, once each", () => {
        expect(row("getting-around").methods).toEqual([
            "straight-line from the postcode centre, synthetic",
            "routing over paths, synthetic",
        ]);
    });

    it("adds the nearest-edge method to the topics that list parks, quoted from the wording data (B7-12)", () => {
        // area-record-wording.json topics.amenity.edgeDistanceMethod, put into the sentence "Some distances are measured <method>." (B7-06).
        const sentence =
            "Some distances are measured to the nearest edge of the park, straight-line from the postcode centre.";
        expect(row("everyday-places").methods).toContain(sentence);
        expect(row("family-view").methods).toContain(sentence);
        expect(row("getting-around").methods).not.toContain(sentence);
    });

    it("records no link, licence or attribution for any source without a register", () => {
        for (const entry of rows())
            for (const source of entry.sources) {
                expect(source.link).toEqual({ kind: "not-recorded" });
                expect(source.licence).toEqual({ kind: "not-recorded" });
                expect(source.attribution).toEqual({ kind: "not-recorded" });
                expect(source.sample).toBe(true);
            }
    });

    it("turns a source's licence to recorded when the register has an entry for its label", () => {
        const label = "Synthetic sample, shaped like the NaPTAN stop data";
        const register: SourceRegister = new Map([[label, { licence: "A test licence" }]]);
        const naptan = aboutTheData(register)
            .find((entry) => entry.key === "getting-around")
            ?.sources.find((source) => source.label === label);
        expect(naptan?.licence).toEqual({ kind: "recorded", value: "A test licence" });
        expect(naptan?.link).toEqual({ kind: "not-recorded" });
    });

    it("has no row for a topic with no sample records", () => {
        // Noise, ground and mining, the council tax band of a home and the others have no record in postcode-area.json.
        const keys = rows().map((entry) => entry.key);
        for (const absent of [
            "noise",
            "ground-and-mining",
            "council-tax-band-home",
            "energy-certificate-home",
            "mobile-by-network",
        ])
            expect(keys).not.toContain(absent);
    });

    it("lists the topics in pilot-topics.json order", () => {
        expect(rows().map((entry) => entry.key)).toEqual([
            "getting-around",
            "everyday-places",
            "places-of-worship",
            "schools",
            "family-view",
            "planning-nearby",
            "flood",
            "crime",
            "sold-nearby",
            "broadband",
            "radon",
            "council-tax-by-band",
            "housing-affordability",
            "deprivation",
            "transport-connectivity",
        ]);
    });
});

describe("formatDataFrom", () => {
    it("joins a month and a full date with 'and'", () => {
        expect(formatDataFrom(["2025-01", "2026-10-23"])).toBe("January 2025 and 23 October 2026");
    });
    it("writes a full date as day, month name and year", () => {
        expect(formatDataFrom(["2026-10-23"])).toBe("23 October 2026");
    });
    it("writes a year alone as the year, with no month invented", () => {
        expect(formatDataFrom(["2022"])).toBe("2022");
    });
    it("joins three dates with commas and a final 'and'", () => {
        expect(formatDataFrom(["2022", "2025-01", "2026-10-23"])).toBe(
            "2022, January 2025 and 23 October 2026",
        );
    });
    it("says nothing for no dates", () => {
        expect(formatDataFrom([])).toBe("");
    });
});
