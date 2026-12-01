import { HERO_PIN_SLOTS } from "@/components/art/hero-map-slots";
import { sampleSchool } from "./sample-school";
import type { GeneratedAreaResult } from "./fixtures/types/generated-area-result";
import type { PostcodeArea } from "./fixtures/types/postcode-area";
import areaResultJson from "./generated/area-result.json";
import pilotTopicsJson from "./generated/pilot-topics.json";
import postcodeAreaJson from "./generated/postcode-area.json";

// The generated copies, read through the contract types (one conversion each, as in sample-school.ts).
const areaResult = areaResultJson as unknown as GeneratedAreaResult;
const postcodeArea = postcodeAreaJson as unknown as PostcodeArea;
const subtypeNames: { [subtype: string]: string } = pilotTopicsJson.subtypeNames;

// The landing hero's card and map pins (FE-95 as corrected, FE-97; board LAND-06, LAND-07). Every name, distance and count is read
// from the generated files (AGENTS.md rule 2): this file types no figure. Missing data is "Not known", never zero (rule 7), and a
// count of zero is not shown at all, so "+0" can never appear.
const NOT_KNOWN = "Not known";

type Record = PostcodeArea["area"][number];
type NearbyKind =
    GeneratedAreaResult["postcodes"][number]["nearbyPlaces"]["places"][number]["kind"];

/** The words for a Nearby kind, used when a record's own kind of place is not known (founder, 30 Nov 2026, W3-4). */
export const KIND_LABEL: Readonly<{ [K in NearbyKind]: string }> = {
    transport: "Transport stop",
    shops: "Shop",
    health: "Health",
    parks: "Park",
    schools: "School",
};

function textField(value: unknown, key: string): string | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const field = (value as { [key: string]: unknown })[key];
    return typeof field === "string" ? field : undefined;
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * A record's category in words, read from the record itself: its amenity subtype through the pilot topics' plain names ("GP surgery"),
 * else a stop's type ("bus-stop" as "Bus stop"), else a school's phase ("primary" as "Primary school"). First letter capitalised.
 * Undefined when the record carries none of these, so no word is invented.
 */
export function categoryLabel(record: Pick<Record, "subtype" | "value">): string | undefined {
    const subtype = record.subtype === undefined ? undefined : subtypeNames[record.subtype];
    if (subtype !== undefined) return capitalise(subtype);
    const stopType = textField(record.value, "stopType");
    if (stopType !== undefined) return capitalise(stopType.replace(/-/g, " "));
    const phase = textField(record.value, "phase");
    return phase === undefined ? undefined : `${capitalise(phase)} school`;
}

/** "Mill Road supermarket (synthetic)" as "Mill Road supermarket": the page says "Sample" instead (founder, 30 Nov 2026). */
export function stripSyntheticSuffix(name: string): string {
    return name.replace(/\s*\(synthetic\)$/, "");
}

export type HeroRow = { recordId: string; category: string; name: string; display: string };
/** A pin's words. `known` is false when the generated files hold no distance for it: `display` is then "Not known", never a figure. */
export type HeroPin = {
    recordId: string;
    name: string;
    category: string;
    display: string;
    known: boolean;
};

export type HeroPlaces = {
    rows: HeroRow[];
    /** The generated "+N more nearby" count; undefined when it is zero or not known, so no "+0" line is ever drawn. */
    moreNearby: number | undefined;
    pins: HeroPin[];
    /** True when a Nearby topic of the area result is not "found": the card then must not read as complete. */
    incomplete: boolean;
};

const NEARBY_TOPICS = ["getting-around", "everyday-places", "schools"] as const;

export function buildHeroPlaces(
    result: GeneratedAreaResult,
    area: PostcodeArea,
    postcode: string,
): HeroPlaces {
    const generated = result.postcodes.find((item) => item.postcode === postcode);
    if (generated === undefined) {
        return {
            rows: [],
            moreNearby: undefined,
            pins: [],
            incomplete: true,
        };
    }
    const records = new Map(area.area.map((record) => [record.id, record]));
    const distances = new Map(generated.distances.map((d) => [d.recordId, d.display]));
    const nameOf = (record: Record | undefined) =>
        record === undefined ? NOT_KNOWN : stripSyntheticSuffix(record.label);

    const rows = generated.nearbyPlaces.places.map((place) => {
        const record = records.get(place.recordId);
        return {
            recordId: place.recordId,
            category: (record && categoryLabel(record)) ?? KIND_LABEL[place.kind],
            name: nameOf(record),
            display: place.display,
        };
    });
    // A pin needs a recorded or stale record with words for its category; a record with no record in the source gets no pin (rule 7).
    const pins = HERO_PIN_SLOTS.desktop.flatMap((slot) => {
        const record = records.get(slot.recordId);
        if (record === undefined || (record.status !== "recorded" && record.status !== "stale"))
            return [];
        const category = categoryLabel(record);
        if (category === undefined) return [];
        const distance = distances.get(slot.recordId);
        return [
            {
                recordId: slot.recordId,
                name: nameOf(record),
                category,
                display: distance ?? NOT_KNOWN,
                known: distance !== undefined,
            },
        ];
    });
    const more = generated.nearbyPlaces.moreNearby;
    return {
        rows,
        moreNearby: more > 0 ? more : undefined,
        pins,
        incomplete: NEARBY_TOPICS.some(
            (key) => generated.topics.find((topic) => topic.key === key)?.outcome !== "found",
        ),
    };
}

/** The sample area's postcode, read from the sample school's record (rule 2); undefined when the files do not hold it. */
export function samplePostcode(): string | undefined {
    return sampleSchool().postcode;
}

export function heroPlaces(postcode: string | undefined = samplePostcode()): HeroPlaces {
    // With no postcode there is no area to read: the card then says "Not known" (rule 7).
    return buildHeroPlaces(areaResult, postcodeArea, postcode ?? "");
}

// splitDistance lives in split-distance.ts, which imports no data, so the hero card (browser code) does not carry the data files.
export { splitDistance } from "./split-distance";
