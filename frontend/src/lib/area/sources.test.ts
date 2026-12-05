import postcodeAreaJson from "@/lib/generated/postcode-area.json";
import type { PostcodeArea } from "@/lib/fixtures/types/postcode-area";
import type { AreaRecord } from "./types";
import { FIXED_LINKS } from "./fixed-links";
import { sourceStamp } from "./sources";

const records = (postcodeAreaJson as unknown as PostcodeArea).area as unknown as AreaRecord[];
const STATUS_WORDS = /\b(cached|old|unavailable|fallback|live|stale|updated|checked)\b/i;

describe("sourceStamp", () => {
    it("gives every source label in the bundled sample data a stamp with a name", () => {
        const labels = new Set(records.map((record) => record.source.label));
        expect(labels.size).toBeGreaterThan(10);
        for (const record of records) {
            const stamp = sourceStamp(record);
            expect(stamp.name, record.source.label).not.toBe("");
            expect(stamp.name, record.source.label).not.toMatch(/^Synthetic/);
        }
    });

    it("holds no status word and no date in a name", () => {
        for (const record of records) {
            const { name } = sourceStamp(record);
            expect(name).not.toMatch(STATUS_WORDS);
            expect(name).not.toMatch(/\d{4}/);
        }
    });

    it("has a url that is null or https", () => {
        for (const record of records) {
            const { url } = sourceStamp(record);
            expect(url === null || url.startsWith("https://"), String(url)).toBe(true);
        }
    });

    it("names the sources as the boards draw them", () => {
        const nameOf = (topic: string) => {
            const record = records.find((entry) => entry.topic === topic);
            if (!record) throw new Error(topic);
            return sourceStamp(record).name;
        };
        expect(nameOf("transport-stop")).toBe("NaPTAN");
        expect(nameOf("bus-departures")).toBe("Bus Open Data Service");
        expect(nameOf("amenity")).toBe("OpenStreetMap");
        expect(nameOf("school")).toBe("Department for Education");
        expect(nameOf("school-inspection")).toBe("Ofsted");
        expect(nameOf("planning")).toBe("Planning Data");
        expect(nameOf("flood-risk-postcode")).toBe("Environment Agency");
        expect(nameOf("crime")).toBe("police.uk");
        expect(nameOf("sold-price")).toBe("HM Land Registry");
        expect(nameOf("broadband-coverage")).toBe("Ofcom");
        expect(nameOf("air-quality")).toBe("Defra");
        expect(nameOf("radon")).toBe("BGS and UKHSA");
        expect(nameOf("council-tax")).toBe("MHCLG");
        expect(nameOf("deprivation-rank")).toBe("MHCLG");
        expect(nameOf("affordability")).toBe("Office for National Statistics");
        expect(nameOf("transport-connectivity")).toBe("Department for Transport");
        expect(nameOf("green-space")).toBe("Natural England");
    });

    it("shows an unknown source by its own label, with no link and no invented name", () => {
        const record = {
            ...(records[0] as AreaRecord),
            source: { ...(records[0] as AreaRecord).source, label: "Some other register" },
        };
        expect(sourceStamp(record)).toMatchObject({ name: "Some other register", url: null });
    });
});

describe("FIXED_LINKS", () => {
    it("points flood warnings at GOV.UK (AREA-14)", () => {
        expect(FIXED_LINKS.floodWarnings.url).toBe("https://check-for-flooding.service.gov.uk/");
        expect(FIXED_LINKS.floodWarnings.text).toBe("Check GOV.UK flood warnings ↗");
    });
    it("holds https links for every fixed row", () => {
        for (const link of [
            FIXED_LINKS.floodWarnings,
            FIXED_LINKS.longTermFlood,
            FIXED_LINKS.councilPlanning,
            FIXED_LINKS.ukradon,
        ]) {
            expect(link.url).toMatch(/^https:\/\//);
            expect(link.text).not.toBe("");
        }
    });
    it("builds the Google Maps link with the postcode encoded, in the body of the link only", () => {
        const url = FIXED_LINKS.googleMaps("NB1 4XY");
        expect(url).toBe("https://www.google.com/maps/search/?api=1&query=NB1%204XY");
    });
    it("offers no satellite link: Google's documented URLs need coordinates (agent's call 9)", () => {
        expect("googleSatellite" in FIXED_LINKS).toBe(false);
    });
});
