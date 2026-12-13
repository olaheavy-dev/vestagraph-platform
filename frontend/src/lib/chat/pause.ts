import type { PauseKind } from "./copy";

/** Which line wins when several apply (design section 3): the first of these. Only one line shows at a time (WCHAT-128 to 142). */
export const PAUSE_ORDER: readonly PauseKind[] = [
    "unavailable",
    "monthly",
    "daily",
    "own",
    "rate",
    "turn",
];

/** The one pause to show of those that apply, or null when none does. */
export function firstPause(kinds: readonly PauseKind[]): PauseKind | null {
    return PAUSE_ORDER.find((kind) => kinds.includes(kind)) ?? null;
}
