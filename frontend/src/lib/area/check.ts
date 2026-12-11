import { api } from "@/lib/api/browser";
import type { AreaAnswer, SampleSet } from "./types";

export type CheckOutcome =
    | { kind: "answer"; answer: AreaAnswer; sample: boolean; placeName: string | null }
    | { kind: "closed" }
    | { kind: "couldNotLoad" };

type Options = {
    samples: SampleSet;
    signal: AbortSignal;
    client?: Pick<typeof api, "POST">;
    loadSamples?: () => Promise<typeof import("./sample-answers")>;
};

// The title of the 503 the API sends while the area check is closed (packages/vestagraph-api, "Not available yet").
const CLOSED_TITLE = "Not available yet";

// The API can also answer `retired` and `noLocation` (R1); the page reads them in F1, so until then they are
// "could not load" rather than a half-drawn card.
const KNOWN_STATES = ["found", "notFound", "notCovered"];

const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Whether an answer has the shape the result page reads: a known state and, for a found answer, the postcode, the records and the
 * result's glance, topics and distances. An answer that does not is read as "could not load" rather than drawn (a half-empty result
 * would break the page, or show a gap as a clean result).
 */
function hasKnownShape(data: unknown): data is AreaAnswer {
    if (!isObject(data) || !KNOWN_STATES.includes(String(data.state))) return false;
    if (data.state !== "found") return true;
    const { result } = data;
    if (typeof data.postcode !== "string" || !Array.isArray(data.records) || !isObject(result))
        return false;
    const { glance } = result;
    return (
        isObject(glance) &&
        Array.isArray(glance.questions) &&
        Array.isArray(glance.checkInPerson) &&
        ["found", "notKnown", "coverageFound", "coverageTotal"].every(
            (key) => typeof glance[key] === "number",
        ) &&
        Array.isArray(result.topics) &&
        Array.isArray(result.distances)
    );
}

function isAbort(error: unknown): boolean {
    return error instanceof Error && error.name === "AbortError";
}

/**
 * Checks one postcode (design, agent's calls 2 and 3). A sample postcode is answered from the bundled copies, with no request.
 * Any other postcode is posted to /api/area-check (the postcode is in the body only). Only a 503 titled "Not available yet" is the
 * closed check; every other failure, and an answer of an unknown shape, is "could not load". An aborted call rejects with the
 * AbortError, and the caller ignores it.
 */
export async function checkPostcode(
    postcode: string,
    { samples, signal, client = api, loadSamples = () => import("./sample-answers") }: Options,
): Promise<CheckOutcome> {
    if (samples.postcodes.includes(postcode)) {
        const loaded = await loadSamples();
        const answer = loaded.sampleAnswer(postcode);
        if (answer) {
            return {
                kind: "answer",
                answer,
                sample: true,
                placeName: loaded.samplePlaceName(postcode),
            };
        }
    }
    try {
        const { data, error, response } = await client.POST("/api/area-check", {
            body: { postcode },
            signal,
        });
        if (signal.aborted) throw new DOMException("The check was cancelled.", "AbortError");
        if (data !== undefined && hasKnownShape(data)) {
            return { kind: "answer", answer: data, sample: false, placeName: null };
        }
        const title = (error as { title?: unknown } | undefined)?.title;
        if (response.status === 503 && title === CLOSED_TITLE) return { kind: "closed" };
        return { kind: "couldNotLoad" };
    } catch (failure) {
        if (isAbort(failure) || signal.aborted) throw failure;
        return { kind: "couldNotLoad" };
    }
}
