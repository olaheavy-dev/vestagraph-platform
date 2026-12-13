"use client";

import { useSyncExternalStore } from "react";

// Tailwind's `lg` is 64rem (1024 px): from it up the area result sits beside the chat; below it, it opens as a modal sheet.
const QUERY = "(min-width: 64rem)";

function subscribe(onChange: () => void) {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
    const list = window.matchMedia(QUERY);
    list.addEventListener("change", onChange);
    return () => list.removeEventListener("change", onChange);
}

function getSnapshot() {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return true;
    return window.matchMedia(QUERY).matches;
}

/** True from `lg` up. The server render says true; the side region is shown or hidden by CSS, so nothing visible depends on it. */
export function useIsDesktop(): boolean {
    return useSyncExternalStore(subscribe, getSnapshot, () => true);
}
