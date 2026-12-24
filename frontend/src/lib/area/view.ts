import { councilRentLine } from "./council-rent";
import type { IconName } from "@/components/art/Icon";
import { CHECK_THIS_IN_TOPIC, ROUTE_ONLY_WORDS, SOURCE_FAILED } from "./route-only-words";
import { FIXED_LINKS } from "./fixed-links";
import { greenSpaceHeadline, headlineFor, type Headline } from "./headline";
import { compareMetres, levelLine, NOT_KNOWN, plainName } from "./format";
import { sourceStamp, type SourceStamp } from "./sources";
import {
    isFact,
    kindLabelOf,
    namedRecords,
    nearest,
    subjectName,
    summarise,
    valuesOf,
    type Distances,
    type RegistryTopic,
} from "./summaries";
import type { AreaRecord, Found, TopicRegistry } from "./types";

// The result of a check as a view: counts, rows, gaps, places and details, built from the answer and the topic registry by tested
// pure functions. The components only draw it (design, "Approaches"). Nothing here calculates a figure that is shown (rule 2): it
// selects records, compares engine-made distances as exact decimals, and words what the records hold. A missing value reads
// "Not known" (rule 7).

export type Link = { text: string; url: string };
export type GapStatus = "no-record-in-source" | "not-covered" | "source-failed";
export type GapLine = {
    recordId: string;
    topicKey: string;
    /** What the gap belongs to: the topic's name ("Flood risk by postcode" for the flood record). */
    heading: string;
    status: GapStatus;
    label: string;
    reassurance: string | null;
};
export type CheckThisRow = { id: string; title: string; text: string; link: Link };
export type TopicRowView = {
    key: string;
    name: string;
    outcome: "found" | "not-known" | "not-covered" | "uncounted";
    lines: string[];
    level: string | null;
    /** Gap lines drawn under the row itself (an everyday place with no record), each in the row's own words. */
    gaps: GapLine[];
    checkThis: CheckThisRow[];
    links: Link[];
    stamps: SourceStamp[];
    note: string | null;
    /** The right-aligned headline figure, quoted from the records (headline.ts), or null when there is none to quote. */
    headline: Headline | null;
};
export type RouteOnlyRow = {
    key: string;
    name: string;
    marker: string;
    text: string;
    officialLink: { text: string; url: string | null };
    vestagraphLink: { text: string; href: string } | null;
};
export type GlanceFigure = {
    slot: "bus-stop" | "rail-station" | "gp-surgery" | "primary-school";
    recordId: string | null;
    name: string | null;
    display: string | null;
    /** The engine's walking time ("2 min walk"), only where the answer holds one. */
    walking: string | null;
    stamp: SourceStamp | null;
};
export type GlanceView = {
    found: number;
    notKnown: number;
    coverageFound: number;
    coverageTotal: number;
    questions: { recordId: string; topicKey: string | null; text: string }[];
    figures: GlanceFigure[];
};
export type PlaceView = {
    recordId: string;
    name: string;
    kind: string;
    icon: IconName;
    display: string;
    walking: string;
    stamp: SourceStamp;
    /** The place's distance bar as a whole percent of the farthest held place, quoted from the answer (DA-48), or null with none. */
    bar: number | null;
    /**
     * How this place's distance was measured, quoted from its record, only when it is not the straight line from the postcode centre
     * that the panel says for every place (a park measured to its nearest edge, DA-51); null otherwise.
     */
    method: string | null;
};
export type CouncilRef = { name: string; code: string | null };
export type ResultView = {
    postcode: string;
    placeName: string | null;
    sample: boolean;
    glance: GlanceView;
    topics: TopicRowView[];
    notYetCovered: RouteOnlyRow[];
    gaps: GapLine[];
    /** True when a gap is not already drawn under its own row (so the "Gaps on this page" list is worth showing). */
    showGapsSection: boolean;
    places: PlaceView[];
    checkInPerson: { topicKey: string; topicName: string; items: string[] }[];
    howWeGotThis: {
        widerAreas: string[];
        lines: {
            topicKey: string;
            name: string;
            stamps: SourceStamp[];
            links: Link[];
            /** The records' own limits, for the topics whose specifications put the limit here and not in the topic (FE-34). */
            limits: string[];
        }[];
    };
    everySourceUnavailable: boolean;
    council: CouncilRef | null;
    /** True when the place search reaches into another nation, quoted from the answer (AREA-32, AREA-35). */
    crossesBorder: boolean;
    /**
     * The "nearby places held" count, quoted from the answer (DA-48), or null when the place data is missing or failed: the count is
     * then hidden, never shown as 0 (founder, DA-48 note: "Hide the count"). A real 0 (the sources answered and held no place) is 0.
     */
    placesHeld: number | null;
    /**
     * The licence attribution lines of the places listed, each once, quoted from the answer's source stamps (DA-49, 6C). Empty for the
     * sample, whose records carry none: the page never types a licence line itself.
     */
    placesAttribution: string[];
    /**
     * The one stale line of each place topic whose source is past its allowed age (DA-54, #668), quoted from the records' `staleNote`,
     * each once. Empty when no place source is late (and for the sample).
     */
    placesStale: string[];
    /** The places' own distance methods that are not the straight line the page says (`PlaceView.method`), each once (DA-51, 7D). */
    otherDistanceMethods: string[];
};

// The area figures the answer carries (DA-48). The contract requires them, but an older answer may not hold them, so they are read as
// optional and their absence means no count and no bars (rule 7).
type AreaFigures = {
    heldPlaces?: Found["result"]["heldPlaces"];
    greenSpaceBar?: Found["result"]["greenSpaceBar"];
};

const PLACE_TOPICS: readonly string[] = ["transport-stop", "amenity", "school"];
// The statuses that say the place sources answered: a record held (or held but stale), or the source looked and held none.
const ANSWERED: readonly string[] = ["recorded", "stale", "no-record-in-source"];

/**
 * The places-held count to show, or null to hide it: the answer's count only when it carries one, it holds at least one place record,
 * and every place record says its source answered. A failed or uncovered place source (or no place record at all) would make the count
 * look smaller than it is, so the count is hidden then.
 */
function placesHeldOf(records: AreaRecord[], figures: AreaFigures): number | null {
    if (figures.heldPlaces === undefined) return null;
    const places = records.filter((record) => PLACE_TOPICS.includes(record.topic));
    if (places.length === 0) return null;
    return places.every((record) => ANSWERED.includes(record.status))
        ? figures.heldPlaces.count
        : null;
}

const capital = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

/** The records that belong to a topic, in the order of the topic's `recordTopics`. */
export function recordsFor(topic: RegistryTopic, records: AreaRecord[]): AreaRecord[] {
    const picked = records.filter((record) => {
        if (!topic.recordTopics.includes(record.topic)) return false;
        if (topic.recordSubtypes && record.subtype !== undefined) {
            return topic.recordSubtypes.includes(record.subtype);
        }
        return true;
    });
    // In the order of the topic's `recordTopics`, so a row's stamps read as the board draws them.
    return picked.sort(
        (a, b) => topic.recordTopics.indexOf(a.topic) - topic.recordTopics.indexOf(b.topic),
    );
}

const shownTopics = (registry: TopicRegistry) =>
    registry.topics.filter((topic) => topic.kind !== "route-only");

function topicOf(record: AreaRecord, registry: TopicRegistry): RegistryTopic | undefined {
    return shownTopics(registry).find((topic) => recordsFor(topic, [record]).length > 0);
}

function stampsOf(records: AreaRecord[]): SourceStamp[] {
    const byName = new Map<string, SourceStamp>();
    for (const record of records) {
        const stamp = sourceStamp(record);
        // The same source named twice shows once.
        if (!byName.has(stamp.name)) byName.set(stamp.name, stamp);
    }
    return [...byName.values()];
}

const GAP_STATUSES: readonly string[] = ["no-record-in-source", "not-covered", "source-failed"];
const isGap = (record: AreaRecord): boolean => GAP_STATUSES.includes(record.status);

/**
 * A place search's "no record" label with the distance the search looked, quoted from the answer (TOPIC-09): "No supermarket found in
 * this source" reads "No supermarket found within 3.1 miles in this source". A "nearby" label is left as it is. The distance is the answer's own `display` string; nothing is worked out here (rule 2).
 */
function withSearchDistance(label: string, distance: string | undefined): string {
    // A label that already says how far it looked is left alone, so the distance is never said twice. A label with no " in this source"
    // to put it in is left as it is too: the page adds no wording of its own (the distance stays in `searchDistance`).
    if (distance === undefined || label.includes(" within ")) return label;
    // A "nearby" label ("No sold prices nearby in this source") is the record's own wording, which REPORT-11 and the compare page quote
    // as it stands, so only a label like "No supermarket found in this source" (TOPIC-09's example) takes the distance.
    if (label.includes(" nearby ")) return label;
    if (label.includes(" in this source")) {
        return label.replace(" in this source", ` within ${distance} in this source`);
    }
    return label;
}

function gapLine(
    record: AreaRecord,
    topic: RegistryTopic,
    searched: ReadonlyMap<string, string> = new Map(),
): GapLine {
    const heading = record.topic === "flood-risk-postcode" ? "Flood risk by postcode" : topic.name;
    const base = { recordId: record.id, topicKey: topic.key, heading };
    if (record.status === "source-failed") {
        return {
            ...base,
            status: "source-failed",
            label: SOURCE_FAILED.label,
            reassurance:
                record.topic === "flood-risk-postcode"
                    ? `${SOURCE_FAILED.reassurance} ${SOURCE_FAILED.flood}`
                    : SOURCE_FAILED.reassurance,
        };
    }
    if (record.status === "not-covered") {
        return {
            ...base,
            status: "not-covered",
            label: "Not covered for this area",
            reassurance: record.label,
        };
    }
    // "no-record-in-source" quotes the record's own label (design, agent's call 10).
    return {
        ...base,
        status: "no-record-in-source",
        label: withSearchDistance(record.label, searched.get(record.id)),
        reassurance: null,
    };
}

/** A gap drawn under its row (everyday places and the Family view): "Childcare: no record in this source". */
function inlineGap(
    record: AreaRecord,
    topic: RegistryTopic,
    registry: TopicRegistry,
): GapLine | null {
    if (record.topic !== "amenity" || record.subtype === undefined) return null;
    const subject = subjectName(registry, record.subtype);
    const words = {
        "no-record-in-source": "no record in this source",
        "not-covered": "not covered for this area",
        "source-failed": "not known right now",
    } as const;
    const line = gapLine(record, topic);
    return { ...line, label: `${subject}: ${words[line.status]}` };
}

const NOUN: { [topicKey: string]: string } = {
    "planning-nearby": "Applications",
    "sold-nearby": "Sales",
};

function levelOf(topic: RegistryTopic, facts: AreaRecord[]): string | null {
    if (topic.key === "flood") return "This postcode";
    if (topic.key === "crime") return null;
    const first = facts[0];
    return first ? levelLine(first.level, NOUN[topic.key]) : null;
}

function officialLink(topic: RegistryTopic): { text: string; url: string | null } {
    const route = topic.officialRoute;
    return { text: route ? `${route.label} ↗` : NOT_KNOWN, url: route?.url ?? null };
}

function outcomeOf(topic: RegistryTopic, result: Found["result"]): TopicRowView["outcome"] {
    if (!topic.counted) return "uncounted";
    return result.topics.find((entry) => entry.key === topic.key)?.outcome ?? "not-known";
}

/** A row's headline: green space quotes the answer's green-space bar (DA-48); every other topic quotes its records (headline.ts). */
function headlineOf(
    topic: RegistryTopic,
    own: AreaRecord[],
    distances: Distances,
    registry: TopicRegistry,
    figures: AreaFigures,
): Headline | null {
    if (topic.key === "green-space") return greenSpaceHeadline(figures.greenSpaceBar);
    return headlineFor(topic, own, distances, registry);
}

function rowFor(
    topic: RegistryTopic,
    registry: TopicRegistry,
    records: AreaRecord[],
    distances: Distances,
    result: Found["result"],
): TopicRowView {
    const own = recordsFor(topic, records);
    const facts = own.filter(isFact);
    const outcome = outcomeOf(topic, result);
    const summary = summarise(topic, facts, distances, registry);
    const inline = own.filter(isGap).flatMap((record) => {
        const gap = inlineGap(record, topic, registry);
        return gap ? [gap] : [];
    });
    let lines = summary.lines;
    if (topic.key === "flood" && outcome !== "found") {
        lines = [...lines, `Flood risk by postcode: ${SOURCE_FAILED.label}`, SOURCE_FAILED.flood];
    } else if (lines.length === 0) {
        if (outcome === "not-known") lines = [SOURCE_FAILED.label];
        else if (outcome === "not-covered") lines = ["Not covered for this area"];
        else if (inline.length > 0) lines = [];
        else if (own.some(isGap)) lines = ["No record in this source"];
        else lines = [NOT_KNOWN];
    }
    const check = CHECK_THIS_IN_TOPIC[topic.key];
    // Housing affordability also carries the council-wide rent, quoted from the answer's caption (TOPIC-33).
    let note = summary.note;
    if (topic.key === "housing-affordability") {
        const rentRecord = own.find((record) => record.topic === "council-rent");
        const rentLine = councilRentLine(
            result.councilRent,
            rentRecord !== undefined && isFact(rentRecord),
        );
        if (rentLine !== null) {
            lines = [...lines, rentLine];
            note = own.find((record) => record.topic === "council-rent")?.doesNotEstablish ?? note;
        }
    }
    return {
        key: topic.key,
        name: topic.name,
        outcome,
        lines,
        level: levelOf(topic, facts),
        gaps: inline,
        checkThis: check
            ? [
                  {
                      id: `${topic.key}-check-this`,
                      title: check.title,
                      text: check.text,
                      link: {
                          text: FIXED_LINKS[check.link].text,
                          url: FIXED_LINKS[check.link].url,
                      },
                  },
              ]
            : [],
        links: summary.links,
        stamps: stampsOf(own),
        note,
        headline: outcome === "found" ? headlineOf(topic, own, distances, registry, result) : null,
    };
}

const SLOTS: { slot: GlanceFigure["slot"]; pick: (record: AreaRecord) => boolean }[] = [
    {
        slot: "bus-stop",
        pick: (r) => r.topic === "transport-stop" && valuesOf(r).stopType === "bus-stop",
    },
    {
        slot: "rail-station",
        pick: (r) => r.topic === "transport-stop" && valuesOf(r).stopType === "rail-station",
    },
    { slot: "gp-surgery", pick: (r) => r.topic === "amenity" && r.subtype === "gp-surgery" },
    {
        slot: "primary-school",
        pick: (r) => r.topic === "school" && valuesOf(r).phase === "primary",
    },
];

const nameOfRecord = (record: AreaRecord): string => {
    const values = valuesOf(record);
    const name = values.name ?? values.stopName;
    return typeof name === "string" && name.trim() !== ""
        ? plainName(name)
        : plainName(record.label);
};

function figuresFor(records: AreaRecord[], distances: Distances): GlanceFigure[] {
    return SLOTS.map(({ slot, pick }) => {
        const best = nearest(
            records.filter((record) => isFact(record) && pick(record)),
            distances,
        );
        if (!best)
            return { slot, recordId: null, name: null, display: null, walking: null, stamp: null };
        const minutes = distances.get(best.id)?.walkingMinutes;
        return {
            slot,
            recordId: best.id,
            name: nameOfRecord(best),
            display: distances.get(best.id)?.display ?? null,
            walking: minutes === undefined ? null : `${minutes} min walk`,
            stamp: sourceStamp(best),
        };
    });
}

// The page says every distance is a straight line from the postcode centre (the Places panel, How we got this). The record says what its
// distance is measured to in a structural field, `measuredTo` (7D): "postcode-centre", or "nearest-edge" for a park measured to its
// outline (7C, DA-51). Only "nearest-edge" makes a place say its own method, quoted from the record's `distanceMethod`; a change to the
// method's words never changes which places say it. Nothing is measured here (rule 2).

/** A place's own distance method when its record says it is measured to its nearest edge, quoted from the record; otherwise null. */
export function otherMethodOf(record: AreaRecord): string | null {
    const values = valuesOf(record);
    if (values.measuredTo !== "nearest-edge") return null;
    const method = values.distanceMethod;
    return typeof method === "string" && method.trim() !== "" ? method.trim() : null;
}

const STOP_KINDS: { [type: string]: string } = {
    "bus-stop": "Bus stop",
    "rail-station": "Railway station",
    "tram-stop": "Tram stop",
};

function kindOf(record: AreaRecord, registry: TopicRegistry): string {
    // A real record carries its own words (6C); the sample has none, so its words below stay as they were.
    const own = kindLabelOf(record);
    if (own !== null) return own;
    if (record.topic === "transport-stop") {
        const type = valuesOf(record).stopType;
        return typeof type === "string" ? (STOP_KINDS[type] ?? capital(type)) : "Stop";
    }
    if (record.topic === "school") {
        const phase = valuesOf(record).phase;
        return typeof phase === "string" ? `${capital(phase)} school` : "School";
    }
    return record.subtype
        ? capital(registry.subtypeNames[record.subtype] ?? record.subtype)
        : "Place";
}

const AMENITY_ICONS: { [subtype: string]: IconName } = {
    supermarket: "shop",
    shop: "shop",
    park: "park",
    pharmacy: "pharmacy",
    "gp-surgery": "health",
    hospital: "health",
    clinic: "health",
    dentist: "health",
    "police-station": "police",
    "place-of-worship": "worship",
    childcare: "school",
};

function iconOf(record: AreaRecord): IconName {
    if (record.topic === "school") return "school";
    if (record.topic === "transport-stop") {
        const type = valuesOf(record).stopType;
        // Rail and tram or metro take the rail icon. There is no ferry icon yet (6D report), so a ferry takes the transport (bus) one.
        return type === "rail-station" || type === "tram-metro-stop" ? "rail" : "bus";
    }
    return (record.subtype && AMENITY_ICONS[record.subtype]) || "shop";
}

function placesFor(
    records: AreaRecord[],
    distances: Distances,
    registry: TopicRegistry,
    figures: AreaFigures,
): PlaceView[] {
    const bars = new Map(
        (figures.heldPlaces?.bars ?? []).map((bar) => [bar.recordId, bar.percent]),
    );
    const isPlace = (record: AreaRecord) => isFact(record) && PLACE_TOPICS.includes(record.topic);
    return records
        .filter(isPlace)
        .sort((a, b) => {
            const [x, y] = [distances.get(a.id), distances.get(b.id)];
            if (x && y) return compareMetres(x.metres, y.metres);
            return x ? -1 : y ? 1 : 0;
        })
        .map((record) => {
            const distance = distances.get(record.id);
            const minutes = distance?.walkingMinutes;
            return {
                recordId: record.id,
                name: nameOfRecord(record),
                kind: kindOf(record, registry),
                icon: iconOf(record),
                display: distance?.display ?? NOT_KNOWN,
                walking:
                    minutes === undefined ? "Walking time not recorded" : `${minutes} min walk`,
                stamp: sourceStamp(record),
                bar: bars.get(record.id) ?? null,
                method: otherMethodOf(record),
            };
        });
}

export type TextPart = { text: string; url: string | null };

/**
 * A licence line in parts, so each web address in it can be a link: the OpenStreetMap credit ends with its copyright page (DA-49, 7R).
 * Only an https address becomes a link, and a full stop, comma or closing bracket after it stays text. The words are the answer's; nothing is added.
 */
export function attributionParts(line: string): TextPart[] {
    const parts: TextPart[] = [];
    for (const piece of line.split(/(https:\/\/\S+)/)) {
        if (piece === "") continue;
        // A closing bracket after an address belongs to the text when the address opens none ("(see https://example.org/terms)").
        const trailing = piece.includes("(") ? "[.,;:]*" : "[.,;:)]*";
        const link = new RegExp(`^(https:\\/\\/\\S*?)(${trailing})$`).exec(piece);
        if (link?.[1] && link[1].length > "https://".length) {
            parts.push({ text: link[1], url: link[1] });
            if (link[2]) parts.push({ text: link[2], url: null });
        } else parts.push({ text: piece, url: null });
    }
    return parts;
}

/** The stale lines of the place records (a held place or a late source's "none found" gap), each once (DA-54). */
export function staleNotesOf(records: AreaRecord[]): string[] {
    const lines = records
        .filter((record) => PLACE_TOPICS.includes(record.topic))
        .map((record) => record.staleNote)
        .filter((line): line is string => typeof line === "string" && line.trim() !== "");
    return [...new Set(lines)];
}

function placesAttributionOf(records: AreaRecord[]): string[] {
    const lines = records
        .filter((record) => isFact(record) && PLACE_TOPICS.includes(record.topic))
        .map((record) => record.source.attribution)
        .filter((line): line is string => typeof line === "string" && line.trim() !== "");
    return [...new Set(lines)];
}

function widerAreas(records: AreaRecord[]): string[] {
    const names = (kind: string) => [
        ...new Set(
            records
                .filter((record) => record.level.kind === kind && record.level.areaName)
                .map((record) => plainName(record.level.areaName ?? "")),
        ),
    ];
    return [
        ...names("neighbourhood"),
        ...names("local-authority").map((name) =>
            name.endsWith("Council") ? name : `the ${name} council area`,
        ),
    ];
}

function councilOf(records: AreaRecord[]): CouncilRef | null {
    const local = records.filter((record) => record.level.kind === "local-authority");
    const named = local.find((record) => record.level.areaName);
    if (!named?.level.areaName) return null;
    const rent = records.find((record) => record.topic === "council-rent");
    const code = rent ? valuesOf(rent).councilCode : undefined;
    return {
        name: named.level.areaName,
        code: typeof code === "string" && code !== "" ? code : null,
    };
}

// The record topics whose limit the specifications put in "How we got this", not under the fact (TOPIC-44, TOPIC-50, TOPIC-52, TOPIC-54).
const LIMIT_IN_HOW_WE_GOT_THIS: readonly string[] = [
    "bus-departures",
    "flood-risk-postcode",
    "council-tax",
    "transport-connectivity",
];

/** Each such record's own limit once, for a record that holds a fact (a gap's limit is about the gap). */
function limitsFor(topic: RegistryTopic | undefined, records: AreaRecord[]): string[] {
    if (!topic) return [];
    const limits = recordsFor(topic, records)
        .filter((record) => isFact(record) && LIMIT_IN_HOW_WE_GOT_THIS.includes(record.topic))
        .map((record) => record.doesNotEstablish);
    return [...new Set(limits)];
}

/** Builds the result view of a found answer. `options.sample` marks a result built from the bundled copies. */
export function resultView(
    answer: Found,
    registry: TopicRegistry,
    options: { sample: boolean; placeName: string | null },
): ResultView {
    const { result } = answer;
    const figures: AreaFigures = result;
    const records = namedRecords(answer.records);
    const distances: Distances = new Map(
        result.distances.map((distance) => [distance.recordId, distance]),
    );
    const places = placesFor(records, distances, registry, figures);
    const topics = shownTopics(registry).map((topic) =>
        rowFor(topic, registry, records, distances, result),
    );
    const searched = new Map(
        result.searchDistances.map((entry) => [entry.recordId, entry.display]),
    );
    const gaps = records.filter(isGap).flatMap((record) => {
        const topic = topicOf(record, registry);
        return topic ? [gapLine(record, topic, searched)] : [];
    });
    gaps.sort((a, b) => a.heading.localeCompare(b.heading));
    const inlineIds = new Set(topics.flatMap((topic) => topic.gaps.map((gap) => gap.recordId)));
    const routeOnly = registry.topics.filter((topic) => topic.kind === "route-only");
    const notYetCovered: RouteOnlyRow[] = routeOnly.map((topic) => {
        const words = ROUTE_ONLY_WORDS[topic.key];
        return {
            key: topic.key,
            name: topic.name,
            marker: words?.marker ?? "Check this: we haven't checked it",
            text: words?.text ?? "",
            officialLink: officialLink(topic),
            vestagraphLink: topic.vestagraphRoute
                ? { text: "Check an energy certificate", href: topic.vestagraphRoute }
                : null,
        };
    });
    const counted = registry.topics.filter((topic) => topic.counted);
    return {
        postcode: answer.postcode,
        placeName: options.placeName,
        sample: options.sample,
        glance: {
            found: result.glance.found,
            notKnown: result.glance.notKnown,
            coverageFound: result.glance.coverageFound,
            coverageTotal: result.glance.coverageTotal,
            questions: result.glance.questions.map((question) => {
                const record = records.find((entry) => entry.id === question.recordId);
                return {
                    recordId: question.recordId,
                    topicKey: record ? (topicOf(record, registry)?.key ?? null) : null,
                    text: question.text,
                };
            }),
            figures: figuresFor(records, distances),
        },
        topics,
        notYetCovered,
        gaps,
        showGapsSection: gaps.some((gap) => !inlineIds.has(gap.recordId)),
        places,
        checkInPerson: counted.flatMap((topic) =>
            topic.checkInPerson
                ? [{ topicKey: topic.key, topicName: topic.name, items: [...topic.checkInPerson] }]
                : [],
        ),
        howWeGotThis: {
            widerAreas: widerAreas(records),
            lines: [
                ...topics.map((row) => ({
                    topicKey: row.key,
                    name: row.name,
                    stamps: row.stamps,
                    links: row.checkThis.map((item) => item.link),
                    limits: limitsFor(
                        shownTopics(registry).find((t) => t.key === row.key),
                        records,
                    ),
                })),
                ...notYetCovered.map((row) => ({
                    topicKey: row.key,
                    name: row.name,
                    stamps: [],
                    limits: [],
                    links: row.officialLink.url
                        ? [{ text: row.officialLink.text, url: row.officialLink.url }]
                        : [],
                })),
            ],
        },
        everySourceUnavailable:
            counted.length > 0 &&
            counted.every((topic) => outcomeOf(topic, result) === "not-known"),
        council: councilOf(records),
        crossesBorder: result.crossesBorder,
        placesHeld: placesHeldOf(answer.records, figures),
        placesAttribution: placesAttributionOf(records),
        placesStale: staleNotesOf(records),
        otherDistanceMethods: [
            ...new Set(places.flatMap((place) => (place.method === null ? [] : [place.method]))),
        ],
    };
}
