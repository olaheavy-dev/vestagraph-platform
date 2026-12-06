"use client";

import { useSyncExternalStore } from "react";

// The result's right column shows from a container width of 70 rem, which is a window of 74 rem (the page keeps 2 rem either side). Below
// it there is no column for a topic panel to take the place of, so a topic opens as a bottom sheet there, as it does on a phone.
const QUERY = "(min-width: 74rem)";

function subscribe(onChange: () => void) {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
    const list = window.matchMedia(QUERY);
    list.addEventListener("change", onChange);
    return () => list.removeEventListener("change", onChange);
}

function getSnapshot() {
    // A browser without `matchMedia` gets the panel, as `useIsPhone` gives it the desktop layout.
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return true;
    return window.matchMedia(QUERY).matches;
}

/** True when the right column is on the page, so a topic opens as a panel in its place; false when it opens as a bottom sheet. */
export function usePanelLayout(): boolean {
    return useSyncExternalStore(subscribe, getSnapshot, () => true);
}
