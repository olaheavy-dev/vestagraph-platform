import { FIXED_LINKS, type OfficialLink } from "./fixed-links";
import {
    compareMetres,
    formatMoney,
    formatPence,
    monthName,
    monthYear,
    NOT_KNOWN,
    plain,
} from "./format";
import type { AreaRecord, TopicRegistry } from "./types";

// The summary line of each topic's row (AreaResult board; design, "Summary lines"). Every figure is quoted from a record or from the
// engine's `display` distances; a value a record does not hold reads "Not known" in its place (rule 7); nothing is calculated here.

export type RegistryTopic = TopicRegistry["topics"][number];
export type Distance = {
    metres: number | string;
    display: string;
    walkingMinutes?: number | string;
};
export type Distances = ReadonlyMap<string, Distance>;

export type Summary = {
    lines: string[];
    /** A sentence under the row that says what the figure does not show (broadband, radon) or what the topic is (Family view). */
    note: string | null;
    links: OfficialLink[];
};

type Values = { [field: string]: unknown };
export const valuesOf = (record: AreaRecord): Values =>
    typeof record.value === "object" && record.value !== null ? (record.value as Values) : {};

const text = (value: unknown): string | undefined =>
    typeof value === "string" && value.trim() !== "" ? plain(value) : undefined;
const numberText = (value: unknown): string | undefined =>
    typeof value === "number" && Number.isFinite(value) ? String(value) : text(value);
const orNotKnown = (value: string | undefined): string => value ?? NOT_KNOWN;

/** A record that holds a fact (recorded, or stale: the fact looks the same, FE-33). */
export const isFact = (record: AreaRecord): boolean =>
    record.status === "recorded" || record.status === "stale";

/** The record with the smallest engine-made distance, compared as exact decimals; the first record when none has a distance. */
export function nearest(records: AreaRecord[], distances: Distances): AreaRecord | undefined {
    let best: AreaRecord | undefined;
    for (const record of records) {
        const distance = distances.get(record.id);
        if (!distance) continue;
        const current = best ? distances.get(best.id) : undefined;
        if (!best || !current || compareMetres(distance.metres, current.metres) < 0) best = record;
    }
    return best ?? records[0];
}

const distanceOf = (record: AreaRecord | undefined, distances: Distances): string =>
    (record && distances.get(record.id)?.display) || NOT_KNOWN;

const capital = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

/** "Childcare" in the gap line: the spec's own wording (area-compare.feature) where the registry's name is "childcare provider". */
export function subjectName(registry: TopicRegistry, subtype: string): string {
    if (subtype === "childcare") return "Childcare";
    return capital(registry.subtypeNames[subtype] ?? subtype);
}

/**
 * A real place record's own kind in words (6C: the answer's `kindLabel`, from the wording file), or null for a record that has none
 * (the sample data), which keeps the page's own words below.
 */
export function kindLabelOf(record: AreaRecord): string | null {
    const label = valuesOf(record).kindLabel;
    return typeof label === "string" && label.trim() !== "" ? label : null;
}

// What each stop kind is called in the "Getting around" line when a record has no `kindLabel` (the sample). A real record's own
// `kindLabel` always wins; these copy the wording file's words (reference/area-record-wording.json, kindLabels) so a fallback never narrows a kind.
const STOP_WORDS: { [type: string]: string } = {
    "bus-stop": "Bus stop",
    "rail-station": "Railway station",
    "tram-stop": "Tram stop",
    "hail-and-ride": "Hail-and-ride section",
    "flexible-zone": "Flexible bus zone",
    "street-stop": "Bus, coach or tram stop",
    "tram-metro-stop": "Tram, metro or underground stop",
    "ferry-terminal": "Ferry terminal",
    "bus-station": "Bus or coach station",
};

/** The nearest stop of each kind held, nearest kind first (ordering only: the distances are the answer's). */
function gettingAround(facts: AreaRecord[], distances: Distances): string[] {
    const stops = facts.filter((record) => record.topic === "transport-stop");
    const types = [...new Set(stops.map((record) => text(valuesOf(record).stopType)))];
    const best = types.flatMap((type) => {
        const nearestOfType = nearest(
            stops.filter((record) => text(valuesOf(record).stopType) === type),
            distances,
        );
        return nearestOfType ? [{ type, record: nearestOfType }] : [];
    });
    const metres = (record: AreaRecord) => distances.get(record.id)?.metres;
    best.sort((a, b) => {
        const [x, y] = [metres(a.record), metres(b.record)];
        if (x !== undefined && y !== undefined) return compareMetres(x, y);
        return x !== undefined ? -1 : y !== undefined ? 1 : 0;
    });
    const parts = best.map(({ type, record }) => {
        const name = kindLabelOf(record) ?? (type ? STOP_WORDS[type] : undefined) ?? "Stop";
        return `${name} ${distanceOf(record, distances)}`;
    });
    return parts.length > 0 ? [parts.join(" · ")] : [];
}

function everydayPlaces(
    facts: AreaRecord[],
    distances: Distances,
    registry: TopicRegistry,
): string[] {
    const parts = (["pharmacy", "supermarket", "gp-surgery"] as const).flatMap((subtype) => {
        const best = nearest(
            facts.filter((record) => record.topic === "amenity" && record.subtype === subtype),
            distances,
        );
        return best ? [`${subjectName(registry, subtype)} ${distanceOf(best, distances)}`] : [];
    });
    return parts.length > 0 ? [parts.join(" · ")] : [];
}

function placesOfWorship(facts: AreaRecord[], distances: Distances): string[] {
    const places = facts
        .filter((record) => record.subtype === "place-of-worship")
        .map((record) => ({ record, distance: distances.get(record.id) }))
        .sort((a, b) =>
            a.distance && b.distance ? compareMetres(a.distance.metres, b.distance.metres) : 0,
        )
        .slice(0, 3);
    if (places.length === 0) return [];
    return [
        places
            .map(
                ({ record }) =>
                    `${orNotKnown(text(valuesOf(record).name) ?? undefined)} ${distanceOf(record, distances)}`,
            )
            .join(" · "),
    ];
}

function schools(facts: AreaRecord[], distances: Distances): string[] {
    const list = facts.filter((record) => record.topic === "school");
    const phases = [
        ...new Set([
            "primary",
            "secondary",
            ...list.map((record) => text(valuesOf(record).phase) ?? NOT_KNOWN),
        ]),
    ];
    const parts = phases.flatMap((phase) => {
        const best = nearest(
            list.filter((record) => (text(valuesOf(record).phase) ?? NOT_KNOWN) === phase),
            distances,
        );
        return best
            ? [`${kindLabelOf(best) ?? capital(phase)} ${distanceOf(best, distances)}`]
            : [];
    });
    return parts.length > 0 ? [parts.join(" · ")] : [];
}

function familyView(facts: AreaRecord[], distances: Distances): string[] {
    const primary = nearest(
        facts.filter((record) => record.topic === "school" && valuesOf(record).phase === "primary"),
        distances,
    );
    const park = nearest(
        facts.filter((record) => record.topic === "amenity" && record.subtype === "park"),
        distances,
    );
    const parts = [
        ...(primary ? [`Primary school ${distanceOf(primary, distances)}`] : []),
        ...(park ? [`Park ${distanceOf(park, distances)}`] : []),
    ];
    return parts.length > 0 ? [parts.join(" · ")] : [];
}

function planning(facts: AreaRecord[], distances: Distances): string[] {
    const best = nearest(
        facts.filter((record) => record.topic === "planning"),
        distances,
    );
    if (!best) return [];
    const values = valuesOf(best);
    return [
        `“${orNotKnown(text(values.description))}”: ${orNotKnown(text(values.applicationStatus))} · ${distanceOf(best, distances)}`,
    ];
}

function crime(facts: AreaRecord[]): string[] {
    const months = facts
        .filter((record) => record.topic === "crime")
        .map((record) => text(valuesOf(record).month))
        .filter((month): month is string => month !== undefined)
        .sort();
    if (months.length === 0)
        return facts.some((record) => record.topic === "crime")
            ? [`Counts within 1 mile for ${NOT_KNOWN}`]
            : [];
    const years = new Set(months.map((month) => month.slice(0, 4)));
    const words =
        years.size === 1
            ? `${months.map(monthName).join(" and ")} ${months[0]?.slice(0, 4)}`
            : months.map(monthYear).join(" and ");
    return [`Counts within 1 mile for ${words}`, ...crimeNotes(facts)];
}

/** The crime records' own note (DA-42: the count may be lower than the real figure), once each, wherever the count shows. */
export function crimeNotes(facts: AreaRecord[]): string[] {
    return [
        ...new Set(
            facts
                .filter((record) => record.topic === "crime")
                .map((record) => text(record.note))
                .filter((note): note is string => note !== undefined),
        ),
    ];
}

const article = (word: string): string => (/^[aeiou]/i.test(word) ? "an" : "a");

function soldNearby(facts: AreaRecord[]): string[] {
    const sales = facts
        .filter((record) => record.topic === "sold-price")
        .map((record) => valuesOf(record))
        .sort((a, b) => String(a.saleDate ?? "").localeCompare(String(b.saleDate ?? "")));
    const latest = sales[sales.length - 1];
    if (!latest) return [];
    const pence = latest.pricePence;
    const price = typeof pence === "number" ? formatPence(pence) : NOT_KNOWN;
    const tenure = text(latest.tenure);
    const type = text(latest.propertyType);
    const date = text(latest.saleDate);
    const home = `${orNotKnown(tenure)} ${orNotKnown(type)}`;
    return [
        `Latest: ${price} for ${article(tenure ?? "a")} ${home}, ${date ? monthYear(date) : NOT_KNOWN}`,
    ];
}

function broadband(facts: AreaRecord[]): string[] {
    const record = facts.find((entry) => entry.topic === "broadband-coverage");
    if (!record) return [];
    const values = valuesOf(record);
    const percent = text(values.gigabitCapablePercent);
    const premises = text(values.premises);
    const snapshot = text(values.snapshot);
    return [
        `Gigabit-capable broadband available at ${percent ? `${percent}%` : NOT_KNOWN} of ${premises ?? NOT_KNOWN} premises (${snapshot ? monthYear(snapshot) : NOT_KNOWN} snapshot)`,
    ];
}

export const POLLUTANTS: { [key: string]: string } = {
    no2: "Nitrogen dioxide",
    pm25: "PM2.5",
    pm10: "PM10",
};

function airQuality(facts: AreaRecord[]): string[] {
    const list = facts.filter((record) => record.topic === "air-quality");
    if (list.length === 0) return [];
    const parts = list.map((record) => {
        const values = valuesOf(record);
        const pollutant = text(values.pollutant);
        const name = pollutant ? (POLLUTANTS[pollutant] ?? pollutant) : NOT_KNOWN;
        const amount = text(values.concentration);
        const unit = text(values.unit);
        return `${name} ${amount ? `${amount}${unit ? ` ${unit}` : ""}` : NOT_KNOWN}`;
    });
    const years = [...new Set(list.map((record) => numberText(valuesOf(record).year)))];
    const when = years.every((year) => year !== undefined) ? years.join(", ") : NOT_KNOWN;
    return [`${parts.join(" · ")} (yearly averages, ${when})`];
}

function radon(facts: AreaRecord[]): string[] {
    const record = facts.find((entry) => entry.topic === "radon");
    if (!record) return [];
    const values = valuesOf(record);
    const edition = text(values.edition);
    return [
        `Radon potential: ${orNotKnown(text(values.classLabel))}, ${edition ?? NOT_KNOWN} edition`,
    ];
}

function councilTax(facts: AreaRecord[]): string[] {
    const record = facts.find((entry) => entry.topic === "council-tax");
    if (!record) return [];
    const values = valuesOf(record);
    const bands = Array.isArray(values.bands) ? (values.bands as Values[]) : [];
    const first = bands[0];
    const last = bands[bands.length - 1];
    const band = (entry: Values | undefined): string => {
        const name = text(entry?.band);
        const charge = text(entry?.annualCharge);
        return `Band ${name ?? NOT_KNOWN} ${charge ? formatMoney(charge) : NOT_KNOWN}`;
    };
    return [`${band(first)} to ${band(last)} a year (${text(values.taxYear) ?? NOT_KNOWN})`];
}

function affordability(facts: AreaRecord[]): string[] {
    const record = facts.find((entry) => entry.topic === "affordability");
    if (!record) return [];
    const values = valuesOf(record);
    return [
        `Median house price is ${orNotKnown(text(values.ratio))} times the median earnings of people who work in the area (${numberText(values.year) ?? NOT_KNOWN})`,
    ];
}

function deprivation(facts: AreaRecord[]): string[] {
    const record = facts.find((entry) => entry.topic === "deprivation-rank");
    if (!record) return [];
    const values = valuesOf(record);
    const domain = text(values.domain);
    return [
        `Decile ${numberText(values.decile) ?? NOT_KNOWN} of 10 for ${domain ? `${domain} deprivation` : NOT_KNOWN} (${text(values.edition) ?? NOT_KNOWN}), where 1 is the most deprived tenth of neighbourhoods in England: a rank compared with other neighbourhoods, not a measure of this street or home`,
    ];
}

function connectivity(facts: AreaRecord[]): string[] {
    const record = facts.find((entry) => entry.topic === "transport-connectivity");
    if (!record) return [];
    const values = valuesOf(record);
    const edition = text(values.edition) ?? NOT_KNOWN;
    // The published score is quoted as published (the DfT metric publishes scores, not deciles); a record that holds a decile reads as one.
    const score = text(values.score) ?? numberText(values.score);
    if (score !== undefined)
        return [
            `${score} on a scale of 0 to 100 on the published connectivity measure (${edition})`,
        ];
    const decile = numberText(values.decile);
    if (decile !== undefined)
        return [`Decile ${decile} of 10 on the published connectivity measure (${edition})`];
    return [`${NOT_KNOWN} on the published connectivity measure (${edition})`];
}

function greenSpace(facts: AreaRecord[]): string[] {
    const record = facts.find((entry) => entry.topic === "green-space");
    if (!record) return [];
    const values = valuesOf(record);
    const figure = text(values.publishedFigure);
    return [`${figure ? `“${figure}”` : NOT_KNOWN} (${text(values.edition) ?? NOT_KNOWN})`];
}

/** The fixed words of the flood row (AREA-14, AREA-21): whatever we hold, we keep no copy of warnings (decision 0061). */
export const FLOOD_WARNINGS_LINE = "Flood warnings change hour by hour, so we don't keep a copy.";

/**
 * A topic's summary: its lines, the sentence under it and its official links. `facts` are the topic's recorded or stale records.
 */
export function summarise(
    topic: RegistryTopic,
    facts: AreaRecord[],
    distances: Distances,
    registry: TopicRegistry,
): Summary {
    const done = (
        lines: string[],
        note: string | null = null,
        links: OfficialLink[] = [],
    ): Summary => ({
        lines,
        note,
        links,
    });
    switch (topic.key) {
        case "getting-around":
            return done(gettingAround(facts, distances));
        case "everyday-places":
            return done(everydayPlaces(facts, distances, registry));
        case "places-of-worship":
            return done(placesOfWorship(facts, distances));
        case "schools":
            return done(schools(facts, distances));
        case "family-view":
            return done(familyView(facts, distances), topic.note ?? null);
        case "planning-nearby":
            return done(planning(facts, distances));
        case "flood":
            return done([FLOOD_WARNINGS_LINE], null, [FIXED_LINKS.floodWarnings]);
        case "crime":
            return done(crime(facts));
        case "sold-nearby":
            return done(soldNearby(facts));
        case "broadband":
            return done(
                broadband(facts),
                facts.find((r) => r.topic === "broadband-coverage")?.doesNotEstablish ?? null,
            );
        case "air-quality":
            return done(airQuality(facts));
        case "radon": {
            const record = facts.find((entry) => entry.topic === "radon");
            const link = record?.link;
            return done(
                radon(facts),
                record?.doesNotEstablish ?? null,
                link ? [{ text: `${link.text} ↗`, url: link.url }] : [],
            );
        }
        case "council-tax-by-band":
            return done(councilTax(facts));
        case "housing-affordability":
            return done(affordability(facts));
        case "deprivation":
            return done(deprivation(facts));
        case "transport-connectivity":
            return done(connectivity(facts));
        case "green-space":
            return done(greenSpace(facts));
        default:
            // A topic this build has no line for: the row says "No record in this source" or "Not known right now" (view.ts).
            return done([]);
    }
}

// An ONS neighbourhood (LSOA) code, such as E01999021: a join key, not a name a visitor can read.
const NEIGHBOURHOOD_CODE = /^[EW]01\d{6}$/;

/**
 * The records with a neighbourhood that is named only by its code given that neighbourhood's own name, in the level and in the label.
 * The name comes from a record that holds both: deprivation's `sourceRecordId` is the neighbourhood's code (LSOA21) and its level holds
 * the name. Only an exact match on the code is replaced; a different code stays a code, and with no name known nothing is guessed.
 */
export function namedRecords(records: AreaRecord[]): AreaRecord[] {
    const names = new Map<string, string>();
    for (const record of records) {
        const code = record.sourceRecordId;
        const name = record.level.kind === "neighbourhood" ? record.level.areaName : undefined;
        if (code && NEIGHBOURHOOD_CODE.test(code) && name && !NEIGHBOURHOOD_CODE.test(name))
            names.set(code, name);
    }
    if (names.size === 0) return records;
    return records.map((record) => {
        const code = record.level.kind === "neighbourhood" ? record.level.areaName : undefined;
        const name = code === undefined ? undefined : names.get(code);
        if (!code || !name) return record;
        return {
            ...record,
            label: record.label.split(code).join(name),
            level: { ...record.level, areaName: name },
        };
    });
}
