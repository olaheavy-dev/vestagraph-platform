"use client";

import { useEffect, useRef } from "react";
import type { TopicDetailView } from "@/lib/area/topic-detail";
import { TopicDetail, type FactActionRenderer } from "./TopicDetail";

/**
 * A topic's detail as a desktop panel, drawn in place of the right column (TOPIC-03, TOPIC-15; TopicPanel boards). It is not modal: the
 * list beside it stays usable, and one topic is open at a time. Focus moves to its heading when it opens (and again when another topic
 * replaces it); Escape closes it from anywhere on the page, and focus returns to the row (see `useOpenTopic`).
 */
export function TopicPanel({
    detail,
    onClose,
    renderFactAction,
}: {
    detail: TopicDetailView;
    onClose: () => void;
    renderFactAction?: FactActionRenderer;
}) {
    const heading = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        heading.current?.focus();
        heading.current?.scrollIntoView?.({ block: "nearest" });
    }, [detail.key]);
    useEffect(() => {
        function onKeyDown(event: KeyboardEvent) {
            // Something else (the Display panel) may already have used this Escape.
            if (event.key === "Escape" && !event.defaultPrevented) onClose();
        }
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [onClose]);
    return (
        <aside
            aria-label={detail.name}
            className="surface-card atlas-enter flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden"
        >
            <TopicDetail
                detail={detail}
                onClose={onClose}
                headingRef={heading}
                {...(renderFactAction ? { renderFactAction } : {})}
            />
        </aside>
    );
}
