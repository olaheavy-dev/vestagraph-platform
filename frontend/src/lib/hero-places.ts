import { HERO_PIN_SLOTS } from "@/components/art/HeroMapArt";
import type { IconName, PinCategory } from "@/components/art/Icon";
import type { GeneratedAreaResult } from "./fixtures/types/generated-area-result";
import type { PostcodeArea } from "./fixtures/types/postcode-area";
import areaResultJson from "./generated/area-result.json";
import postcodeAreaJson from "./generated/postcode-area.json";

// The generated copies, read through the contract types (one conversion each, as in sample-school.ts).
const areaResult = areaResultJson as unknown as GeneratedAreaResult;
const postcodeArea = postcodeAreaJson as unknown as PostcodeArea;

// The landing hero's card and map pins (FE-95 as corrected, FE-97; board LAND-06, LAND-07). Every name, distance and count is read
// from the generated files (AGENTS.md rule 2): this file types no figure. Missing data is "Not known", never zero (rule 7), and a
// count of zero is not shown at all, so "+0" can never appear.
const NOT_KNOWN = "Not known";
const SAMPLE_POSTCODE = "NB1 4XY";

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

/** The board's words for each pin kind. */
const PIN_LABEL: Readonly<{ [K in PinCategory]: string }> = {
    bus: "Bus stop",
    rail: "Railway station",
    shop: "Supermarket",
    school: "School",
    park: "Park",
    health: "GP surgery",
    pharmacy: "Pharmacy",
    police: "Police station",
    worship: "Place of worship",
};

/** The pin kind the board drew a record as, keyed by record ID (the same in both variants). */
function slotCategory(recordId: string): PinCategory | undefined {
    return HERO_PIN_SLOTS.desktop.find((slot) => slot.recordId === recordId)?.category;
}

function textField(value: unknown, key: string): string | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const field = (value as { [key: string]: unknown })[key];
    return typeof field === "string" ? field : undefined;
}

/** A record's category in words: the school's phase when it has one, else the board's word for the pin kind, else undefined. */
export function categoryLabel(record: Pick<Record, "id" | "topic" | "value">): string | undefined {
    if (record.topic === "school") {
        const phase = textField(record.value, "phase");
        if (phase === "primary") return "Primary school";
        if (phase === "secondary") return "Secondary school";
    }
    const category = slotCategory(record.id);
    return category === undefined ? undefined : PIN_LABEL[category];
}

/** "Mill Road supermarket (synthetic)" as "Mill Road supermarket": the page says "Sample" instead (founder, 30 Nov 2026). */
export function stripSyntheticSuffix(name: string): string {
    return name.replace(/\s*\(synthetic\)$/, "");
}

export type HeroRow = { recordId: string; category: string; name: string; display: string };
export type HeroPin = { recordId: string; name: string; category: string; display: string };

export type HeroPlaces = {
    rows: HeroRow[];
    /** The generated "+N more nearby" count; undefined when it is zero or not known, so no "+0" line is ever drawn. */
    moreNearby: number | undefined;
    /** The generated ring of the count (FE-97), not the drawn ring. */
    ringDisplay: string;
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
            ringDisplay: NOT_KNOWN,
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
    const pins = HERO_PIN_SLOTS.desktop.flatMap((slot) => {
        const record = records.get(slot.recordId);
        if (record === undefined) return [];
        return [
            {
                recordId: slot.recordId,
                name: nameOf(record),
                category: categoryLabel(record) ?? PIN_LABEL[slot.category],
                display: distances.get(slot.recordId) ?? NOT_KNOWN,
            },
        ];
    });
    const more = generated.nearbyPlaces.moreNearby;
    return {
        rows,
        moreNearby: more > 0 ? more : undefined,
        ringDisplay: generated.nearbyPlaces.ringDisplay,
        pins,
        incomplete: NEARBY_TOPICS.some(
            (key) => generated.topics.find((topic) => topic.key === key)?.outcome !== "found",
        ),
    };
}

export function heroPlaces(postcode: string = SAMPLE_POSTCODE): HeroPlaces {
    return buildHeroPlaces(areaResult, postcodeArea, postcode);
}

/** The short source names the "Data from" wall uses (founder, 30 Nov 2026, W3-3), by the kind of record; each with its source icon. */
const SOURCE_STAMP: Readonly<{ [topic: string]: { name: string; icon: IconName } }> = {
    "transport-stop": { name: "NaPTAN", icon: "source-stop" },
    school: { name: "Department for Education", icon: "source-education" },
    amenity: { name: "OpenStreetMap", icon: "source-map" },
};

/** The source stamps for some records, each once, in the order they first appear. A kind with no stamp gives none (nothing is invented). */
export function heroSources(recordIds: readonly string[]): { name: string; icon: IconName }[] {
    const topics = new Map(postcodeArea.area.map((record) => [record.id, record.topic]));
    const stamps = recordIds.flatMap((id) => {
        const stamp = SOURCE_STAMP[topics.get(id) ?? ""];
        return stamp === undefined ? [] : [stamp];
    });
    return stamps.filter((stamp, i) => stamps.findIndex((s) => s.name === stamp.name) === i);
}

/** A generated distance such as "1,300 m" split into its number and unit, so the card can set the unit smaller; undefined if it has another shape. */
export function splitDistance(display: string): { value: string; unit: string } | undefined {
    const match = /^([\d,.]+)\s?(km|m)$/.exec(display);
    return match === null ? undefined : { value: match[1]!, unit: match[2]! };
}
