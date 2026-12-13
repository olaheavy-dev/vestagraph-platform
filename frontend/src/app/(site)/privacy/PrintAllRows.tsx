"use client";

import { useEffect } from "react";

// Printing or saving the Privacy notice as a PDF gives the whole notice, as it did before the layered design (#605 review, P1-1).
// privacy.css shows every closed row's body in print through `::details-content`; browsers without that pseudo-element print a
// closed <details> closed, so this also opens every closed row just before printing and closes the same rows again afterwards.
// It renders nothing and changes nothing on screen.
export function PrintAllRows() {
    useEffect(() => {
        let opened: HTMLDetailsElement[] = [];
        const before = () => {
            opened = Array.from(
                document.querySelectorAll<HTMLDetailsElement>("details.priv-details:not([open])"),
            );
            for (const details of opened) details.open = true;
        };
        const after = () => {
            for (const details of opened) details.open = false;
            opened = [];
        };
        window.addEventListener("beforeprint", before);
        window.addEventListener("afterprint", after);
        return () => {
            window.removeEventListener("beforeprint", before);
            window.removeEventListener("afterprint", after);
        };
    }, []);
    return null;
}
