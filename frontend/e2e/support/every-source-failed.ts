import type { Found } from "../../src/lib/area/types";

/**
 * An answer in which every source failed (AREA-31, AREA-34): the given found answer for `postcode`, every record `source-failed` with
 * no value, every counted topic `not-known`, and the counts made to match. Used only by the e2e steps, which mock the API with it.
 * The counts are derived from the topics (a count of the list, not a figure of ours), and nothing in the given answer changes. The area
 * figures are the area package's for records that are all gaps: no place held and no bars (DA-48).
 */
export function everySourceFailed(answer: Found, postcode: string): Found {
    const topics = answer.result.topics.map((topic) => ({
        ...topic,
        outcome: "not-known" as const,
    }));
    return {
        ...answer,
        postcode,
        result: {
            ...answer.result,
            postcode,
            topics,
            glance: {
                ...answer.result.glance,
                found: 0,
                notKnown: topics.length,
                coverageFound: 0,
            },
            // A failed record is not held (DA-48), so the area package gives no place, no bar and no green-space share.
            heldPlaces: { count: 0, farthestMetres: null, bars: [] },
            greenSpaceBar: null,
        },
        records: answer.records.map((record) => {
            // eslint-disable-next-line @typescript-eslint/no-unused-vars -- the value is dropped: a failed lookup holds none
            const { value, ...rest } = record;
            return { ...rest, postcode, status: "source-failed" as const };
        }),
    } as Found;
}
