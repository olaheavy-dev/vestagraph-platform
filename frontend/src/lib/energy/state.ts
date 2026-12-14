import type { LookupResult } from "./lookup";

/**
 * What the page shows after a press of "Search". `typed` is what the visitor typed, sent back so the field keeps it (ENERGY-08) when the
 * form ran without JavaScript (ENERGY-58); it is never put in a URL, the title or storage.
 */
export type LookupState = { typed: string } & (
    { kind: "empty" } | { kind: "format-error" } | LookupResult
);

export const INITIAL_STATE: LookupState = { kind: "empty", typed: "" };
