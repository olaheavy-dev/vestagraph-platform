"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/art/Icon";

/**
 * A "Show more" fold for a long list on the found result (FE-122; founder, 14 Dec 2026: "Fold the long lists", nothing removed). It is a
 * native <details>: closed at first, opened and closed by mouse, Enter or Space, and the browser says whether it is open. The folded
 * content stays in the page while closed, so it is still in the document, found by the browser's Find (which opens it) and printed:
 * atlas.css shows every closed fold's content in print through `::details-content`, and for browsers without that pseudo-element this
 * opens a closed fold just before printing and closes it again afterwards (the Privacy notice does the same, PrintAllRows). The visible
 * words are "Show more" and, once open, "Show less"; `about` adds what the fold holds for screen readers, so two folds never share a name.
 */
export function ShowMore({
    about,
    children,
    className,
}: {
    /** What the fold holds, read after "Show more" (for example "sources for Schools"). */
    about: string;
    children: ReactNode;
    className?: string;
}) {
    const details = useRef<HTMLDetailsElement>(null);
    const [open, setOpen] = useState(false);
    const contentId = useId();
    useEffect(() => {
        let opened = false;
        const before = () => {
            const el = details.current;
            if (el && !el.open) {
                el.open = true;
                opened = true;
            }
        };
        const after = () => {
            if (opened && details.current) details.current.open = false;
            opened = false;
        };
        window.addEventListener("beforeprint", before);
        window.addEventListener("afterprint", after);
        return () => {
            window.removeEventListener("beforeprint", before);
            window.removeEventListener("afterprint", after);
        };
    }, []);
    return (
        <details
            ref={details}
            data-show-more=""
            className={className === undefined ? "area-more" : `area-more ${className}`}
            onToggle={(event) => setOpen(event.currentTarget.open)}
        >
            <summary
                aria-controls={contentId}
                // The visible words begin the name (WCAG 2.5.3), and what the fold holds follows, so no two folds share a name.
                aria-label={`${open ? "Show less" : "Show more"}: ${about}`}
                className="text-link inline-flex min-h-11 min-w-11 cursor-pointer list-none items-center gap-1 text-sm font-medium [&::-webkit-details-marker]:hidden"
            >
                <span>{open ? "Show less" : "Show more"}</span>
                <span aria-hidden="true" className="area-more-chevron inline-flex">
                    <Icon name="chevron" size={14} />
                </span>
            </summary>
            <div id={contentId}>{children}</div>
        </details>
    );
}
