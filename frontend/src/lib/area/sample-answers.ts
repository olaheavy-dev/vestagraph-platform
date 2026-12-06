import areaResultJson from "@/lib/generated/area-result.json";
import postcodeAreaJson from "@/lib/generated/postcode-area.json";
import type { GeneratedAreaResult } from "@/lib/fixtures/types/generated-area-result";
import type { PostcodeArea } from "@/lib/fixtures/types/postcode-area";
import type { AreaAnswer, Found } from "./types";

// Loaded with a dynamic import() only when a sample postcode is checked, so the generated copies stay out of every visitor's bundle.
// One conversion per JSON file, as sample-school.ts does: TypeScript widens a JSON import, and `make validate` checks the file.
const areaResult = areaResultJson as unknown as GeneratedAreaResult;
const postcodeArea = postcodeAreaJson as unknown as PostcodeArea;

/**
 * The sample data shaped as the API's answer: a postcode with a result is `found` (its entry in area-result.json as `result` and its
 * records), an unknown sample postcode is `notFound`, and any other postcode gives undefined (it is checked with the API).
 */
export function sampleAnswer(postcode: string): AreaAnswer | undefined {
    const result = areaResult.postcodes.find((entry) => entry.postcode === postcode);
    if (result) {
        const records = postcodeArea.area.filter((record) => record.postcode === postcode);
        // The generated types and the contract's describe the same files; the contract is the one the page reads.
        return {
            state: "found",
            postcode,
            nation: "england",
            result,
            records,
        } as unknown as Found;
    }
    if (postcodeArea.unknownPostcodes.includes(postcode)) return { state: "notFound" };
    return undefined;
}

/** The made-up town of a sample postcode, or null when the sample data names none. */
export function samplePlaceName(postcode: string): string | null {
    return postcodeArea.postcodes.find((entry) => entry.postcode === postcode)?.placeName ?? null;
}
