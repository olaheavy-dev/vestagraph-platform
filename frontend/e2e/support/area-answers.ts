import { readFileSync } from "node:fs";
import type { FoundAnswer } from "./area-api";

// The e2e steps build their answers from the same generated copies the page bundles (rule 2: no figure is typed here). A "real" answer
// for a postcode that is in no fixture is the sample's answer under another postcode.

type SampleFile = {
    postcodes: { postcode: string; nation: string; role?: string }[];
    unknownPostcodes: string[];
    area: { id: string; postcode: string; source: { label: string } }[];
};
type ResultFile = { postcodes: { postcode: string }[] };

const read = <T>(name: string) =>
    JSON.parse(readFileSync(`src/lib/generated/${name}.json`, "utf8")) as T;

export const sampleData = () => read<SampleFile>("postcode-area");
export const topicNames = () => read<{ topics: { key: string; name: string }[] }>("pilot-topics");

/** The sample postcode that is found, with its role "sample". */
export const sampleFoundPostcode = () => {
    const sample = sampleData().postcodes.find((entry) => entry.role === "sample");
    if (!sample) throw new Error("No sample postcode");
    return sample.postcode;
};

/** The postcode the sample data lists as unknown (a well-formed postcode it does not know). */
export const sampleUnknownPostcode = () => {
    const [unknown] = sampleData().unknownPostcodes;
    if (!unknown) throw new Error("No unknown sample postcode");
    return unknown;
};

/** A found answer for `postcode` that is not a sample, built from the sample's result and records. */
export function foundAnswerFor(postcode: string): FoundAnswer {
    const from = sampleFoundPostcode();
    const result = read<ResultFile>("area-result").postcodes.find(
        (entry) => entry.postcode === from,
    );
    const records = sampleData().area.filter((record) => record.postcode === from);
    return {
        state: "found",
        postcode,
        nation: "england",
        result: { ...result, postcode },
        records: records.map((record) => ({ ...record, postcode })),
    } as unknown as FoundAnswer;
}

/** A complete (FE-90) synthetic postcode that is in no fixture: an `NB` postcode that is not one of the samples. */
export const NON_SAMPLE_POSTCODE = "NB2 2AA";

type RegistryTopic = {
    key: string;
    name: string;
    kind: string;
    counted: boolean;
    checkInPerson?: string[];
    officialRoute?: { label: string; url?: string };
};
/** The topic registry (pilot-topics.json) as the page gets it. */
export const topicRegistry = () => read<{ topics: RegistryTopic[] }>("pilot-topics").topics;

type ResultEntry = {
    postcode: string;
    glance: {
        found: number;
        notKnown: number;
        coverageFound: number;
        coverageTotal: number;
        questions: { recordId: string; text: string }[];
    };
    distances: {
        recordId: string;
        metres: number | string;
        display: string;
        walkingMinutes?: number | string;
    }[];
    /** How far each no-record place search looked (TOPIC-09). */
    searchDistances: { recordId: string; metres: number | string; display: string }[];
    busesPerHour: {
        stopItemId: string;
        routeNumber: string;
        destination: string;
        hour: number;
        count: number;
    }[];
};
/** One sample postcode's engine output (area-result.json): the counts, questions and display distances the page quotes. */
export const areaResultFor = (postcode: string): ResultEntry => {
    const entry = read<{ postcodes: ResultEntry[] }>("area-result").postcodes.find(
        (e) => e.postcode === postcode,
    );
    if (!entry) throw new Error(`No area result for ${postcode}`);
    return entry;
};
