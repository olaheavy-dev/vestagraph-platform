import type { GeneratedAreaResult } from "./fixtures/types/generated-area-result";
import type { PostcodeArea } from "./fixtures/types/postcode-area";
import areaResultJson from "./generated/area-result.json";
import postcodeAreaJson from "./generated/postcode-area.json";

// The generated copies, read through the Task 2 contract types. TypeScript widens a JSON import (a literal 1 becomes number, a
// tuple becomes an array), so it cannot check the file against the type; the schema validator (`make validate`) does, and this one
// conversion per file is the only place the types are applied.
const areaResult = areaResultJson as unknown as GeneratedAreaResult;
const postcodeArea = postcodeAreaJson as unknown as PostcodeArea;

/** A record's `value` is free-form in the contract; read one named text field without assuming its shape. */
function textField(value: unknown, key: string): string | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const field = (value as Record<string, unknown>)[key];
    return typeof field === "string" ? field : undefined;
}

// The "How to read a result" showcase's Schools card (FE-36, LAND-09, LAND-13). Every value is read from the generated copies of
// the sample data and the area result (AGENTS.md rule 2): the card types no figure. A value the files do not hold is undefined,
// and the card says "Not known", never zero (rule 7).
const SCHOOL_ID = "NB1-4XY-AREA-SCHOOL-1";
// The key that picks the outcome row out of the inspection record; the words shown are the record's own.
const QUALITY_AREA = "Quality of education";
/** The words of the quality row's label, for the card to show when the data holds no judgement ("Not known"). */
export const QUALITY_LABEL = QUALITY_AREA;

const MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];

/** "2019-03" as "Inspected March 2019" (the board's form). Anything that is not a year and a month gives undefined. */
export function formatInspected(date: string | undefined): string | undefined {
    const match = /^(\d{4})-(\d{2})$/.exec(date ?? "");
    const month = match ? MONTHS[Number(match[2]) - 1] : undefined;
    return match && month ? `Inspected ${month} ${match[1]}` : undefined;
}

/**
 * The inspection's "Quality of education" row, label and judgement both as the record holds them (never typed here). Anything
 * the record does not hold gives undefined, and the card then says "Not known" (rule 7).
 */
export function readQuality(value: unknown): { label: string; value: string } | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const outcomes = (value as Record<string, unknown>).outcomes;
    if (!Array.isArray(outcomes)) return undefined;
    for (const outcome of outcomes) {
        if (textField(outcome, "area") === QUALITY_AREA) {
            const judgement = textField(outcome, "judgement");
            return judgement ? { label: QUALITY_AREA, value: judgement } : undefined;
        }
    }
    return undefined;
}

export interface SampleSchool {
    name: string | undefined;
    /** The postcode the sample area is around, from the school record. */
    postcode: string | undefined;
    distance: string | undefined;
    inspected: string | undefined;
    sourceName: string | undefined;
    /** The record's own citation URL; undefined when the data has none (no link is then shown). */
    sourceUrl: string | undefined;
    /** The inspection record's "Quality of education" row: the area's name and the judgement, from the data. */
    quality: { label: string; value: string } | undefined;
    /** The inspection record's own source label (the stamp on the card), not the school register's. */
    inspectionSourceName: string | undefined;
}

export function sampleSchool(): SampleSchool {
    const school = postcodeArea.area.find((item) => item.id === SCHOOL_ID);
    const inspection = postcodeArea.area.find(
        (item) =>
            item.topic === "school-inspection" &&
            textField(item.value, "schoolItemId") === SCHOOL_ID,
    );
    const distance = areaResult.postcodes
        .flatMap((postcode) => postcode.distances)
        .find((d) => d.recordId === SCHOOL_ID);
    return {
        name: school?.label,
        postcode: school?.postcode,
        distance: distance?.display,
        inspected: formatInspected(textField(inspection?.value, "inspectionDate")),
        sourceName: school?.source.label,
        sourceUrl: school?.source.citationUrl,
        quality: readQuality(inspection?.value),
        inspectionSourceName: inspection?.source.label,
    };
}
