import { describe, expect, it } from "vitest";
import areaResult from "./generated/area-result.json";
import postcodeArea from "./generated/postcode-area.json";
import { formatInspected, readQuality, sampleSchool } from "./sample-school";

describe("formatInspected", () => {
    it("formatInspected_yearAndMonth_givesMonthNameAndYear", () => {
        expect(formatInspected("2019-03")).toBe("Inspected March 2019");
    });
    it("formatInspected_notAMonth_isUndefinedNotAGuess", () => {
        expect(formatInspected("2019")).toBeUndefined();
        expect(formatInspected("2019-13")).toBeUndefined();
        expect(formatInspected(undefined)).toBeUndefined();
    });
});

describe("readQuality", () => {
    it("readQuality_rowMissingOrBroken_isUndefinedNotAGuess", () => {
        expect(readQuality(undefined)).toBeUndefined();
        expect(readQuality({})).toBeUndefined();
        expect(readQuality({ outcomes: [{ area: "Other", judgement: "Good" }] })).toBeUndefined();
        expect(readQuality({ outcomes: [{ area: "Quality of education" }] })).toBeUndefined();
    });
});

describe("sampleSchool", () => {
    it("sampleSchool_sampleData_readsEveryValueFromTheGeneratedFiles", () => {
        const school = sampleSchool();
        const record = postcodeArea.area.find((item) => item.id === "NB1-4XY-AREA-SCHOOL-1");
        const distance = areaResult.postcodes[0]?.distances.find(
            (d) => d.recordId === "NB1-4XY-AREA-SCHOOL-1",
        );
        expect(school.name).toBe(record?.label);
        expect(school.distance).toBe(distance?.display);
        expect(school.sourceName).toBe(record?.source.label);
        expect(school.sourceUrl).toBeUndefined(); // the sample record carries no citation URL
        expect(school.inspected).toMatch(/^Inspected [A-Z][a-z]+ \d{4}$/);
    });

    it("sampleSchool_sampleData_readsTheQualityRowAndInspectionSourceFromTheInspectionRecord", () => {
        const school = sampleSchool();
        const inspection = postcodeArea.area.find(
            (item) => item.id === "NB1-4XY-AREA-SCHOOL-INSPECTION-1",
        );
        const outcome = (
            inspection?.value as { outcomes: { area: string; judgement: string }[] }
        ).outcomes.find((o) => o.area === "Quality of education");
        expect(outcome).toBeDefined();
        expect(school.quality).toEqual({ label: outcome?.area, value: outcome?.judgement });
        expect(school.inspectionSourceName).toBe(inspection?.source.label);
        // The inspection's source is its own record's, not the school register's.
        expect(school.inspectionSourceName).not.toBe(school.sourceName);
    });
});
