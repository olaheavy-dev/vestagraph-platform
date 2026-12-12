import type { Metadata } from "next";
import { ArrowLink } from "@/components/layout/ArrowLink";
import { InnerPage } from "@/components/layout/InnerPage";
import {
    aboutTheData,
    formatDataFrom,
    type Recorded,
    type SourceFacts,
    type TopicRow,
} from "@/lib/about-data";

export const metadata: Metadata = { title: "About the data" };

// About the data (ABOUT-01 to ABOUT-09, docs/specs/pilot/about-the-data.feature; register line FE-106). The rows are built from the sample data's
// own sources and dates by `about-data.ts`, so nothing here names a real dataset, link or licence (rule 1). Look follows the AboutData board's
// phone layout (a topic row with its "Data from" line, opening to its sources and limits), reused at desktop width inside the 720 px inner column
// until a desktop board exists (#352). Differences from the board, for the copy review: the sources show the fixtures' own labels ("Synthetic
// sample, shaped like …"), only topics with sample records have a row, and the topic icons wait for the area result's icon set.
// Proposed wording: the "Sample data" sentence and the three "… not recorded yet" lines.

const NOT_RECORDED = {
    link: "Link not recorded yet",
    licence: "Licence not recorded yet",
    attribution: "Attribution not recorded yet",
} as const;

/** A recorded value, or the plain "not recorded yet" line. A recorded link is shown as text here: this page only ever shows a link a record carries. */
function recordedOrNot(fact: Recorded<string>, notRecorded: string) {
    return fact.kind === "recorded" ? fact.value : notRecorded;
}

function Source({ source }: { source: SourceFacts }) {
    return (
        <li className="flex flex-col py-1">
            <span className="text-sm font-medium text-(--color-text-primary)">{source.label}</span>
            <span>{recordedOrNot(source.link, NOT_RECORDED.link)}</span>
            <span>{recordedOrNot(source.licence, NOT_RECORDED.licence)}</span>
            <span>{recordedOrNot(source.attribution, NOT_RECORDED.attribution)}</span>
        </li>
    );
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function Quoted({
    title,
    items,
    denies = false,
    display = (item) => item,
}: {
    title: string;
    items: readonly string[];
    /** A limit sentence may name a word to deny it ("not … safe"), so it is a never-statement (ABOUT-06). */
    denies?: boolean;
    /** Display only: the record's own words, never reworded. */
    display?: (item: string) => string;
}) {
    if (items.length === 0) return null;
    return (
        <div className="flex flex-col gap-1">
            <h3 className="text-base font-medium text-(--color-text-primary)">{title}</h3>
            {items.map((item) => (
                <p key={item} data-never-statement={denies ? "" : undefined}>
                    {display(item)}
                </p>
            ))}
        </div>
    );
}

function Topic({ row }: { row: TopicRow }) {
    return (
        <details className="group border-t border-(--color-divider)">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 focus-visible:-outline-offset-2 [&::-webkit-details-marker]:hidden">
                <div className="flex flex-col">
                    <h2 className="text-base font-medium text-(--color-text-primary)">
                        {row.name}
                    </h2>
                    <span className="text-xs text-(--color-text-secondary)">
                        Data from {formatDataFrom(row.dates)}
                    </span>
                    {row.sources.map((source) => (
                        <span key={source.label} className="text-xs text-(--color-text-secondary)">
                            {source.label}
                        </span>
                    ))}
                </div>
                <svg
                    aria-hidden="true"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="flex-none text-(--color-text-link) group-open:rotate-180"
                >
                    <path d="M6 9l6 6 6-6" />
                </svg>
            </summary>
            <div className="flex flex-col gap-4 px-3 pt-3 pb-5">
                <div className="flex flex-col gap-1">
                    <h3 className="text-base font-medium text-(--color-text-primary)">
                        {row.sources.length === 1 ? "Source" : "Sources"}
                    </h3>
                    <ul role="list" className="flex flex-col">
                        {row.sources.map((source) => (
                            <Source key={source.label} source={source} />
                        ))}
                    </ul>
                </div>
                <Quoted title="What it can’t tell you" items={row.doesNotEstablish} denies />
                <Quoted title="Coverage" items={row.coverage} />
                <Quoted title="Method" items={row.methods} display={capitalise} />
                {row.links.map((link) => (
                    <ArrowLink key={`${link.url} ${link.text}`} href={link.url} external>
                        {link.text}
                    </ArrowLink>
                ))}
            </div>
        </details>
    );
}

export default function AboutTheData() {
    const rows = aboutTheData();
    // The label only shows while every source is synthetic (FE-106); a real source would need its own wording.
    const allSample = rows.every((row) => row.sources.every((source) => source.sample));
    return (
        <InnerPage
            title="About the data"
            intro="Where each fact comes from, the date of the data we hold, how we use it and what it can’t tell you. The same for every postcode. Tap a topic to open it."
        >
            {allSample ? (
                <div className="flex flex-col gap-1 rounded-lg border border-(--color-border-secondary) bg-(--color-bg-secondary) px-4 py-3">
                    <p className="text-sm font-medium text-(--color-text-primary)">Sample data</p>
                    <p>
                        The sources and dates below are those of the sample data, a made-up town.
                        They are not a record of the real datasets.
                    </p>
                </div>
            ) : null}
            <div className="flex flex-col border-b border-(--color-divider)">
                {rows.map((row) => (
                    <Topic key={row.key} row={row} />
                ))}
            </div>
        </InnerPage>
    );
}
