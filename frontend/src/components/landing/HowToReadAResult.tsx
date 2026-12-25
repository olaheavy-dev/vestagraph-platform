import { Icon } from "@/components/art/Icon";
import { SchoolPinArt } from "@/components/art/SchoolPinArt";
import { IconTile } from "@/components/layout/IconTile";
import { Container } from "@/components/layout/Container";
import { SectionHeader } from "@/components/layout/SectionHeader";
import { stripSyntheticSuffix } from "@/lib/hero-places";
import { QUALITY_LABEL, sampleSchool } from "@/lib/sample-school";

// "How to read a result" (LAND-09, LAND-13, FE-36; board L-15 to L-17, LW-6 to LW-11; founder's answer W5-1, 30 Nov 2026): the
// Schools card from the sample data with four numbered callouts. Every figure and the school's quality judgement and source come
// from the generated files through sampleSchool (rule 2); a missing value reads "Not known", never blank or a favourable value
// (rule 7). The callouts' words are the board's, approved by the founder; they hold no figure. The card carries no "How we got
// this" row (LAND-13): callout 4 explains where that note is.
//
// Wide layout: the board's 1152 by 500 composition, with the leader lines drawn here, when the section is 72rem wide or more
// (a container query in rem, so the larger text sizes fall back to the stacked layout rather than crowd the callouts). Narrower:
// the card, then the callouts under it, with a numbered marker beside each value inside the card (board, phone). Every size in
// the composition is in rem, so it scales as one piece. Since FE-120 (14 Dec 2026) the landing's content is the 1200 px rail's
// 70rem, so from 80rem (1280 px, where it went wide before) the composition's box reaches 1rem past the rail on each side to
// keep its 72rem (x = 144 at 1440); below that it stacks, as before.
const NOT_KNOWN = "Not known";

const CALLOUTS: readonly { n: number; title: string; text: string; never?: string }[] = [
    {
        n: 1,
        title: "Straight-line distance",
        text: "From the postcode centre, not a walking route.",
    },
    {
        n: 2,
        title: "When it was inspected",
        text: "The date shows how old the judgement is.",
        never: "No made-up overall score.",
    },
    {
        n: 3,
        title: "Where it came from",
        text: "Every fact names its source, so you can check it yourself; dates are on About the data.",
    },
    {
        n: 4,
        title: "How we got this",
        text: "At the bottom of every result: a short note on how this search was worked out. The full method and what each source can’t tell you are on About the data.",
    },
];

// Where each callout sits in the wide layout (rem; the board's pixels over 16): the left column holds 2 and 3, the right 1 and 4.
const WIDE_POSITION: Record<number, string> = {
    1: "@min-[72rem]:absolute @min-[72rem]:top-[12.0625rem] @min-[72rem]:left-[55rem]",
    2: "@min-[72rem]:absolute @min-[72rem]:top-[12.8125rem] @min-[72rem]:left-0 @min-[72rem]:flex-row-reverse @min-[72rem]:text-right",
    3: "@min-[72rem]:absolute @min-[72rem]:top-[20.5rem] @min-[72rem]:left-0 @min-[72rem]:flex-row-reverse @min-[72rem]:text-right",
    4: "@min-[72rem]:absolute @min-[72rem]:top-[25rem] @min-[72rem]:left-[55rem]",
};

/** The numbered slate disc (board L-15): 22 px, the number in the page colour so it reads in both themes. */
function Marker({ n, inCard = false }: { n: number; inCard?: boolean }) {
    return (
        <span
            aria-hidden="true"
            {...(inCard ? { "data-marker": n } : {})}
            className={`inline-flex size-5.5 flex-none items-center justify-center rounded-full bg-(--color-accent-complement) text-xs font-medium text-(--color-bg-primary) ${inCard ? "@min-[72rem]:hidden" : ""}`}
        >
            {n}
        </span>
    );
}

export function HowToReadAResult() {
    const school = sampleSchool();
    return (
        <section aria-labelledby="how-to-read" className="py-6 md:py-16">
            <Container width="landing" className="flex flex-col gap-8 md:gap-10">
                <div className="rise">
                    <SectionHeader
                        id="how-to-read"
                        description="Every figure names the public record behind it, and a distance where it has one; dates are on About the data."
                        title="Every fact comes with its context"
                    />
                </div>
                <div className="rise rise-d2 @container min-[80rem]:-mx-4">
                    <div className="relative mt-12 flex flex-col gap-6 @min-[72rem]:mt-0 @min-[72rem]:block @min-[72rem]:h-[31.25rem] @min-[72rem]:w-[72rem]">
                        {/* Stacked, the pin sits against the card's own width (its top-right corner); wide, this wrapper drops out
                            (display: contents) and both are placed on the board's 72rem composition. */}
                        <div className="relative w-full max-w-[32.5rem] @min-[72rem]:contents">
                            <div
                                data-school-pin
                                className="absolute -top-21 right-2 z-0 w-35 @min-[72rem]:top-[0.25rem] @min-[72rem]:right-auto @min-[72rem]:left-[46.75rem]"
                            >
                                <SchoolPinArt />
                            </div>
                            <article
                                aria-labelledby="sample-schools"
                                className="surface-card relative z-1 w-full max-w-[32.5rem] overflow-hidden @min-[72rem]:absolute @min-[72rem]:top-[5.625rem] @min-[72rem]:left-[19.75rem]"
                            >
                                <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-3 md:px-6 @min-[72rem]:h-16 @min-[72rem]:py-0">
                                    <div className="flex items-center gap-2">
                                        <h3 id="sample-schools" className="text-lg font-medium">
                                            Schools
                                        </h3>
                                        <span className="rounded-md border border-(--color-border-complement) px-2 py-0.5 text-xs font-medium text-(--color-accent-complement)">
                                            Sample
                                        </span>
                                    </div>
                                    {school.postcode === undefined ? null : (
                                        <span className="text-xs text-(--color-text-tertiary)">
                                            Around {school.postcode} · sample
                                        </span>
                                    )}
                                </div>
                                <div className="flex flex-col gap-3 border-t border-(--color-divider) px-4 py-3 md:px-6 md:py-5">
                                    <div className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1">
                                        <IconTile
                                            icon="source-education"
                                            radius={12}
                                            iconSize={22}
                                        />
                                        <div className="flex min-w-[min(100%,9rem)] flex-1 basis-[9rem] flex-col gap-0.5">
                                            <span
                                                data-school-name
                                                className="text-base leading-[1.375rem] font-medium break-words"
                                            >
                                                {school.name === undefined
                                                    ? NOT_KNOWN
                                                    : stripSyntheticSuffix(school.name)}
                                            </span>
                                            <span className="flex items-center gap-2 text-xs leading-[1.0625rem] text-(--color-text-tertiary)">
                                                {school.inspected ?? NOT_KNOWN}
                                                <Marker n={2} inCard />
                                            </span>
                                        </div>
                                        <span className="flex flex-none items-center gap-2">
                                            <span className="text-base font-semibold [font-variant-numeric:tabular-nums]">
                                                {school.distance ?? NOT_KNOWN}
                                            </span>
                                            <Marker n={1} inCard />
                                        </span>
                                    </div>
                                    <div
                                        data-well
                                        className="flex min-h-[2.875rem] items-center justify-between gap-3 rounded-[10px] bg-(--color-bg-tertiary) px-3 text-sm md:px-4"
                                    >
                                        {school.quality === undefined ? (
                                            <>
                                                <span className="text-(--color-text-secondary)">
                                                    {QUALITY_LABEL}
                                                </span>
                                                <span className="font-medium wrap-break-word">
                                                    {NOT_KNOWN}
                                                </span>
                                            </>
                                        ) : (
                                            <>
                                                <span className="text-(--color-text-secondary)">
                                                    {school.quality.label}
                                                </span>
                                                {/* break-word, not the page's "anywhere" (globals.css, #682): the value keeps its
                                                    words whole and the label wraps first (review F3). */}
                                                <span className="font-medium wrap-break-word">
                                                    {school.quality.value}
                                                </span>
                                            </>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center justify-between gap-2 border-t border-(--color-divider) px-4 py-4 md:px-6">
                                    <span
                                        data-stamp
                                        className="inline-flex min-h-6 max-w-full min-w-0 items-center gap-1 text-xs leading-[1.4] font-medium text-(--color-text-tertiary)"
                                    >
                                        <Icon name="document" size={14} />
                                        <span className="[overflow-wrap:anywhere]">
                                            {school.inspectionSourceName ?? NOT_KNOWN}
                                        </span>
                                    </span>
                                    <Marker n={3} inCard />
                                </div>
                            </article>
                        </div>
                        <svg
                            data-leaders
                            aria-hidden="true"
                            viewBox="0 0 1152 500"
                            className="pointer-events-none absolute top-0 left-0 z-2 hidden h-[31.25rem] w-[72rem] @min-[72rem]:block"
                        >
                            <g
                                fill="none"
                                strokeWidth="1"
                                className="stroke-(--color-border-strong)"
                            >
                                <line x1="872" y1="204.5" x2="823.5" y2="204.5" />
                                <line x1="280" y1="216.5" x2="329.5" y2="216.5" />
                                <line x1="280" y1="339.5" x2="329.5" y2="339.5" />
                                <path d="M872 411.5H780V368.5" />
                            </g>
                            <g className="fill-(--color-accent-complement)">
                                <circle cx="823.5" cy="204.5" r="4" />
                                <circle cx="329.5" cy="216.5" r="4" />
                                <circle cx="329.5" cy="339.5" r="4" />
                                <circle cx="780" cy="368.5" r="4" />
                            </g>
                        </svg>
                        <ol
                            role="list"
                            aria-labelledby="how-to-read"
                            className="z-2 m-0 grid list-none grid-cols-1 gap-4 p-0 md:grid-cols-2 md:gap-x-8 @min-[72rem]:absolute @min-[72rem]:inset-0"
                        >
                            {CALLOUTS.map(({ n, title, text, never }) => (
                                <li
                                    key={n}
                                    data-callout={n}
                                    className={`flex items-start gap-3 @min-[72rem]:w-[17rem] ${WIDE_POSITION[n]}`}
                                >
                                    <Marker n={n} />
                                    <div className="flex min-w-0 flex-col gap-0.5">
                                        <span className="text-base font-medium">{title}</span>
                                        {/* Callout 2's second sentence says Vestagraph gives no overall score: a statement of what it
                                            never does, marked so the verdict-words check allows the word there (rule 4; HOW-05 has
                                            more on How it works). Only that sentence is marked. */}
                                        <span className="text-sm leading-normal text-(--color-text-secondary)">
                                            <span>{text}</span>
                                            {never === undefined ? null : (
                                                <>
                                                    {" "}
                                                    <span data-never-statement>{never}</span>
                                                </>
                                            )}
                                        </span>
                                    </div>
                                </li>
                            ))}
                        </ol>
                    </div>
                </div>
            </Container>
        </section>
    );
}
