"use client";

import { useSyncExternalStore } from "react";

export type Fragment = { kind: "none" } | { kind: "sample" } | { kind: "postcode"; value: string };

function decode(value: string): string {
    try {
        return decodeURIComponent(value);
    } catch {
        return value; // a malformed % sequence: show the text as typed
    }
}

export function readFragment(hash: string): Fragment {
    const text = hash.startsWith("#") ? hash.slice(1) : hash;
    if (text === "sample") return { kind: "sample" };
    if (text.startsWith("postcode="))
        return { kind: "postcode", value: decode(text.slice("postcode=".length)) };
    return { kind: "none" };
}

function subscribe(onChange: () => void) {
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
}

// The fragment never reaches the server, so this reads it in the browser only (LAND-03, LAND-04).
export function AreaFragment() {
    const hash = useSyncExternalStore(
        subscribe,
        () => window.location.hash,
        () => "",
    );
    const fragment = readFragment(hash);
    if (fragment.kind === "sample") return <p className="font-medium">Sample data</p>;
    if (fragment.kind === "postcode") {
        return (
            <p>
                <span className="font-medium">Postcode</span>{" "}
                <span className="[overflow-wrap:anywhere]">{fragment.value}</span>
            </p>
        );
    }
    return null;
}
