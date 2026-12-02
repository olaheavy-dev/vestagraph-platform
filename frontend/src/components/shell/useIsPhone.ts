"use client";

import { useSyncExternalStore } from "react";

// Tailwind's `md` is 48rem. Below it, the Display panel is a bottom sheet; from it up, a popover (D-1).
const QUERY = "(min-width: 48rem)";

function subscribe(onChange: () => void) {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
    const list = window.matchMedia(QUERY);
    list.addEventListener("change", onChange);
    return () => list.removeEventListener("change", onChange);
}

function getSnapshot() {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
    return !window.matchMedia(QUERY).matches;
}

/**
 * True below `md` (a phone width). The server and the first client render say false (the panel is closed then, so
 * nothing visible differs); a browser without `matchMedia` also gets the popover.
 */
export function useIsPhone(): boolean {
    return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
