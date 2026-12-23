import postcodeAreaJson from "./generated/postcode-area.json";
import pilotTopicsJson from "./generated/pilot-topics.json";
import wordingJson from "./generated/area-record-wording.json";
import type { AreaRecordWording } from "./fixtures/types/area-record-wording";
import type { PilotTopics } from "./fixtures/types/pilot-topics";
import type { PostcodeArea } from "./fixtures/types/postcode-area";

// About the data (FE-106, ABOUT-01 to ABOUT-09): the rows are built from the bundled copies of the sample data, so every label, date and
// sentence is quoted from a record and none is typed here (AGENTS.md rules 1 and 2). One conversion per JSON file, as sample-answers.ts does.
// The area result has its own source table (labels to real names and links); see the source-table decision issue before the two are joined.
const postcodeArea = postcodeAreaJson as unknown as PostcodeArea;
const pilotTopics = pilotTopicsJson as unknown as PilotTopics;
const wording = wordingJson as unknown as AreaRecordWording;

/** Where a source's link, licence and attribution come from. Today every value is "not-recorded"; group B's licence register (DA-05) will
 *  supply them through `SourceRegister` without changing the page. */
export type Recorded<T> = { kind: "recorded"; value: T } | { kind: "not-recorded" };

export interface SourceFacts {
    /** The record's `source.label`, verbatim. */
    label: string;
    /** Distinct `source.date` values, oldest first, as recorded ("2025-01", "2026-10-23"). */
    dates: string[];
    /** `source.synthetic`: true when every record of the source is synthetic. */
    sample: boolean;
    /** The official page: `source.citationUrl` when a record has one, else the register, else not recorded. */
    link: Recorded<string>;
    licence: Recorded<string>;
    attribution: Recorded<string>;
}

export interface TopicRow {
    /** pilot-topics.json `key`. */
    key: string;
    /** pilot-topics.json `name`. */
    name: string;
    /** Every distinct date of the topic's sources, oldest first. */
    dates: string[];
    /** In first-seen order across the topic's records. */
    sources: SourceFacts[];
    /** Distinct record `doesNotEstablish`. */
    doesNotEstablish: string[];
    /** Distinct record `coverage`. */
    coverage: string[];
    /** Distinct `value.distanceMethod` and `value.walkingMethod`. */
    methods: string[];
    /** Distinct record `link`. */
    links: { url: string; text: string }[];
}

/** Later: one entry per source label, read from the licence register (DA-05). Empty today. */
export type SourceRegister = ReadonlyMap<
    string,
    { link?: string; licence?: string; attribution?: string }
>;

type AreaRecord = PostcodeArea["area"][number];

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

const recorded = (value: string | undefined): Recorded<string> =>
    value === undefined ? { kind: "not-recorded" } : { kind: "recorded", value };

const distinct = (values: readonly string[]): string[] => [...new Set(values)];

/** A topic's records: the topic is one of its `recordTopics` and, for a record that has a subtype, the subtype is one of its `recordSubtypes` (when it lists any). */
function recordsOf(topic: PilotTopics["topics"][number]): AreaRecord[] {
    const subtypes: readonly string[] | undefined = topic.recordSubtypes;
    return postcodeArea.area.filter((record) => {
        if (!(topic.recordTopics as readonly string[]).includes(record.topic)) return false;
        const subtype = (record as { subtype?: string }).subtype;
        return subtypes === undefined || subtype === undefined || subtypes.includes(subtype);
    });
}

function sourcesOf(records: readonly AreaRecord[], register: SourceRegister): SourceFacts[] {
    const labels = distinct(records.map((record) => record.source.label));
    return labels.map((label) => {
        const own = records.filter((record) => record.source.label === label);
        const entry = register.get(label);
        const citation = own.find((record) => record.source.citationUrl !== undefined)?.source
            .citationUrl;
        return {
            label,
            dates: distinct(own.map((record) => record.source.date)).sort(),
            sample: own.every((record) => record.source.synthetic),
            link: recorded(citation ?? entry?.link),
            licence: recorded(entry?.licence),
            attribution: recorded(entry?.attribution),
        };
    });
}

function methodsOf(records: readonly AreaRecord[]): string[] {
    const found: string[] = [];
    for (const record of records) {
        const value = record.value as Record<string, unknown> | undefined;
        for (const key of ["distanceMethod", "walkingMethod"])
            if (typeof value?.[key] === "string") found.push(value[key] as string);
    }
    return distinct(found);
}

/**
 * The nearest-edge method (B7-12, DA-51): a topic that lists parks says that some distances are measured to a park's nearest edge, quoted
 * from the wording data's `edgeDistanceMethod`, never typed here. About the data is the same for every postcode, so it states the general method.
 */
function edgeMethodOf(topic: PilotTopics["topics"][number]): string[] {
    const subtypes: readonly string[] = topic.recordSubtypes ?? [];
    const method = wording.topics.amenity?.edgeDistanceMethod;
    return subtypes.includes("park") && method ? [`Some distances are measured ${method}.`] : [];
}

/** One row for each topic, in pilot-topics.json order, that has a record in the sample. A topic with none has no row. */
export function aboutTheData(register: SourceRegister = new Map()): TopicRow[] {
    const rows: TopicRow[] = [];
    for (const topic of pilotTopics.topics) {
        const records = recordsOf(topic);
        if (records.length === 0) continue;
        const sources = sourcesOf(records, register);
        const links = records.flatMap((record) => (record.link ? [record.link] : []));
        rows.push({
            key: topic.key,
            name: topic.name,
            dates: distinct(sources.flatMap((source) => source.dates)).sort(),
            sources,
            doesNotEstablish: distinct(records.map((record) => record.doesNotEstablish)),
            coverage: distinct(records.map((record) => record.coverage)),
            methods: distinct([...methodsOf(records), ...edgeMethodOf(topic)]),
            links: [...new Map(links.map((link) => [link.url + "\n" + link.text, link])).values()],
        });
    }
    return rows;
}

function formatDate(date: string): string {
    const [year, month, day] = date.split("-");
    const name = month === undefined ? undefined : MONTHS[Number(month) - 1];
    if (name === undefined) return date;
    return day === undefined ? `${name} ${year}` : `${Number(day)} ${name} ${year}`;
}

/** "January 2025 and 23 October 2026": from recorded dates only, never typed. A year alone stays a year (no month invented). */
export function formatDataFrom(dates: readonly string[]): string {
    const parts = dates.map(formatDate);
    if (parts.length <= 1) return parts.join("");
    return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}
