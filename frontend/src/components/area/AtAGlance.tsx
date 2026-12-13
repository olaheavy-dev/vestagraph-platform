"use client";

import type { IconName } from "@/components/art/Icon";
import { useIsPhone } from "@/components/shell/useIsPhone";
import type { ResultView } from "@/lib/area/view";
import { NOT_KNOWN } from "@/lib/area/format";
import type { GlanceListKind } from "./GlanceList";
import { PinBadge } from "./PinBadge";
import { SourceStampLink } from "./SourceStampLink";

const SLOTS = {
    "bus-stop": { label: "Nearest bus stop", icon: "bus" },
    "rail-station": { label: "Railway station", icon: "rail" },
    "gp-surgery": { label: "Nearest GP surgery", icon: "health" },
    "primary-school": { label: "Primary school", icon: "school" },
} as const satisfies { [slot: string]: { label: string; icon: IconName } };

// A slot with no record: why it shows no figure (v3 review, P2 "Missing data lacks visual distinction"). The answer holds no record of
// that kind, so the words say only that; they never claim there is none nearby (rule 7).
const NO_RECORD_REASON =
    "No record of one in this answer, so no distance is shown. Not the same as none nearby.";

const topicsWord = (count: number): string => (count === 1 ? "topic" : "topics");

type Props = {
    view: ResultView;
    open: GlanceListKind | null;
    onOpen: (kind: GlanceListKind) => void;
};

/** A phone tile's count that opens its list, or says "None to list" with no link (GLANCE-10, AREA-40). */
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
    const amber = kind === "not-known" && count > 0;
    return (
        <div
            className={`flex flex-col gap-0.5 border-(--color-divider) bg-(--atlas-paper) p-3 ${amber ? "border-l-2 border-l-(--atlas-amber)" : ""}`}
        >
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
 * At a glance (v3). Its heading and the counts sit in a strip along the bottom of the Forest Atlas header: on desktop the counts line
 * (AREA-40); on a phone the four tiles follow on the paper (Found, Not known, Questions to ask, Things to check in person). Then a
 * 4-column hairline ledger of four facts, each with its category pin, the engine's distance and walking time (where the answer holds
 * one), the place's name, its level and its source stamp (AREA-39). Every number is quoted from the answer; a slot with no record is a
 * dashed gap card that says "Not known" and why, never a zero or a blank (rule 7).
 */
export function AtAGlance({ view, open, onOpen }: Props) {
    const phone = useIsPhone();
    const { glance } = view;
    const coverage = (
        <p className="m-0 text-sm">
            <span className="tabular-nums">{glance.coverageFound}</span> of{" "}
            <span className="tabular-nums">{glance.coverageTotal}</span> topics returned facts.
            Topics we don&apos;t cover yet are listed at the end, with official links.
        </p>
    );
    return (
        <section id="at-a-glance" aria-labelledby="glance-heading" className="flex flex-col">
            <div className="atlas-forest atlas-strip">
                <div className="atlas-rail flex flex-col gap-1 py-2 md:flex-row md:flex-wrap md:items-center md:gap-x-6">
                    <h2
                        id="glance-heading"
                        tabIndex={-1}
                        className="m-0 text-base font-semibold outline-none"
                    >
                        At a glance
                    </h2>
                    {phone ? null : (
                        <p className="m-0 flex flex-wrap items-center gap-x-6 gap-y-0 text-sm">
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
                    )}
                    <div className="text-(--atlas-on-forest-muted) md:ml-auto md:max-w-[34rem]">
                        {coverage}
                    </div>
                </div>
            </div>
            <div className="atlas-rail flex flex-col">
                {phone ? (
                    <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(8.75rem,1fr))] gap-px overflow-hidden rounded-(--border-radius-md) border border-(--color-divider) bg-(--color-divider)">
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
                        <div className="flex flex-col justify-center gap-0.5 bg-(--atlas-paper) p-3">
                            <span className="text-secondary text-sm">
                                Data can&apos;t show everything
                            </span>
                            <CheckInPerson open={open} onOpen={onOpen} />
                        </div>
                    </div>
                ) : null}
                <ul
                    role="list"
                    className="m-0 grid list-none grid-cols-1 p-0 md:grid-cols-2 lg:grid-cols-4"
                >
                    {glance.figures.map((figure, index) => {
                        const slot = SLOTS[figure.slot];
                        return (
                            <li
                                key={figure.slot}
                                data-glance-slot={figure.slot}
                                className={`flex min-w-0 flex-col gap-1 border-(--color-divider) py-4 md:px-5 md:py-5 max-md:[&:not(:first-child)]:border-t lg:[&:not(:first-child)]:border-l md:[&:nth-child(even)]:border-l md:[&:nth-child(n+3)]:border-t lg:[&:nth-child(n+3)]:border-t-0 ${index === 0 ? "md:pl-0" : ""} lg:first:pl-0 lg:last:pr-0`}
                            >
                                <span className="text-secondary flex items-center gap-2 text-sm">
                                    <PinBadge icon={slot.icon} />
                                    {slot.label}
                                </span>
                                {figure.display === null ? (
                                    <div
                                        data-gap-slot=""
                                        className="atlas-gap flex flex-col gap-1 p-3"
                                    >
                                        <span className="font-display text-xl font-semibold text-(--atlas-gap-ink)">
                                            {NOT_KNOWN}
                                        </span>
                                        <span className="text-secondary text-sm">
                                            {NO_RECORD_REASON}
                                        </span>
                                    </div>
                                ) : (
                                    <>
                                        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                                            <BigFigure display={figure.display} />
                                            {figure.walking === null ? null : (
                                                <span className="text-secondary text-sm tabular-nums">
                                                    {figure.walking}
                                                </span>
                                            )}
                                        </span>
                                        {figure.name === null ? null : (
                                            <span className="text-sm font-medium">
                                                {figure.name}
                                            </span>
                                        )}
                                        {figure.name === null ? null : (
                                            <span className="text-secondary text-xs">
                                                From the postcode centre
                                            </span>
                                        )}
                                        {figure.stamp === null ? null : (
                                            <SourceStampLink stamp={figure.stamp} />
                                        )}
                                    </>
                                )}
                            </li>
                        );
                    })}
                </ul>
            </div>
        </section>
    );
}

/** The engine's display distance as the board draws it: the number large and its unit ("m", "miles") small. Text only, nothing made. */
function BigFigure({ display }: { display: string }) {
    const parts = /^(.+) (m|miles)$/.exec(display);
    return (
        <span className="font-display text-[2.5rem] leading-[1.1] font-semibold tabular-nums">
            {parts ? (
                <>
                    {parts[1]}{" "}
                    <span className="text-secondary text-lg font-medium">{parts[2]}</span>
                </>
            ) : (
                display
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
                {text}. <span className="text-(--atlas-on-forest-muted)">None to list</span>
            </span>
        );
    }
    // A not-known count above zero carries the amber gap cue (v3 review: "an amber highlight on Not known: 3 topics →").
    return (
        <button
            type="button"
            aria-expanded={open === kind}
            aria-controls="glance-list"
            className={`text-link min-h-11 text-left font-medium ${kind === "not-known" ? "text-(--atlas-amber)! decoration-(--atlas-amber)" : ""}`}
            onClick={() => onOpen(kind)}
        >
            {text}
            <span aria-hidden="true"> →</span>
        </button>
    );
}
