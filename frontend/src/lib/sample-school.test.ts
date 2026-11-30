import { describe, expect, it } from "vitest";
import areaResult from "./generated/area-result.json";
import postcodeArea from "./generated/postcode-area.json";
import { formatInspected, sampleSchool } from "./sample-school";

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
});
