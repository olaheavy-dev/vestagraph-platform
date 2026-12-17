import { foundAnswerFor, NON_SAMPLE_POSTCODE } from "./area-answers";
import type { FoundAnswer } from "./area-api";

// A real-postcode answer with OpenStreetMap places (batch 7, 7D; #133, DA-51), for the parity spec area-osm-places-real.spec.ts and the
// AREA-59 to AREA-65 steps (steps/area-osm-places.steps.ts). The answer is the sample's under another postcode, with the amenity records
// changed to look like the area reader's (7C): the register's credit line on each (7R), no childcare row, one park with no name measured
// to its nearest edge (`measuredTo: "nearest-edge"`), and a hospital with none inside the limit. Every figure is an input to the mock.

// The register's attribution for `openstreetmap-england` (packages/fixtures/reference/source-register.json), as the reader sends it.
export const OSM =
    "© OpenStreetMap contributors. The data is available under the Open Database Licence (ODbL). https://www.openstreetmap.org/copyright";
export const COPYRIGHT = "https://www.openstreetmap.org/copyright";
// The wording file's amenity methods (packages/fixtures/reference/area-record-wording.json).
export const STRAIGHT = "straight-line from the postcode centre";
export const EDGE = "to the nearest edge of the park, straight line from the postcode centre";
// The records' own limit for health places (the same wording file's amenity doesNotEstablish).
export const HEALTH_LIMIT =
    "A location in a volunteer-mapped source does not establish that the place is open, complete, or accepting new customers or patients.";

export type Loose = {
    id: string;
    topic: string;
    subtype?: string;
    status: string;
    label: string;
    value?: Record<string, unknown>;
    source: Record<string, unknown>;
    [key: string]: unknown;
};
export type Result = {
    topics: { key: string; outcome: string }[];
    distances: { recordId: string }[];
    searchDistances: { recordId: string; metres: number | string; display: string }[];
    glance: { questions: { recordId: string }[] };
    heldPlaces?: { count: number };
};

export const PARK_ID = "REAL-OSM-PARK";
export const HOSPITAL_GAP = "REAL-OSM-HOSPITAL-GAP";

/** A real-looking answer: the sample's amenity records as the reader sends them, with no childcare row. */
export function realOsmAnswer(): FoundAnswer {
    const answer = foundAnswerFor(NON_SAMPLE_POSTCODE);
    const records = answer.records as unknown as Loose[];
    const result = answer.result as unknown as Result;
    const kept = records.filter((r) => !(r.topic === "amenity" && r.subtype === "childcare"));
    for (const record of kept) {
        if (record.topic !== "amenity") continue;
        record.source = {
            origin: "official-dataset",
            label: "OpenStreetMap places (England extract)",
            date: "2026-12-01",
            synthetic: false,
            citationUrl: COPYRIGHT,
            attribution: OSM,
        };
        if (record.value) {
            record.value.distanceMethod = STRAIGHT;
            record.value.measuredTo = "postcode-centre";
            record.label = String(record.value.name).replace(/ \(synthetic\)$/, "");
            record.value.name = record.label;
        }
    }
    // The park: no name in OpenStreetMap (the job's plain label, DA-51) and measured to its nearest edge (7C).
    const park = kept.find((r) => r.subtype === "park")!;
    const oldParkId = park.id;
    park.id = PARK_ID;
    park.label = "Park (no name recorded)";
    park.value = {
        ...park.value,
        name: "Park (no name recorded)",
        distanceMethod: EDGE,
        measuredTo: "nearest-edge",
    };
    for (const list of [
        result.distances,
        (result.heldPlaces as { bars?: { recordId: string }[] })?.bars ?? [],
    ])
        for (const entry of list) if (entry.recordId === oldParkId) entry.recordId = PARK_ID;
    // A hospital with none inside the limit: the reader's per-subtype label (7D), and the answer's own search distance (an input).
    const template = kept.find((r) => r.subtype === "supermarket")!;
    const gap: Loose = {
        ...structuredClone(template),
        id: HOSPITAL_GAP,
        subtype: "hospital",
        status: "no-record-in-source",
        label: "No hospital recorded in this source",
        doesNotEstablish: "No matching record in this source does not mean none exists.",
    };
    delete gap.value;
    kept.push(gap);
    const ids = new Set(kept.map((r) => r.id));
    result.searchDistances = [
        ...result.searchDistances.filter((entry) => ids.has(entry.recordId)),
        { recordId: HOSPITAL_GAP, metres: 5000, display: "3.1 miles" },
    ];
    result.glance.questions = result.glance.questions.filter((q) => ids.has(q.recordId));
    answer.records = kept as unknown as FoundAnswer["records"];
    return answer;
}
