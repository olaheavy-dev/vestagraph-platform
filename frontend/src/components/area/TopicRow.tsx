import { Icon } from "@/components/art/Icon";
import type { Chapter } from "@/lib/area/chapters";
import type { Headline } from "@/lib/area/headline";
import { TOPIC_ICONS } from "@/lib/area/topic-icons";
import type { TopicRowView } from "@/lib/area/view";
import { CheckThisRow } from "./CheckThisRow";
import { OutboundLink } from "./OutboundLink";
import { StampList } from "./SourceStampLink";

/**
 * The right-aligned headline figure (v3 review, "Factual Right-Aligned Metrics"): one figure the row's summary already quotes, with its
 * short caption, a 10-segment ruler only for a published decile and a bar only for a published percentage. Both the ruler and the bar are
 * drawn from the record's own number (headline.ts), never worked out, and never animate. The row's own lines say the same figure in
 * words, so this block is hidden from screen readers rather than read twice.
 */
function Metric({ headline }: { headline: Headline }) {
    return (
        <div
            aria-hidden="true"
            data-headline=""
            className="ml-auto flex w-24 flex-none flex-col items-end gap-1 pt-2.5 text-right sm:w-32"
        >
            <span className="font-display text-lg leading-tight font-semibold tabular-nums">
                {headline.value}
            </span>
            {headline.decile === null ? null : (
                <span data-decile-ruler="" className="flex gap-0.5">
                    {Array.from({ length: 10 }, (_, index) => (
                        <span
                            key={index}
                            className={`h-1.5 w-1.5 rounded-[1px] ${index < (headline.decile ?? 0) ? "bg-(--color-accent-complement)" : "bg-(--color-divider)"}`}
                        />
                    ))}
                </span>
            )}
            {headline.percent === null ? null : (
                <span
                    data-coverage-line=""
                    className="block h-1 w-full overflow-hidden rounded-full bg-(--color-divider)"
                >
                    <span
                        className="block h-full rounded-full bg-(--color-accent-complement)"
                        style={{ width: `${headline.percent}%` }}
                    />
                </span>
            )}
            {headline.caption === null ? null : (
                <span className="text-secondary text-xs">{headline.caption}</span>
            )}
        </div>
    );
}

/**
 * One topic's summary row (v3 ledger): an icon tile, its name, the summary lines quoted from the records, the area each fact covers, any
 * gap under it (an amber cue), the sentence that says what the figure does not show, its links, the slate "Check this" rows and its source
 * stamps, with the headline figure on the right. The name is the row's heading. With `onOpen` (the topic details, B3) the name is a
 * button whose hit area covers the whole row, and the row draws its chevron; without it the row is not a button and draws none.
 */
export function TopicRow({
    row,
    onOpen,
}: {
    row: TopicRowView;
    onOpen?: (key: string, opener: HTMLElement) => void;
}) {
    return (
        <li
            id={`topic-${row.key}`}
            className="atlas-row relative flex flex-wrap items-start gap-3 border-t border-(--color-divider) px-2 py-4 sm:px-3"
        >
            <span
                data-tile=""
                aria-hidden="true"
                className="flex size-9 flex-none items-center justify-center rounded-(--border-radius-md) bg-(--color-bg-tertiary) text-(--color-accent-primary)"
            >
                <Icon name={TOPIC_ICONS[row.key] ?? "document"} size={18} />
            </span>
            <div className="flex min-w-[8rem] flex-1 flex-col gap-1">
                <h3 className="m-0 text-base font-medium">
                    <span tabIndex={-1} data-jump-heading="" className="outline-none">
                        {onOpen ? (
                            // The button's own box is the name, but its hit area covers the whole row; the links inside the row sit
                            // above it (`relative z-10`) so they stay separate controls.
                            <button
                                type="button"
                                data-topic-open=""
                                className="text-link inline-flex min-h-11 min-w-11 items-center text-left font-medium no-underline after:absolute after:inset-0 after:content-[''] hover:underline"
                                onClick={(event) => onOpen(row.key, event.currentTarget)}
                            >
                                {row.name}
                            </button>
                        ) : (
                            row.name
                        )}
                    </span>
                </h3>
                {row.lines.map((line) => (
                    <p key={line} className="m-0 text-sm leading-snug">
                        {line}
                    </p>
                ))}
                {row.level === null ? null : (
                    <p className="text-secondary m-0 text-xs">{row.level}</p>
                )}
                {row.gaps.map((gap) => (
                    <p key={gap.recordId} className="m-0">
                        <span
                            data-gap-pill=""
                            className="inline-block rounded-(--border-radius-sm) border border-(--color-status-warning) bg-(--color-status-warning-bg) px-2 py-0.5 text-xs font-medium text-(--color-status-warning)"
                        >
                            {gap.label}
                        </span>
                    </p>
                ))}
                {row.note === null ? null : (
                    <p className="text-secondary m-0 text-sm">{row.note}</p>
                )}
                {row.links.map((link) => (
                    <span key={link.url} className="relative z-10 self-start">
                        <OutboundLink href={link.url}>{link.text}</OutboundLink>
                    </span>
                ))}
                {row.checkThis.map((item) => (
                    <div key={item.id} className="relative z-10">
                        <CheckThisRow item={item} />
                    </div>
                ))}
                <div className="relative z-10 self-start">
                    <StampList stamps={row.stamps} />
                </div>
            </div>
            {row.headline === null ? null : <Metric headline={row.headline} />}
            {onOpen ? (
                <span aria-hidden="true" className="text-secondary mt-3 flex-none">
                    <Icon name="chevron-right" size={18} />
                </span>
            ) : null}
        </li>
    );
}

/**
 * The topics in the review's four chapters (chapters.ts). The region keeps its name "Topics"; each chapter is a section with its own
 * h2, which the Chapters bar moves focus to, and the topic names stay the rows' h3s.
 */
export function TopicList({
    chapters,
    onOpen,
    onJump,
}: {
    chapters: Chapter[];
    onOpen?: (key: string, opener: HTMLElement) => void;
    /** Moves to a part of the page and focuses its heading (AreaResult's jump). With it, each chapter lists links to its topics. */
    onJump?: (target: string) => void;
}) {
    return (
        <section id="topics" aria-label="Topics" className="flex flex-col gap-8">
            {chapters.map((chapter) => (
                <section
                    key={chapter.key}
                    id={`chapter-${chapter.key}`}
                    aria-labelledby={`chapter-${chapter.key}-heading`}
                    className="flex flex-col gap-3"
                >
                    <h2
                        id={`chapter-${chapter.key}-heading`}
                        tabIndex={-1}
                        data-jump-heading=""
                        className="type-section scroll-mt-4 outline-none"
                    >
                        {chapter.title}
                    </h2>
                    {onJump ? (
                        // The per-topic links of the old "Jump to" row (AREA-41), kept under their chapter (founder rule while away:
                        // what the review does not remove stays). Each moves to its topic row and focuses the row's name.
                        <ul
                            role="list"
                            data-topic-links=""
                            aria-label={`Topics in ${chapter.title}`}
                            className="m-0 flex list-none flex-wrap gap-x-4 p-0"
                        >
                            {chapter.rows.map((row) => (
                                <li key={row.key}>
                                    <a
                                        href={`#topic-${row.key}`}
                                        className="text-link inline-flex min-h-11 min-w-11 items-center text-sm font-medium"
                                        onClick={(event) => {
                                            event.preventDefault();
                                            onJump(`topic-${row.key}`);
                                        }}
                                    >
                                        {row.name}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                    <ul role="list" className="m-0 list-none border-b border-(--color-divider) p-0">
                        {chapter.rows.map((row) => (
                            <TopicRow key={row.key} row={row} onOpen={onOpen} />
                        ))}
                    </ul>
                </section>
            ))}
        </section>
    );
}
