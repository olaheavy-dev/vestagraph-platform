"use client";

import { useState } from "react";
import { Icon, type IconName } from "@/components/art/Icon";

// "How a fact reaches your screen" (approved Option 1 design, issue #590; docs/reviews/2026-12-12-about-the-data-review.md). Three stages;
// choosing one highlights it (a 180 ms border and shadow change, off under prefers-reduced-motion; nothing loops). Each stage is a real
// button, so Tab, Enter and Space work, and `aria-pressed` tells a screen reader which one is chosen. ABOUT-06: the wording avoids the
// status and verdict words. Proposed wording, for the copy review: everything in STAGES (the review fixes only the stage names, "Checked,
// dated & tested" and "licence is checked before use"; the issue's note on #589 gives the second sentence of stage 2).

const STAGES: readonly {
    label: string;
    title: string;
    body: string;
    note: string;
    icon: IconName;
}[] = [
    {
        label: "1. Published records",
        title: "Named public sources",
        body: "Each fact starts as a record from a named public source. This page lists the source’s name, link, licence and attribution, or says that one is not recorded yet.",
        note: "Names only: no logos and no implied endorsement",
        icon: "archive",
    },
    {
        label: "2. Checked editions",
        title: "Checked, dated & tested",
        body: "Each source’s licence is checked before use and stamped with its publication date. Tested rules calculate every distance and count. AI never calculates a number.",
        note: "Every edition keeps its own date",
        icon: "shield-check",
    },
    {
        label: "3. Shown with limits",
        title: "Honest about gaps",
        body: "Every figure names its source, its date and what it can’t tell you. If a source has no record, or the lookup failed, we show Not known, never zero.",
        note: "No made-up scores, bands or verdicts",
        icon: "eye",
    },
];

export function ProvenanceStepper() {
    // The review draws stage 2 chosen on arrival.
    const [selected, setSelected] = useState(1);
    return (
        <ol
            role="list"
            className="about-stages m-0 grid list-none grid-cols-1 gap-8 p-0 md:grid-cols-3 md:gap-10"
        >
            {STAGES.map((stage, index) => {
                const on = index === selected;
                return (
                    <li key={stage.label} className="relative flex">
                        <button
                            type="button"
                            aria-pressed={on}
                            data-selected={on}
                            onClick={() => setSelected(index)}
                            className="about-stage flex min-h-11 w-full flex-col gap-3 rounded-2xl p-5 text-left"
                        >
                            <span className="flex items-center justify-between gap-3">
                                <span className="text-sm font-semibold text-(--color-text-primary)">
                                    {stage.label}
                                </span>
                                <span
                                    aria-hidden="true"
                                    className="about-stage-tile inline-flex size-9 flex-none items-center justify-center rounded-lg"
                                >
                                    <Icon name={stage.icon} size={18} />
                                </span>
                            </span>
                            <span className="font-display text-xl leading-snug font-bold text-(--color-text-primary)">
                                {stage.title}
                            </span>
                            <span className="text-sm leading-relaxed text-(--color-text-secondary)">
                                {stage.body}
                            </span>
                            <span className="mt-auto border-t border-(--color-land-sheet-divider) pt-3 text-xs text-(--color-text-secondary)">
                                {stage.note}
                            </span>
                        </button>
                        {index < STAGES.length - 1 ? (
                            <span
                                aria-hidden="true"
                                className="about-stage-arrow absolute -bottom-7 left-1/2 -translate-x-1/2 rotate-90 text-(--color-text-secondary) md:top-1/2 md:-right-8 md:bottom-auto md:left-auto md:translate-x-0 md:-translate-y-1/2 md:rotate-0"
                            >
                                →
                            </span>
                        ) : null}
                    </li>
                );
            })}
        </ol>
    );
}
