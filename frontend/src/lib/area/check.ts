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

const KNOWN_STATES = ["found", "notFound", "notCovered"];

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
        if (data !== undefined && KNOWN_STATES.includes((data as { state: string }).state)) {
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
