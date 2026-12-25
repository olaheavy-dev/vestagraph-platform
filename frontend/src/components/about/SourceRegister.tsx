"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/art/Icon";
import { ArrowLink } from "@/components/layout/ArrowLink";
import { formatDataFrom, type Recorded, type SourceFacts, type TopicRow } from "@/lib/about-data";
import { CHAPTERS, chapterOf, iconOf } from "./chapters";

// The filterable Source register (approved Option 1 design, issue #590; docs/reviews/2026-12-12-about-the-data-review.md). Chapter filter
// tabs (the WAI-ARIA tabs pattern: arrow keys, Home and End move between them), a two-column grid of topic cards from `md` (one column on
// a phone), and an opened card that spans the grid with Sources, Coverage and Method beside an amber "What it can’t tell you" panel. Every
// label, date, sentence and method is the record's own, passed in by the page from `about-data.ts`; only the chapter names, tag text and
// icons here are presentation. The tab counts are list lengths, never typed (rule 2). Still motion only: a 180 ms chevron turn.

const NOT_RECORDED = {
    link: "Link not recorded yet",
    licence: "Licence not recorded yet",
    attribution: "Attribution not recorded yet",
} as const;

/** A recorded value (shown with its field name), or the plain "not recorded yet" line. A recorded link is shown as text: this page only ever shows a link a record carries. */
function Fact({
    field,
    fact,
    notRecorded,
}: {
    field: string;
    fact: Recorded<string>;
    notRecorded: string;
}) {
    return fact.kind === "recorded" ? (
        <li>
            {field}: {fact.value}
        </li>
    ) : (
        <li>{notRecorded}</li>
    );
}

function Source({ source }: { source: SourceFacts }) {
    return (
        <li className="flex flex-col gap-1">
            <span className="text-sm font-semibold text-(--color-text-primary)">
                {source.label}
            </span>
            <ul
                role="list"
                className="m-0 flex list-none flex-col gap-0.5 p-0 text-xs text-(--color-text-secondary)"
            >
                <Fact field="Link" fact={source.link} notRecorded={NOT_RECORDED.link} />
                <Fact field="Licence" fact={source.licence} notRecorded={NOT_RECORDED.licence} />
                <Fact
                    field="Attribution"
                    fact={source.attribution}
                    notRecorded={NOT_RECORDED.attribution}
                />
            </ul>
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
        <div className="flex flex-col gap-1.5">
            <h4 className="text-sm font-semibold text-(--color-text-primary)">{title}</h4>
            {items.map((item) => (
                <p
                    key={item}
                    data-never-statement={denies ? "" : undefined}
                    className="m-0 text-sm leading-relaxed text-(--color-text-secondary)"
                >
                    {display(item)}
                </p>
            ))}
        </div>
    );
}

function Topic({ row }: { row: TopicRow }) {
    return (
        <details
            data-chapter={chapterOf(row.key)}
            className="about-topic group rounded-2xl open:md:col-span-2"
        >
            <summary className="flex min-h-14 cursor-pointer list-none items-start justify-between gap-3 rounded-2xl p-4 focus-visible:-outline-offset-2 [&::-webkit-details-marker]:hidden">
                <div className="flex min-w-0 flex-wrap items-start gap-3">
                    <span
                        aria-hidden="true"
                        className="inline-flex size-9 flex-none items-center justify-center rounded-[10px] bg-(--color-bg-tint-sage) text-(--color-accent-primary)"
                    >
                        <Icon name={iconOf(row.key)} size={18} />
                    </span>
                    <div className="flex min-w-0 flex-1 basis-32 flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <h3 className="text-base font-semibold text-(--color-text-primary)">
                                {row.name}
                            </h3>
                            <span className="rounded-md bg-(--color-bg-tertiary) px-2 py-0.5 text-xs text-(--color-text-secondary)">
                                {chapterOf(row.key)}
                            </span>
                        </div>
                        <span className="text-xs text-(--color-text-secondary)">
                            Data from {formatDataFrom(row.dates)}
                        </span>
                        {row.sources.map((source) => (
                            <span
                                key={source.label}
                                className="text-xs text-(--color-text-secondary)"
                            >
                                {source.label}
                            </span>
                        ))}
                    </div>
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
                    className="about-chevron mt-2 flex-none text-(--color-text-link) group-open:rotate-180"
                >
                    <path d="M6 9l6 6 6-6" />
                </svg>
            </summary>
            <div className="grid items-start gap-5 px-[min(1rem,8%)] pt-1 pb-5 md:grid-cols-2">
                <div className="flex flex-col gap-5">
                    <div className="about-sources-well flex flex-col gap-2 rounded-xl p-4">
                        <h4 className="text-sm font-semibold text-(--color-text-primary)">
                            {row.sources.length === 1 ? "Source" : "Sources"}
                        </h4>
                        <ul role="list" className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2">
                            {row.sources.map((source) => (
                                <Source key={source.label} source={source} />
                            ))}
                        </ul>
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2">
                        <Quoted title="Coverage" items={row.coverage} />
                        <Quoted title="Method" items={row.methods} display={capitalise} />
                    </div>
                    {row.links.map((link) => (
                        <ArrowLink key={`${link.url} ${link.text}`} href={link.url} external>
                            {link.text}
                        </ArrowLink>
                    ))}
                </div>
                <div data-caveat-panel="" className="about-caveat rounded-xl p-4 px-[min(1rem,8%)]">
                    <Quoted title="What it can’t tell you" items={row.doesNotEstablish} denies />
                </div>
            </div>
        </details>
    );
}

export function SourceRegister({
    rows,
    headingId,
}: {
    rows: readonly TopicRow[];
    /** The id of the "Source register" heading, so the page's section can name itself by it. */
    headingId?: string;
}) {
    const id = useId();
    const [chapter, setChapter] = useState<"All" | (typeof CHAPTERS)[number]>("All");
    const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const tabs = [
        { name: "All" as const, count: rows.length },
        ...CHAPTERS.map((name) => ({
            name,
            count: rows.filter((row) => chapterOf(row.key) === name).length,
        })),
    ];
    const shown = chapter === "All" ? rows : rows.filter((row) => chapterOf(row.key) === chapter);

    function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
        const last = tabs.length - 1;
        const target =
            event.key === "ArrowRight"
                ? index === last
                    ? 0
                    : index + 1
                : event.key === "ArrowLeft"
                  ? index === 0
                      ? last
                      : index - 1
                  : event.key === "Home"
                    ? 0
                    : event.key === "End"
                      ? last
                      : undefined;
        if (target === undefined) return;
        event.preventDefault();
        setChapter(tabs[target]!.name);
        tabRefs.current[target]?.focus();
    }

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <h2 className="type-section" id={headingId}>
                    Source register
                </h2>
                <div
                    role="tablist"
                    aria-label="Filter topics by chapter"
                    className="flex flex-wrap gap-2"
                >
                    {tabs.map((tab, index) => {
                        const on = tab.name === chapter;
                        return (
                            <button
                                key={tab.name}
                                ref={(el) => {
                                    tabRefs.current[index] = el;
                                }}
                                type="button"
                                role="tab"
                                id={`${id}-tab-${index}`}
                                aria-selected={on}
                                aria-controls={`${id}-panel`}
                                tabIndex={on ? 0 : -1}
                                onClick={() => setChapter(tab.name)}
                                onKeyDown={(event) => onKeyDown(event, index)}
                                className="about-tab inline-flex min-h-11 min-w-11 items-center gap-2 rounded-xl px-4 text-sm font-medium"
                            >
                                <span>{tab.name}</span>{" "}
                                <span className="about-tab-count">{tab.count}</span>{" "}
                                <span className="sr-only">topics</span>
                            </button>
                        );
                    })}
                </div>
            </div>
            <div
                role="tabpanel"
                id={`${id}-panel`}
                aria-labelledby={`${id}-tab-${tabs.findIndex((tab) => tab.name === chapter)}`}
                className="grid grid-cols-1 gap-4 md:grid-cols-2"
            >
                {shown.map((row) => (
                    <Topic key={row.key} row={row} />
                ))}
            </div>
        </div>
    );
}
