import Link from "next/link";
import { useState } from "react";
import { plainName } from "@/lib/area/format";
import type { Found } from "@/lib/area/types";
import type { GlanceView } from "@/lib/area/view";
import { ShareButton } from "./ShareButton";

const NATION_NAMES: { [nation in Found["nation"]]: string } = { england: "England" };

// "<town>, England" for a sample (its made-up town without the raw "(synthetic)" tag, which the "Sample data" pill already says; v3 review,
// P2 "Middots and raw (synthetic) developer wording"), and "<council>, England" for a real postcode (AREA-58).
function placeLine(placeName: string | null, nationName: string, sample: boolean): string {
    if (placeName === null) return nationName;
    return `${sample ? plainName(placeName) : placeName}, ${nationName}`;
}

/**
 * The coverage bar of the plaque: one segment per counted topic the answer reports, mint for each found and amber for each not known,
 * both counts quoted from the answer (`glance.coverageFound` and `glance.notKnown`; nothing is worked out). It is a picture of those two
 * counts, never a score or a verdict, and the words beside it carry the same counts, so it is hidden from screen readers.
 */
function CoverageBar({ found, notKnown }: { found: number; notKnown: number }) {
    const segments = [
        ...Array.from({ length: found }, () => "found" as const),
        ...Array.from({ length: notKnown }, () => "not-known" as const),
    ];
    return (
        <div aria-hidden="true" data-coverage-bar="" className="flex gap-1">
            {segments.map((kind, index) => (
                <span
                    key={index}
                    data-segment={kind}
                    className={`h-1.5 min-w-1 flex-1 rounded-full ${kind === "found" ? "bg-(--atlas-mint)" : "bg-(--atlas-amber)"}`}
                />
            ))}
        </div>
    );
}

/**
 * The Forest Atlas header of a found result (v3 review, P1 fix): one navigation row ("← Check another postcode" and "Back to Vestagraph"),
 * the postcode as the page's one h1 with the clay-hearth underline, the place line and, for a sample, the "Sample data: a made-up town" pill
 * (LAND-04, FE-46, FE-105). On the right, the coverage plaque: "<found> of <total> topics returned facts" quoted from the answer, its
 * segmented bar, the "<n> nearby places held" count from the answer where the place data answered (DA-48), and Share (SHARE-01). The
 * postcode keeps to one line and takes focus when the result appears. There is no map and no Compare, Set priorities, Ask about this
 * area or Print this batch (FE-105).
 */
export function ResultHeader({
    postcode,
    nation,
    placeName,
    sample,
    glance,
    placesHeld = null,
}: {
    postcode: string;
    nation: Found["nation"];
    placeName: string | null;
    sample: boolean;
    glance: Pick<GlanceView, "coverageFound" | "coverageTotal" | "notKnown">;
    /** The answer's "nearby places held" count (DA-48), or null to hide it (the place data is missing or failed; never shown as 0). */
    placesHeld?: number | null;
}) {
    const nationName = NATION_NAMES[nation];
    // Where a refused copy is drawn: under the place line, full width.
    const [failureSlot, setFailureSlot] = useState<HTMLElement | null>(null);
    return (
        <header className="atlas-rail grid gap-5 pt-4 pb-6 md:pt-6 md:pb-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:items-center lg:gap-10">
            <div className="flex min-w-0 flex-col gap-2">
                <p className="m-0 flex flex-wrap items-center gap-x-5">
                    <a
                        href="/area"
                        className="text-link inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4 md:text-base"
                    >
                        ← Check another postcode
                    </a>
                    <Link
                        href="/"
                        className="text-link inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4 md:text-base"
                    >
                        Back to Vestagraph
                    </Link>
                </p>
                <h1
                    tabIndex={-1}
                    data-state-heading=""
                    className="type-page-title self-start whitespace-nowrap outline-none"
                >
                    <span data-hearth="" className="atlas-hearth">
                        {postcode}
                    </span>
                </h1>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <p className="m-0 text-base text-(--atlas-on-forest-muted) md:text-[1.0625rem]">
                        {placeLine(placeName, nationName, sample)}
                    </p>
                    {sample ? (
                        <p className="m-0">
                            <span className="inline-block rounded-full border border-(--atlas-plaque-edge) px-3 py-1 text-sm font-medium">
                                Sample data: a made-up town
                            </span>
                        </p>
                    ) : null}
                </div>
                <div ref={setFailureSlot} role="status" className="text-ink empty:hidden" />
            </div>
            <div data-coverage-plaque="" className="atlas-plaque flex flex-col gap-3 p-4 md:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <p className="m-0 flex flex-col">
                        <span className="font-display text-xl leading-tight font-semibold tabular-nums md:text-2xl">
                            {glance.coverageFound} of {glance.coverageTotal} topics
                        </span>
                        <span className="text-sm text-(--atlas-on-forest-muted)">
                            returned facts
                        </span>
                    </p>
                    <ShareButton postcode={postcode} failureSlot={failureSlot} tone="forest" />
                </div>
                <CoverageBar found={glance.coverageFound} notKnown={glance.notKnown} />
                <p className="m-0 flex flex-wrap gap-x-4 gap-y-1 text-sm text-(--atlas-on-forest-muted)">
                    <span className="inline-flex items-center gap-1.5">
                        <span
                            aria-hidden="true"
                            className="size-2.5 rounded-full bg-(--atlas-mint)"
                        />
                        Found
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span
                            aria-hidden="true"
                            className="size-2.5 rounded-full bg-(--atlas-amber)"
                        />
                        Not known
                    </span>
                    {placesHeld === null ? null : (
                        // The answer's count, quoted (DA-48). Hidden when the place data is missing or failed; a real 0 shows.
                        <span data-places-held="" className="tabular-nums sm:ml-auto">
                            {placesHeld === 1
                                ? "1 nearby place held"
                                : `${placesHeld} nearby places held`}
                        </span>
                    )}
                </p>
            </div>
        </header>
    );
}
