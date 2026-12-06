import postcodeAreaJson from "@/lib/generated/postcode-area.json";
import type { PostcodeArea } from "@/lib/fixtures/types/postcode-area";
import type { AreaRecord } from "./types";
import { FIXED_LINKS } from "./fixed-links";
import { sourceStamp } from "./sources";

const records = (postcodeAreaJson as unknown as PostcodeArea).area as unknown as AreaRecord[];

describe("sourceStamp (founder, 6 Dec 2026, FE-107: the sample's own label, no official link)", () => {
    it("names every record's source by its own label, verbatim", () => {
        for (const record of records) {
            expect(sourceStamp(record).name).toBe(record.source.label);
        }
        expect(new Set(records.map((record) => sourceStamp(record).name)).size).toBeGreaterThan(10);
    });

    it("never names a real dataset on its own beside made-up figures (rule 1)", () => {
        for (const record of records) {
            expect(sourceStamp(record).name, record.id).toMatch(/^Synthetic sample, shaped like /);
        }
    });

    it("holds no link: a stamp is a name and an icon", () => {
        for (const record of records) expect("url" in sourceStamp(record)).toBe(false);
    });

    it("holds an icon for every topic", () => {
        for (const record of records)
            expect(sourceStamp(record).icon, record.topic).toMatch(/^(source-|document)/);
    });

    it("quotes a real record's label as it is", () => {
        const record = {
            ...(records[0] as AreaRecord),
            source: { ...(records[0] as AreaRecord).source, label: "Some other register" },
        };
        expect(sourceStamp(record).name).toBe("Some other register");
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
