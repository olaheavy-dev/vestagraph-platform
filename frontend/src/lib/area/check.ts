import { api } from "@/lib/api/browser";
import type { AreaAnswer, SampleSet } from "./types";

export type CheckOutcome =
    | { kind: "answer"; answer: AreaAnswer; sample: boolean; placeName: string | null }
    | { kind: "closed" }
    /** The API refused the text as not a postcode (422): the form's own inline message (AREA-04). */
    | { kind: "invalid" }
    /** The postcode lookup could not reach its database (503, AREA-28): not "not found", and not our own request failing. */
    | { kind: "lookupUnavailable" }
    | { kind: "couldNotLoad" };

type Options = {
    samples: SampleSet;
    signal: AbortSignal;
    client?: Pick<typeof api, "POST">;
    loadSamples?: () => Promise<typeof import("./sample-answers")>;
};

// The title of the 503 the API sends while the area check is closed (packages/vestagraph-api, "Not available yet").
const CLOSED_TITLE = "Not available yet";

// The problem type of the 503 the API sends when the postcode lookup cannot reach its database (AREA-28).
const LOOKUP_UNAVAILABLE_TYPE = "https://vestagraph.com/problems/postcode-lookup-unavailable";

const KNOWN_STATES = ["found", "notFound", "notCovered", "retired", "noLocation"];
const KNOWN_NATIONS = ["wales", "scotland", "northern-ireland", "crown-dependency"];
const KNOWN_PLACES = ["channel-islands", "isle-of-man"];

const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

const isWholePercent = (value: unknown): boolean =>
    Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 100;

const isBar = (value: unknown): boolean =>
    isObject(value) && typeof value.recordId === "string" && isWholePercent(value.percent);

/**
 * The area figures the page draws (DA-48), when the answer carries them: the places held (a whole count, the farthest held distance as
 * a number, decimal text or null, and one bar per place with a whole percent from 0 to 100) and the green-space bar (a bar or null). An
 * answer without them (an older answer) is still drawn, with no count and no bars (rule 7); an answer whose figures are malformed is
 * not, so a broken figure is never drawn as a bar.
 */
function hasValidFigures(result: Record<string, unknown>): boolean {
    const { heldPlaces, greenSpaceBar } = result;
    if (heldPlaces !== undefined) {
        if (!isObject(heldPlaces)) return false;
        const { count, farthestMetres, bars } = heldPlaces;
        if (!Number.isInteger(count) || (count as number) < 0) return false;
        if (
            farthestMetres !== null &&
            typeof farthestMetres !== "number" &&
            typeof farthestMetres !== "string"
        )
            return false;
        if (!Array.isArray(bars) || !bars.every(isBar)) return false;
    }
    return greenSpaceBar === undefined || greenSpaceBar === null || isBar(greenSpaceBar);
}

/**
 * Whether an answer has the shape the result page reads: a known state and, for a found answer, the postcode, the records and the
 * result's glance, topics and distances. An answer that does not is read as "could not load" rather than drawn (a half-empty result
 * would break the page, or show a gap as a clean result).
 */
function hasKnownShape(data: unknown): data is AreaAnswer {
    if (!isObject(data) || !KNOWN_STATES.includes(String(data.state))) return false;
    // A retired postcode carries the month it stopped ("YYYY-MM"); without one the card would have to make a month up.
    if (data.state === "retired")
        return typeof data.retiredOn === "string" && data.retiredOn !== "";
    if (data.state === "notCovered") {
        if (!KNOWN_NATIONS.includes(String(data.nation))) return false;
        // A Crown dependency answer names its place; without one the card would have to guess it (rule 7).
        return data.nation !== "crown-dependency" || KNOWN_PLACES.includes(String(data.place));
    }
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
        Array.isArray(result.distances) &&
        // The search distances, the council's rent and the border flag are quoted by the page (TOPIC-09, TOPIC-33, AREA-32); without
        // them a gap would lose its distance or a border go unsaid, so an answer without them is not drawn.
        Array.isArray(result.searchDistances) &&
        isObject(result.councilRent) &&
        typeof result.crossesBorder === "boolean" &&
        hasValidFigures(result)
    );
}

function isAbort(error: unknown): boolean {
    return error instanceof Error && error.name === "AbortError";
}

/**
 * Checks one postcode (design, agent's calls 2 and 3). A sample postcode is answered from the bundled copies, with no request.
 * Any other postcode is posted to /api/area-check (the postcode is in the body only). Only a 503 titled "Not available yet" is the
 * closed check, a 422 is the form's own message, and a 503 of the lookup problem type is AREA-28; every other failure, and an answer of an unknown shape, is "could not load". An aborted call rejects with the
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
        const problem = error as { title?: unknown; type?: unknown } | undefined;
        if (response.status === 503 && problem?.title === CLOSED_TITLE) return { kind: "closed" };
        if (response.status === 503 && problem?.type === LOOKUP_UNAVAILABLE_TYPE) {
            return { kind: "lookupUnavailable" };
        }
        if (response.status === 422) return { kind: "invalid" };
        return { kind: "couldNotLoad" };
    } catch (failure) {
        if (isAbort(failure) || signal.aborted) throw failure;
        return { kind: "couldNotLoad" };
    }
}
