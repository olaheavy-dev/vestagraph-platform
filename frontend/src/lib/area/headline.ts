import { formatMoney, formatPence, tidy } from "./format";
import {
    nearest,
    subjectName,
    valuesOf,
    isFact,
    kindLabelOf,
    type Distances,
    type RegistryTopic,
} from "./summaries";
import type { AreaRecord, TopicRegistry } from "./types";

// The right-aligned headline figure of a topic row (the approved v3 review, "Factual Right-Aligned Metrics"): one figure the row's own
// summary already quotes, picked and quoted again, never worked out (rule 2). A distance is the engine's `display` string; money is the
// recorded amount in the same words the summary uses; a ratio, a percentage, a decile and a score are the record's own text. A topic
// with no such figure, or whose record does not hold it, has no headline: nothing is ever shown as zero or as a blank figure (rule 7).

export type Headline = {
    /** The figure as text: "120 m", "£184,000", "£1,440–£4,320", "8.44×", "86%", "3/10", "61.07", "Class 2". */
    value: string;
    /** The short words under it ("nearest stop", "latest sale"), or null. */
    caption: string | null;
    /** A published decile (a whole number from 1 to 10), drawn as a 10-segment ruler. Only a record that holds a decile has one. */
    decile: number | null;
    /** A published percentage as its text ("86"), drawn as a coverage bar. Only a record that holds a percentage has one. */
    percent: string | null;
};

type Values = { [field: string]: unknown };
const text = (value: unknown): string | undefined =>
    typeof value === "string" && value.trim() !== "" ? tidy(value) : undefined;
const numberText = (value: unknown): string | undefined =>
    typeof value === "number" && Number.isFinite(value) ? String(value) : text(value);
const made = (value: string, caption: string | null, extra: Partial<Headline> = {}): Headline => ({
    value,
    caption,
    decile: null,
    percent: null,
    ...extra,
});

const display = (record: AreaRecord | undefined, distances: Distances): string | undefined =>
    record ? distances.get(record.id)?.display : undefined;

function nearestOf(
    facts: AreaRecord[],
    distances: Distances,
    pick: (record: AreaRecord) => boolean,
): AreaRecord | undefined {
    // Only records with an engine distance compete: `nearest` falls back to the first record when none has one, which has no figure.
    return nearest(
        facts.filter((record) => pick(record) && distances.has(record.id)),
        distances,
    );
}

/** A decile as the record holds it: a whole number from 1 to 10, or null (a decile ruler is drawn only then). */
function decileOf(value: unknown): number | null {
    const raw = numberText(value);
    if (raw === undefined || !/^(10|[1-9])$/.test(raw)) return null;
    return Number(raw);
}

/** A percentage as the record holds it ("86", "94.5"), from 0 to 100, or null. */
function percentOf(value: unknown): string | null {
    const raw = numberText(value);
    if (raw === undefined || !/^(100(\.0+)?|\d{1,2}(\.\d+)?)$/.test(raw)) return null;
    return raw;
}

const SHORT_POLLUTANTS: { [key: string]: string } = { no2: "NO₂", pm25: "PM2.5", pm10: "PM10" };

function lowerFirst(word: string): string {
    // "Pharmacy" reads "pharmacy"; "GP surgery" keeps its capitals.
    return /^[A-Z][a-z]/.test(word) ? word.charAt(0).toLowerCase() + word.slice(1) : word;
}

/** The headline of a topic, from its facts (recorded or stale records), or null. */
export function headlineFor(
    topic: RegistryTopic,
    records: AreaRecord[],
    distances: Distances,
    registry: TopicRegistry,
): Headline | null {
    const facts = records.filter(isFact);
    const values = (topicName: string): Values | undefined => {
        const record = facts.find((entry) => entry.topic === topicName);
        return record ? valuesOf(record) : undefined;
    };
    switch (topic.key) {
        case "getting-around": {
            const stop = nearestOf(facts, distances, (r) => r.topic === "transport-stop");
            const shown = display(stop, distances);
            return shown ? made(shown, "nearest stop") : null;
        }
        case "everyday-places": {
            const place = nearestOf(
                facts,
                distances,
                (r) =>
                    r.topic === "amenity" &&
                    ["pharmacy", "supermarket", "gp-surgery"].includes(r.subtype ?? ""),
            );
            const shown = display(place, distances);
            return shown && place?.subtype
                ? made(shown, lowerFirst(subjectName(registry, place.subtype)))
                : null;
        }
        case "schools": {
            const school = nearestOf(facts, distances, (r) => r.topic === "school");
            const shown = display(school, distances);
            // A real school's caption quotes the answer's own words (6C kindLabel); the sample keeps its phase word.
            const own = school ? kindLabelOf(school) : null;
            const phase = school ? text(valuesOf(school).phase) : undefined;
            return shown ? made(shown, own ? lowerFirst(own) : (phase ?? null)) : null;
        }
        case "places-of-worship": {
            const place = nearestOf(facts, distances, (r) => r.subtype === "place-of-worship");
            const shown = display(place, distances);
            return shown ? made(shown, "nearest") : null;
        }
        case "planning-nearby": {
            const application = nearestOf(facts, distances, (r) => r.topic === "planning");
            const shown = display(application, distances);
            const status = application ? text(valuesOf(application).applicationStatus) : undefined;
            return shown ? made(shown, status ?? null) : null;
        }
        case "sold-nearby": {
            // The latest sale, as the summary's "Latest:" line picks it (the latest sale date).
            const sales = facts
                .filter((record) => record.topic === "sold-price")
                .map((record) => valuesOf(record))
                .sort((a, b) => String(a.saleDate ?? "").localeCompare(String(b.saleDate ?? "")));
            const pence = sales[sales.length - 1]?.pricePence;
            if (typeof pence !== "number") return null;
            const price = formatPence(pence);
            return price.startsWith("£") ? made(price, "latest sale") : null;
        }
        case "council-tax-by-band": {
            const bands = values("council-tax")?.bands;
            if (!Array.isArray(bands) || bands.length === 0) return null;
            const list = bands as Values[];
            const [first, last] = [
                text(list[0]?.annualCharge),
                text(list[list.length - 1]?.annualCharge),
            ];
            if (!first || !last) return null;
            const [low, high] = [formatMoney(first), formatMoney(last)];
            if (!low.startsWith("£") || !high.startsWith("£")) return null;
            return made(low === high ? low : `${low}–${high}`, "per year");
        }
        case "housing-affordability": {
            const ratio = text(values("affordability")?.ratio);
            return ratio && /^\d+(\.\d+)?$/.test(ratio)
                ? made(`${ratio}×`, "price / earnings")
                : null;
        }
        case "broadband": {
            const percent = percentOf(values("broadband-coverage")?.gigabitCapablePercent);
            return percent ? made(`${percent}%`, "coverage", { percent }) : null;
        }
        case "air-quality": {
            // The first pollutant the records list (nitrogen dioxide in the samples), with its own unit.
            const record = facts.find((entry) => entry.topic === "air-quality");
            if (!record) return null;
            const own = valuesOf(record);
            const amount = text(own.concentration);
            const unit = text(own.unit);
            const pollutant = text(own.pollutant);
            if (!amount || !unit || !pollutant) return null;
            return made(amount, `${unit} ${SHORT_POLLUTANTS[pollutant] ?? pollutant}`);
        }
        case "radon": {
            const record = facts.find((entry) => entry.topic === "radon");
            const label = record ? text(valuesOf(record).classLabel) : undefined;
            if (!record || !label) return null;
            const square =
                record.level.kind === "grid-square" && record.level.sideMetres === 1000
                    ? "1 km square"
                    : null;
            return made(label, square);
        }
        case "deprivation": {
            const decile = decileOf(values("deprivation-rank")?.decile);
            return decile === null ? null : made(`${decile}/10`, "decile", { decile });
        }
        case "transport-connectivity": {
            // F1b: the published measure is a score, quoted as published, with no ruler. A record that holds a decile instead gets one.
            const own = values("transport-connectivity");
            const score = numberText(own?.score);
            if (score !== undefined) return made(score, "score, 0 to 100");
            const decile = decileOf(own?.decile);
            return decile === null ? null : made(`${decile}/10`, "decile", { decile });
        }
        default:
            return null;
    }
}

/**
 * The green-space headline (DA-48): the answer's green-space bar, a whole percent the area package worked out from the record's
 * published share, quoted as "<percent>%" over a bar of that width. The page never works it out. No bar in the answer (no share held,
 * or an older answer) gives no headline, never 0% (rule 7); a real 0 is drawn as 0%.
 */
export function greenSpaceHeadline(bar: { percent: number } | null | undefined): Headline | null {
    if (bar === null || bar === undefined) return null;
    const percent = String(bar.percent);
    return made(`${percent}%`, "coverage", { percent });
}
