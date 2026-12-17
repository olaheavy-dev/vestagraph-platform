"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/art/Icon";
import type { SourceStamp } from "@/lib/area/sources";
import { StampList } from "./SourceStampLink";

/**
 * A "Show sources" fold on the found result (FE-122; founder, 14 Dec 2026: "Fold the long lists", nothing removed; the words "'Show
 * sources' (Recommended)"). It is a native <details>: closed at first, opened and closed by mouse, Enter or Space, and the browser says
 * whether it is open. The folded content stays in the page while closed: it is in the document and it prints. atlas.css shows every
 * closed fold's content in print through `::details-content`, and for browsers without that pseudo-element this opens a closed fold
 * just before printing and closes it again afterwards (the Privacy notice does the same, PrintAllRows). In current browsers the
 * browser's Find also opens a fold that holds a match; older browsers may not search a closed fold (MDN, the details element:
 * https://developer.mozilla.org/en-US/docs/Web/HTML/Element/details#browser_compatibility). The visible words are "Show sources" and,
 * once open, "Hide sources"; `subject` follows them in the accessible name ("Show sources for Schools"), so no two folds share a name.
 */
export function ShowSources({
    subject,
    children,
    className,
}: {
    /** What the sources belong to, read after "Show sources" (for example "for Schools"). */
    subject: string;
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
    const words = open ? "Hide sources" : "Show sources";
    return (
        <details
            ref={details}
            data-sources-fold=""
            className={className === undefined ? "area-fold" : `area-fold ${className}`}
            onToggle={(event) => setOpen(event.currentTarget.open)}
        >
            <summary
                aria-controls={contentId}
                // The visible words begin the name (WCAG 2.5.3), and what the sources belong to follows, so no two folds share a name.
                aria-label={`${words} ${subject}`}
                className="text-link inline-flex min-h-11 min-w-11 cursor-pointer list-none items-center gap-1 text-sm font-medium [&::-webkit-details-marker]:hidden"
            >
                <span>{words}</span>
                <span aria-hidden="true" className="area-fold-chevron inline-flex">
                    <Icon name="chevron" size={14} />
                </span>
            </summary>
            <div id={contentId}>{children}</div>
        </details>
    );
}

/**
 * A group of source stamps under the fold rule (FE-122; founder, 14 Dec 2026: "Only rows with 2+ stamps (Recommended)" and "All
 * stamps"): two or more stamps fold behind "Show sources", and a single stamp stays in view, because folding one saves no space. Since
 * FE-127 (16 Dec 2026) only the topic details panel uses it: a topic row's stamps sit on its level line with no fold (LevelLine), and How
 * we got this keeps its own fold.
 */
export function StampGroup({ stamps, subject }: { stamps: SourceStamp[]; subject: string }) {
    if (stamps.length === 0) return null;
    if (stamps.length === 1) return <StampList stamps={stamps} />;
    return (
        <ShowSources subject={subject}>
            <StampList stamps={stamps} />
        </ShowSources>
    );
}
