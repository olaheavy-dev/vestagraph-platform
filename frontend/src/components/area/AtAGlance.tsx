"use client";

import { useIsPhone } from "@/components/shell/useIsPhone";
import type { ResultView } from "@/lib/area/view";
import { NOT_KNOWN } from "@/lib/area/format";
import type { GlanceListKind } from "./GlanceList";
import { SourceStampLink } from "./SourceStampLink";

const SLOT_LABELS = {
    "bus-stop": "Nearest bus stop",
    "rail-station": "Railway station",
    "gp-surgery": "Nearest GP surgery",
    "primary-school": "Primary school",
} as const;

const topicsWord = (count: number): string => (count === 1 ? "topic" : "topics");

type Props = {
    view: ResultView;
    open: GlanceListKind | null;
    onOpen: (kind: GlanceListKind) => void;
};

/** A count that opens its list, or says "None to list" with no link (GLANCE-10, AREA-40). */
function Count({
    kind,
    label,
    count,
    open,
    onOpen,
    unit,
}: {
    kind: GlanceListKind;
    label: string;
    count: number;
    unit?: string;
} & Pick<Props, "open" | "onOpen">) {
    return (
        <div className="flex flex-col gap-0.5 rounded-(--border-radius-md) border border-(--color-divider) bg-(--color-bg-primary) p-3">
            <span className="text-secondary text-sm">{label}</span>
            <span className="flex items-baseline gap-1.5">
                <span className="font-display text-[1.75rem] font-semibold tabular-nums">
                    {count}
                </span>
                {unit ? <span className="text-secondary text-sm">{unit}</span> : null}
            </span>
            {count === 0 ? (
                <span className="text-secondary text-xs">None to list</span>
            ) : (
                <button
                    type="button"
                    aria-expanded={open === kind}
                    aria-controls="glance-list"
                    className="text-link min-h-11 self-start text-left text-sm font-medium"
                    onClick={() => onOpen(kind)}
                >
                    See them<span aria-hidden="true"> →</span>
                </button>
            )}
        </div>
    );
}

function CheckInPerson({
    open,
    onOpen,
    small = false,
}: Pick<Props, "open" | "onOpen"> & { small?: boolean }) {
    return (
        <button
            type="button"
            aria-expanded={open === "check"}
            aria-controls="glance-list"
            className={`text-link min-h-11 self-start text-left font-medium ${small ? "text-sm" : "text-base"}`}
            onClick={() => onOpen("check")}
        >
            Things to check in person<span aria-hidden="true"> →</span>
        </button>
    );
}

/**
 * At a glance. On a phone it is tiles (Found, Not known, Questions to ask, Things to check in person). On desktop it is a counts line
 * and a row of four facts, each a big figure with the place's name, its level and its source stamp (AREA-39, AREA-40). Every number
 * is quoted from the answer; a slot with no record says "Not known", never a zero (rule 7).
 */
export function AtAGlance({ view, open, onOpen }: Props) {
    const phone = useIsPhone();
    const { glance } = view;
    const coverage = (
        <p className="type-body m-0">
            <span className="tabular-nums">{glance.coverageFound}</span> of{" "}
            <span className="tabular-nums">{glance.coverageTotal}</span> topics returned facts.
            Topics we don&apos;t cover yet are listed at the end, with official links.
        </p>
    );
    return (
        <section
            id="at-a-glance"
            aria-labelledby="glance-heading"
            className={`surface-card flex flex-col gap-3 ${phone ? "p-4" : "px-6 pt-5 pb-4"}`}
        >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 id="glance-heading" tabIndex={-1} className="type-section outline-none">
                    At a glance
                </h2>
                {phone ? null : coverage}
            </div>
            {phone ? (
                <>
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(8.75rem,1fr))] gap-2">
                        <Count
                            kind="found"
                            label="Found"
                            count={glance.found}
                            unit={topicsWord(glance.found)}
                            open={open}
                            onOpen={onOpen}
                        />
                        <Count
                            kind="not-known"
                            label="Not known"
                            count={glance.notKnown}
                            unit={topicsWord(glance.notKnown)}
                            open={open}
                            onOpen={onOpen}
                        />
                        <Count
                            kind="questions"
                            label="Questions to ask"
                            count={glance.questions.length}
                            open={open}
                            onOpen={onOpen}
                        />
                        <div className="flex flex-col justify-center gap-0.5 rounded-(--border-radius-md) border border-(--color-divider) bg-(--color-bg-primary) p-3">
                            <span className="text-secondary text-sm">
                                Data can&apos;t show everything
                            </span>
                            <CheckInPerson open={open} onOpen={onOpen} />
                        </div>
                    </div>
                    {coverage}
                </>
            ) : (
                <>
                    <p className="text-secondary m-0 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
                        <CountLine
                            kind="found"
                            text={`${glance.found} found`}
                            count={glance.found}
                            open={open}
                            onOpen={onOpen}
                        />
                        <CountLine
                            kind="not-known"
                            text={`Not known: ${glance.notKnown} ${topicsWord(glance.notKnown)}`}
                            count={glance.notKnown}
                            open={open}
                            onOpen={onOpen}
                        />
                        <CountLine
                            kind="questions"
                            text={`Questions to ask: ${glance.questions.length}`}
                            count={glance.questions.length}
                            open={open}
                            onOpen={onOpen}
                        />
                        <CheckInPerson open={open} onOpen={onOpen} small />
                    </p>
                    <ul
                        role="list"
                        className="m-0 grid list-none grid-cols-2 gap-3 p-0 @[64rem]:grid-cols-4"
                    >
                        {glance.figures.map((figure) => (
                            <li
                                key={figure.slot}
                                className="flex flex-col gap-0.5 rounded-(--border-radius-md) border border-(--color-divider) bg-(--color-bg-primary) px-3.5 pt-3.5 pb-1"
                            >
                                <span className="text-secondary text-sm">
                                    {SLOT_LABELS[figure.slot]}
                                </span>
                                <BigFigure display={figure.display} />
                                {figure.name === null ? null : (
                                    <span className="text-sm font-medium">{figure.name}</span>
                                )}
                                {figure.name === null ? null : (
                                    <span className="text-secondary text-xs">
                                        From the postcode centre
                                    </span>
                                )}
                                {figure.stamp === null ? null : (
                                    <SourceStampLink stamp={figure.stamp} />
                                )}
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </section>
    );
}

/** The engine's display distance as the board draws it: the number large and its unit ("m", "miles") small. Text only, nothing made. */
function BigFigure({ display }: { display: string | null }) {
    const parts = /^(.+) (m|miles)$/.exec(display ?? "");
    return (
        <span className="font-display text-[2.5rem] leading-[1.1] font-semibold tabular-nums">
            {parts ? (
                <>
                    {parts[1]}{" "}
                    <span className="text-secondary text-lg font-medium">{parts[2]}</span>
                </>
            ) : (
                (display ?? NOT_KNOWN)
            )}
        </span>
    );
}

function CountLine({
    kind,
    text,
    count,
    open,
    onOpen,
}: {
    kind: GlanceListKind;
    text: string;
    count: number;
} & Pick<Props, "open" | "onOpen">) {
    if (count === 0) {
        return (
            <span>
                {text}. <span className="text-secondary">None to list</span>
            </span>
        );
    }
    return (
        <button
            type="button"
            aria-expanded={open === kind}
            aria-controls="glance-list"
            className="text-link min-h-11 text-left font-medium"
            onClick={() => onOpen(kind)}
        >
            {text}
            <span aria-hidden="true"> →</span>
        </button>
    );
}
