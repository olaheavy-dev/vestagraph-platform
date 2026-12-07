"use client";

import { useSyncExternalStore } from "react";

// The result's right column shows from a container width of 70 rem (`@[70rem]`), and the page keeps 2 rem either side, so it shows from a
// window of 74 rem. "rem" there is the page's own text size, which the Display panel's Large text raises to 118.75% (19 px), so a media
// query in rem (always the browser's 16 px) would disagree with the column. The width is compared with 74 times the root's computed
// font size instead. Below it there is no column for a panel to take the place of, so a topic opens as a bottom sheet.
const COLUMN_WINDOW_REM = 74;

function subscribe(onChange: () => void) {
    if (typeof window === "undefined") return () => {};
    window.addEventListener("resize", onChange);
    // The text size changes the root's font size (the Display panel sets an attribute on <html>).
    const observer = new MutationObserver(onChange);
    observer.observe(document.documentElement, { attributes: true });
    return () => {
        window.removeEventListener("resize", onChange);
        observer.disconnect();
    };
}

function getSnapshot() {
    const rootPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    return window.innerWidth >= COLUMN_WINDOW_REM * rootPx;
}

/** True when the right column is on the page, so a topic opens as a panel in its place; false when it opens as a bottom sheet. */
export function usePanelLayout(): boolean {
    return useSyncExternalStore(subscribe, getSnapshot, () => true);
}
