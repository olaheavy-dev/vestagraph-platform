import type { ResultView } from "@/lib/area/view";

// The area handed to the chat by an entry point ("Ask about this area"), held in the app's memory only: never in an address,
// cookie or browser storage (WCHAT-66, WCHAT-75). A reload or a new tab starts with none (WCHAT-159). The entry points on the
// area pages are not built yet; they will call `handOverArea` before moving to /chat.

export type Handover = { view: ResultView; from: "area" };

let pending: Handover | null = null;

export function handOverArea(handover: Handover): void {
    pending = handover;
}

/** The area handed over, read once by the chat page. */
export function takeHandover(): Handover | null {
    const taken = pending;
    pending = null;
    return taken;
}
