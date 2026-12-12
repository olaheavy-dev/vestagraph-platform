import { Icon } from "@/components/art/Icon";
import { TOPIC_ICONS } from "@/lib/area/topic-icons";
import type { TopicRowView } from "@/lib/area/view";
import { CheckThisRow } from "./CheckThisRow";
import { OutboundLink } from "./OutboundLink";
import { StampList } from "./SourceStampLink";

/**
 * One topic's summary row (AreaResult board): an icon tile, its name, the summary lines quoted from the records, the area each fact
 * covers, any gap under it (a pill), the sentence that says what the figure does not show, its links, the "Check this" rows and its source
 * stamps. The name is the row's heading, so the jump row can move focus to it. With `onOpen` (the topic details, B3) the name is a button
 * whose hit area covers the whole row, and the row draws its chevron; without it the row is not a button and draws none (a chevron on
 * a row that does nothing would mislead).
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
            className="relative flex items-start gap-3 px-4 py-3 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-(--color-divider)"
        >
            <span
                data-tile=""
                aria-hidden="true"
                className="flex size-9 flex-none items-center justify-center rounded-(--border-radius-md) bg-(--color-bg-tertiary) text-(--color-accent-primary)"
            >
                <Icon name={TOPIC_ICONS[row.key] ?? "document"} size={18} />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
                <h3 className="m-0 text-base font-medium">
                    <span tabIndex={-1} data-jump-heading="" className="outline-none">
                        {onOpen ? (
                            // The button's own box is the name, but its hit area covers the whole row; the links inside the row sit
                            // above it (`relative z-10`) so they stay separate controls.
                            <button
                                type="button"
                                data-topic-open=""
                                className="text-link inline-flex min-h-11 min-w-11 items-center text-left font-medium after:absolute after:inset-0 after:content-['']"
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
                            className="inline-block rounded-full bg-(--color-bg-tertiary) px-2 py-0.5 text-xs font-medium"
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
            {onOpen ? (
                <span aria-hidden="true" className="text-secondary mt-2 flex-none">
                    <Icon name="chevron-right" size={18} />
                </span>
            ) : null}
        </li>
    );
}

export function TopicList({
    rows,
    onOpen,
}: {
    rows: TopicRowView[];
    onOpen?: (key: string, opener: HTMLElement) => void;
}) {
    return (
        <section id="topics" aria-labelledby="topics-heading" className="flex flex-col gap-2">
            <h2 id="topics-heading" tabIndex={-1} className="type-section outline-none">
                Topics
            </h2>
            <ul role="list" className="surface-card m-0 list-none overflow-hidden p-0">
                {rows.map((row) => (
                    <TopicRow key={row.key} row={row} onOpen={onOpen} />
                ))}
            </ul>
        </section>
    );
}
