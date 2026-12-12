"use client";

import { useEffect, useRef } from "react";
import type { Fragment } from "@/lib/area/fragment";

export type OpenTopic = {
    openTopic: string | null;
    /** Opens a topic; `opener` is the control that was pressed, so focus can return to it when the topic closes. */
    open: (key: string, opener?: HTMLElement | null) => void;
    close: () => void;
};

/** The current address with its topic part replaced. The part before `&topic=` (the postcode) is never rewritten. */
function hashWith(topic: string | null): string {
    const hash = window.location.hash;
    const at = hash.indexOf("&topic=");
    const head = at === -1 ? hash : hash.slice(0, at);
    return topic === null ? head : `${head}&topic=${encodeURIComponent(topic)}`;
}

/** The mark this page puts on a history entry it added for a topic; it survives a reload and Forward, which a ref does not. */
const OWNED = "vgTopic";
const owned = (): boolean =>
    typeof window.history.state === "object" &&
    window.history.state !== null &&
    (window.history.state as { [key: string]: unknown })[OWNED] === true;
function markOwned() {
    const state = typeof window.history.state === "object" ? window.history.state : null;
    window.history.replaceState({ ...state, [OWNED]: true }, "");
}

/**
 * The open topic of a result (TOPIC-02, TOPIC-15, TOPIC-16), kept in the address fragment so the topic has its own link. Opening a
 * topic adds a history entry, so the phone's Back closes it; opening another while one is open replaces that entry, so one Back
 * still closes it. Closing goes back when this page added the entry (marked in the entry's own state, so it still holds after a reload or Forward) and otherwise replaces the address (a link that opened with the
 * topic already in it). A key that is not a shown topic opens nothing. When the topic closes, focus returns to the control that opened
 * it, or to its row's button when it was opened from a link.
 */
export function useOpenTopic(fragment: Fragment, validKeys: readonly string[]): OpenTopic {
    const named = fragment.kind === "none" ? null : fragment.topic;
    const openTopic = named !== null && validKeys.includes(named) ? named : null;

    const pushed = useRef(false);
    const closing = useRef(false);
    const opener = useRef<HTMLElement | null>(null);
    const previous = useRef<string | null>(null);

    useEffect(() => {
        if (openTopic === null && previous.current !== null) {
            pushed.current = false;
            closing.current = false;
            const row = document.querySelector<HTMLElement>(
                `#topic-${CSS.escape(previous.current)} [data-topic-open]`,
            );
            const target = opener.current?.isConnected ? opener.current : row;
            target?.focus();
            opener.current = null;
        }
        previous.current = openTopic;
    }, [openTopic]);

    function open(key: string, from?: HTMLElement | null) {
        if (!validKeys.includes(key) || key === openTopic) return;
        // Keep the control that first opened a topic: focus goes back to it, not to the link the next topic came from.
        if (openTopic === null) opener.current = from ?? null;
        if (openTopic === null) {
            pushed.current = true;
            window.location.hash = hashWith(key);
            markOwned();
        } else {
            const ours = owned();
            window.location.replace(hashWith(key));
            if (ours) markOwned();
        }
    }

    function close() {
        if (openTopic === null || closing.current) return;
        closing.current = true;
        if (pushed.current || owned()) {
            pushed.current = false;
            window.history.back();
        } else {
            window.location.replace(hashWith(null));
        }
    }

    return { openTopic, open, close };
}
