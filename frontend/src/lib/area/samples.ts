import postcodeAreaJson from "@/lib/generated/postcode-area.json";
import type { PostcodeArea } from "@/lib/fixtures/types/postcode-area";
import type { SampleSet } from "./types";

// Server and tests only: the browser receives the set as a prop and never imports the generated data (client-bundle.test.ts).
const postcodeArea = postcodeAreaJson as unknown as PostcodeArea;

/**
 * Which postcodes are samples (agent's call 2): the postcodes in the sample data in England, and its unknown postcodes. `default`
 * is the one whose role is "sample", the target of `#sample`.
 */
export function sampleSet(): SampleSet {
    const england = postcodeArea.postcodes.filter((entry) => entry.nation === "england");
    const sample = england.find((entry) => entry.role === "sample");
    if (!sample) throw new Error("The sample data names no postcode with the role sample.");
    return {
        postcodes: [...england.map((entry) => entry.postcode), ...postcodeArea.unknownPostcodes],
        default: sample.postcode,
    };
}
