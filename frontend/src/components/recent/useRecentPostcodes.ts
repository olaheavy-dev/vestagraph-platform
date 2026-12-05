"use client";

import { useState, useSyncExternalStore } from "react";
import {
    addRecent,
    clearRecent,
    localToday,
    readRecent,
    turnOff as storeTurnOff,
    turnOn as storeTurnOn,
    type RecentState,
    type StorageLike,
} from "@/lib/recent-postcodes";

export type RecentPostcodesApi = {
    /** `null` on the server and until the browser has read its storage: nothing is drawn until then. */
    state: RecentState | null;
    turnOn(): void;
    turnOff(): void;
    clear(): void;
    add(postcode: string): void;
    /** True from "Clear" until the next change, so the panel can say the list was deleted. */
    cleared: boolean;
};

type Options = { storage?: () => StorageLike; today?: () => string };
type Snapshot = { state: RecentState; cleared: boolean };
const browserStorage = (): StorageLike => window.localStorage;

// A small store for one panel. The browser's storage is read the first time the browser asks for the snapshot, never on the server:
// useSyncExternalStore uses the server snapshot (null) for the server render and for hydration, then switches to the real one, so
// the panel cannot flash "off" before a list (React: https://react.dev/reference/react/useSyncExternalStore).
function createStore(options: Options) {
    const storage = () => (options.storage ?? browserStorage)();
    const today = () => (options.today ?? localToday)();
    let snapshot: Snapshot | null = null;
    const listeners = new Set<() => void>();
    const set = (state: RecentState, cleared = false) => {
        snapshot = { state, cleared };
        listeners.forEach((listener) => listener());
    };
    return {
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => void listeners.delete(listener);
        },
        getSnapshot(): Snapshot {
            snapshot ??= { state: readRecent(storage, today()), cleared: false };
            return snapshot;
        },
        turnOn: () => set(storeTurnOn(storage)),
        turnOff: () => set(storeTurnOff(storage)),
        clear: () => set(clearRecent(storage), true),
        add: (postcode: string) => set(addRecent(storage, postcode, today())),
    };
}

/** The Recent postcodes setting and list (LAND-22 to LAND-24). */
export function useRecentPostcodes(options: Options = {}): RecentPostcodesApi {
    const [store] = useState(() => createStore(options));
    const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, () => null);
    return {
        state: snapshot?.state ?? null,
        cleared: snapshot?.cleared ?? false,
        turnOn: store.turnOn,
        turnOff: store.turnOff,
        clear: store.clear,
        add: store.add,
    };
}
