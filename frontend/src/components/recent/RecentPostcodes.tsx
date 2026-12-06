"use client";

import { useEffect, useRef } from "react";
import type { RecentPostcodesApi } from "./useRecentPostcodes";

// The Recent postcodes panel (RecentPostcodes board; LAND-22 to LAND-24, RECENT-02 to RECENT-10). Until the page is mounted `state`
// is null and nothing is drawn, so the server render and the first browser render match and the panel never jumps from "off" to
// a list. The wording below RECENT-02's consent text is proposed, for the end-of-batch copy review.
// Each action (Turn on, Clear, Turn off) removes the button that was pressed, so focus moves to the panel's heading (WCAG 2.4.3), and the
// heading is described by the state lines, so a screen reader reads the new state as focus lands (the area page keeps one live region
// only, and its tests pin that, so this panel adds none).
const CONSENT =
    "This keeps a short list of the postcodes you check, so you can open them again. It is a short browsing history. It stays in this browser and is never sent to us. Anyone using this device can see it. It is kept until you clear it, at most 12 months. Turning this off clears it.";

const ACTION = "btn-quiet";
const RESERVED = "min-h-[11.9375rem] md:min-h-[9.1875rem]";
const LINE = "m-0 text-sm text-(--color-text-secondary)";

export function RecentPostcodes({ recent }: { recent: RecentPostcodesApi }) {
    const { state, cleared } = recent;
    const headingRef = useRef<HTMLHeadingElement>(null);
    const moveFocus = useRef(false);

    // After an action's new state is drawn, focus goes to the heading (not on first load or a change from another tab).
    useEffect(() => {
        if (!moveFocus.current) return;
        moveFocus.current = false;
        headingRef.current?.focus();
    }, [state, cleared]);

    // Before the browser has read its storage nothing is drawn, but the off state's space is kept (it is what most visitors will see), so
    // the content below does not jump when the panel appears. A visitor who turned it on still sees a smaller shift: the list's height
    // is not known on the server. The height is checked against the real off-state panel in e2e/parity/hero.spec.ts.
    if (state === null) {
        return <div aria-hidden="true" data-recent-space="" className={RESERVED} />;
    }
    const act = (action: () => void) => () => {
        moveFocus.current = true;
        action();
    };
    const on = state.kind === "on";
    // The board's shape (RecentPostcodes): a divider above, the heading and the state line on the left, the one Turn on control on the
    // right while it is off; once on, an "On" badge by the heading, the list as rows, and Clear and Turn off below. The row wraps
    // the control under the text when the line is too narrow (larger text, 320 px).
    const stateLines = (
        <div id="recent-postcodes-state" className="flex flex-col gap-0.5">
            {state.kind === "off" && <p className={LINE}>Nothing is kept while this is off.</p>}
            {state.kind === "unavailable" && (
                <>
                    <p className={LINE}>
                        This can’t be turned on here: your browser isn’t allowing Vestagraph to keep
                        anything on this device.
                    </p>
                    <p className={LINE}>You can still check postcodes.</p>
                </>
            )}
            {on && cleared && (
                <>
                    <p className={LINE}>
                        Cleared. The list of postcodes is deleted from this device.
                    </p>
                    <p className={LINE}>Still on, with nothing kept.</p>
                </>
            )}
            {on && !cleared && (
                <>
                    <p className={LINE}>
                        On. Postcodes are kept until you clear them, at most 12 months, and only on
                        this device.
                    </p>
                    {state.entries.length === 0 && (
                        <p className={LINE}>
                            Nothing is kept yet. Postcodes you check from now on are listed here.
                        </p>
                    )}
                </>
            )}
        </div>
    );
    const heading = (
        <div className="flex items-center gap-2">
            <h2
                id="recent-postcodes-title"
                ref={headingRef}
                tabIndex={-1}
                aria-describedby="recent-postcodes-state"
                className="m-0 text-base font-medium"
            >
                Remember postcodes on this device
            </h2>
            {on && (
                <span
                    aria-hidden="true"
                    className="inline-block rounded-full bg-(--color-bg-tint-sage) px-2 py-0.5 text-xs font-medium text-(--color-accent-primary)"
                >
                    On
                </span>
            )}
        </div>
    );
    return (
        <div
            role="region"
            aria-labelledby="recent-postcodes-title"
            className="flex max-w-[540px] flex-col gap-2 border-t border-(--color-divider) pt-3"
        >
            {state.kind === "off" ? (
                <>
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                        <div className="flex min-w-0 flex-[1_1_14rem] flex-col gap-0.5">
                            {heading}
                            {stateLines}
                        </div>
                        <button type="button" className={ACTION} onClick={act(recent.turnOn)}>
                            Turn on
                        </button>
                    </div>
                    <p className={LINE}>{CONSENT}</p>
                </>
            ) : (
                <>
                    {heading}
                    {stateLines}
                </>
            )}
            {on && (
                <>
                    {state.entries.length > 0 && (
                        <ul role="list" className="m-0 list-none p-0">
                            {state.entries.map((entry) => (
                                <li
                                    key={entry.postcode}
                                    className="border-t border-(--color-divider)"
                                >
                                    <a
                                        className="text-link flex min-h-11 items-center justify-between px-1 text-base font-medium after:text-(--color-text-tertiary) after:content-['›']"
                                        href={`/area#postcode=${encodeURIComponent(entry.postcode)}`}
                                        aria-label={`Open the result for ${entry.postcode}`}
                                    >
                                        {entry.postcode}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    )}
                    <div className="flex flex-wrap gap-2">
                        {state.entries.length > 0 && (
                            <button type="button" className={ACTION} onClick={act(recent.clear)}>
                                Clear
                            </button>
                        )}
                        <button type="button" className={ACTION} onClick={act(recent.turnOff)}>
                            Turn off
                        </button>
                    </div>
                </>
            )}
        </div>
    );
}
