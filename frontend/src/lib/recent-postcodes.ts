import { isCompletePostcode, normalisePostcode } from "@/lib/postcode";

// Recent postcodes (LAND-22 to LAND-24, RECENT-01 to RECENT-14): a short list kept only in this browser, under one key. The key is
// absent while the setting is off, so nothing is written before the visitor turns it on (the one exception: expired entries are
// removed from a list that already exists). Nothing here reads or writes a request, a cookie or a title (RECENT-11).
// Web Storage: https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API

export type RecentEntry = { postcode: string; addedOn: string };
export type RecentState =
    { kind: "off" } | { kind: "on"; entries: readonly RecentEntry[] } | { kind: "unavailable" };
export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const RECENT_KEY = "vestagraph.recent-postcodes";
export const MAX_RECENT = 5;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const pad = (n: number) => String(n).padStart(2, "0");

/** The local calendar date as YYYY-MM-DD. */
export function localToday(now: Date = new Date()): string {
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** The earliest `addedOn` that is still kept: the same calendar day 12 months before `today` (29 Feb clamps to 28 Feb). */
export function keptSince(today: string): string {
    const year = Number(today.slice(0, 4)) - 1;
    const monthDay = today.slice(5);
    return `${year}-${monthDay === "02-29" ? "02-28" : monthDay}`;
}

function parse(raw: string): RecentEntry[] | null {
    let value: unknown;
    try {
        value = JSON.parse(raw);
    } catch {
        return null;
    }
    if (typeof value !== "object" || value === null) return null;
    const { version, entries } = value as { version?: unknown; entries?: unknown };
    if (version !== 1 || !Array.isArray(entries)) return null;
    const kept: RecentEntry[] = [];
    for (const entry of entries as unknown[]) {
        if (typeof entry !== "object" || entry === null) return null;
        const { postcode, addedOn } = entry as { postcode?: unknown; addedOn?: unknown };
        if (typeof postcode !== "string" || !isCompletePostcode(postcode)) return null;
        if (typeof addedOn !== "string" || !DATE.test(addedOn)) return null;
        // A hand-edited or damaged value cannot show a postcode twice or more than five.
        if (!kept.some((entry) => entry.postcode === postcode)) kept.push({ postcode, addedOn });
    }
    return kept.slice(0, MAX_RECENT);
}

const serialise = (entries: readonly RecentEntry[]) => JSON.stringify({ version: 1, entries });

function read(store: StorageLike, today: string): RecentState {
    const raw = store.getItem(RECENT_KEY);
    if (raw === null) return { kind: "off" };
    const parsed = parse(raw);
    if (parsed === null) return { kind: "off" };
    const since = keptSince(today);
    const entries = parsed.filter((entry) => entry.addedOn >= since);
    // The one write a read can make: dropping entries past the 12 months from a list that already exists (RECENT-14). A browser that
    // will not take it still reads fine, so a failure here is ignored.
    if (entries.length !== parsed.length) {
        try {
            store.setItem(RECENT_KEY, serialise(entries));
        } catch {
            // The older entries are still dropped from what is shown.
        }
    }
    return { kind: "on", entries };
}

/** Writes the list and reads it back. False when the browser would not keep it; the caller decides what that means. */
function tryWrite(store: StorageLike, entries: readonly RecentEntry[]): boolean {
    try {
        const text = serialise(entries);
        store.setItem(RECENT_KEY, text);
        return store.getItem(RECENT_KEY) === text;
    } catch {
        return false;
    }
}

export function readRecent(storage: () => StorageLike, today: string): RecentState {
    try {
        return read(storage(), today);
    } catch {
        return { kind: "unavailable" };
    }
}

export function turnOn(storage: () => StorageLike): RecentState {
    try {
        const store = storage();
        if (tryWrite(store, [])) return { kind: "on", entries: [] };
        store.removeItem(RECENT_KEY);
    } catch {
        // Storage is not reachable at all: nothing was kept.
    }
    return { kind: "unavailable" };
}

export function turnOff(storage: () => StorageLike): RecentState {
    try {
        storage().removeItem(RECENT_KEY);
        return { kind: "off" };
    } catch {
        return { kind: "unavailable" };
    }
}

/**
 * Deletes the list but keeps the setting on. It reads the current state first and writes only when the setting is on: in a tab that
 * has not heard that another tab turned it off, "Clear" must not create the key again (that would turn it on without consent,
 * RECENT-09, decision 0014). A Clear the browser will not write deletes the key, so the result matches what a reload would read.
 */
export function clearRecent(storage: () => StorageLike, today: string): RecentState {
    try {
        const store = storage();
        const state = read(store, today);
        if (state.kind !== "on") return state;
        if (tryWrite(store, [])) return { kind: "on", entries: [] };
        store.removeItem(RECENT_KEY);
        return { kind: "off" };
    } catch {
        return { kind: "unavailable" };
    }
}

/**
 * Adds a postcode, newest first, once, at most MAX_RECENT. Writes nothing while the setting is off (RECENT-01). If the browser will
 * not keep the new list (a full disk), the earlier list and the setting stay as they were; only this postcode is not kept.
 */
export function addRecent(
    storage: () => StorageLike,
    postcode: string,
    today: string,
): RecentState {
    try {
        const store = storage();
        const state = read(store, today);
        if (state.kind !== "on") return state;
        const tidy = normalisePostcode(postcode);
        if (!isCompletePostcode(tidy)) return state;
        // A repeat of the top postcode on the same day changes nothing (onFound may fire again on a retry or Back).
        const top = state.entries[0];
        if (top?.postcode === tidy && top.addedOn === today) return state;
        const entries = [
            { postcode: tidy, addedOn: today },
            ...state.entries.filter((entry) => entry.postcode !== tidy),
        ].slice(0, MAX_RECENT);
        return tryWrite(store, entries) ? { kind: "on", entries } : state;
    } catch {
        return { kind: "unavailable" };
    }
}
