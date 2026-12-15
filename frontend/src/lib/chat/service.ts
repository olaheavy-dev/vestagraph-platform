import { STATEMENT_VERSION, type PauseKind } from "./copy";

// What the chat page needs from the chat's server. The server (the AI gateway, the bot check and the limiter; decisions 0063, 0064
// and 0066) is not built yet, so this is the page's side only: the shapes it draws from. The server task fixes the real contract
// (OpenAPI) and supplies a service that speaks it; until then the page uses `unconnectedChatService`, which fails closed (0063:
// "it fails closed when the bot check or the limiter can't run"). The page never calculates a figure (rule 2): every distance,
// walking time and count below arrives as the server wrote it.

/** The consent receipt (WCHAT-113, WCHAT-122): the time of the tap and the statement version shown. Held in the tab's memory only. */
export type ConsentReceipt = { agreedAt: string; statementVersion: number };

export function makeReceipt(now: Date): ConsentReceipt {
    return { agreedAt: now.toISOString(), statementVersion: STATEMENT_VERSION };
}

export type CheckCause = "timeout" | "no-crypto" | "unavailable";
export type CheckOutcome = { ok: true } | { ok: false; cause: CheckCause };

/**
 * One place in a Nearby widget, quoted from the tool result (WCHAT-13). `display` and `walking` are null when not recorded (rule 7).
 * `bar` (DA-48, #638) is the place's distance as a whole percent of the farthest held place, worked out by the server with
 * `vestagraph_area` (the same rule as the Check an area page); the page only draws it. Null, or absent, means no bar: never 0.
 */
export type WidgetPlace = {
    name: string;
    display: string | null;
    walking: string | null;
    bar?: number | null;
};
export type NearbyWidget = {
    kind: "nearby";
    postcode: string;
    sample: boolean;
    places: WidgetPlace[];
    sources: string[];
};
/** A tool result whose widget the page cannot draw yet (only "nearby" is built); drawn as nothing, never as an empty result. */
export type OtherWidget = { kind: string; postcode: string };
export type Widget = NearbyWidget | OtherWidget;

/** True for the Nearby widget, the only kind the page draws yet (WCHAT-12 asks for more; see the pull request's "Not built yet"). */
export function isNearby(widget: Widget): widget is NearbyWidget {
    return widget.kind === "nearby" && "places" in widget;
}

export type StepState = "done" | "now" | "waiting";

/** What the server streams for one message. Sentences arrive only after the output guard has passed them (WCHAT-09). */
export type ChatEvent =
    | { type: "sentence"; text: string }
    | { type: "widget-loading"; kind: string }
    | { type: "widget"; widget: Widget }
    | { type: "steps"; steps: { label: string; state: StepState }[] }
    | { type: "guard-stopped" }
    | { type: "paused"; kinds: PauseKind[] }
    | { type: "dropped" }
    | { type: "done"; left: number | null };

export type OutgoingMessage = { text: string; receipt: ConsentReceipt; postcode: string | null };

/**
 * The chat's server, as the page sees it. An implementation may reject or throw from any call (a dropped connection, a server
 * error): the page then fails closed with "Chat unavailable right now" (decision 0063). It never fails open. A send that fails after
 * its answer has started marks that answer as dropped, with Retry (WCHAT-16). A send ended by the page's abort signal (Stop, New chat)
 * may reject (an AbortError): the page ends it quietly, with no notice.
 */
export interface ChatService {
    /** False while the chat's server does not exist: the page opens on the unavailable line, which carries the "In development" mark. */
    readonly connected: boolean;
    /** The pauses that apply on arrival (WCHAT-123); empty when the chat can open. */
    arrival(): Promise<PauseKind[]>;
    /** The invisible bot check (ALTCHA), on the consent tap and before every 5 sends after it (WCHAT-113, WCHAT-120). */
    check(): Promise<CheckOutcome>;
    send(message: OutgoingMessage, signal: AbortSignal): AsyncIterable<ChatEvent>;
}

const hasWebCrypto = (): boolean =>
    typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.subtle !== "undefined";

/**
 * The service while the chat's server does not exist. It asks nothing over the network and fails closed: with no server the chat
 * cannot run, so arriving reports "unavailable" and the page shows that line in place of the consent card, with no bot check and
 * no receipt (WCHAT-123, design section 3). Its check and send also answer "unavailable" (or that the browser lacks Web Crypto,
 * WCHAT-117), in case anything calls them.
 */
export const unconnectedChatService: ChatService = {
    connected: false,
    arrival: () => Promise.resolve(["unavailable"]),
    check: () =>
        Promise.resolve(
            hasWebCrypto()
                ? { ok: false, cause: "unavailable" }
                : { ok: false, cause: "no-crypto" },
        ),
    send: async function* () {
        yield { type: "paused", kinds: ["unavailable"] };
    },
};
