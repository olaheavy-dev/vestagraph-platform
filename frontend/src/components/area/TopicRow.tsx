import type { TopicRowView } from "@/lib/area/view";
import { CheckThisRow } from "./CheckThisRow";
import { OutboundLink } from "./OutboundLink";
import { StampList } from "./SourceStampLink";

/**
 * One topic's summary row (AreaResult board): its name, the summary lines quoted from the records, the area each fact covers, any gap
 * under it, the sentence that says what the figure does not show, its links, the "Check this" rows and its source stamps. The name is
 * the row's heading, so the jump row can move focus to it. `onOpen` is for the topic details (B3); until then a row is not a button.
 */
export function TopicRow({ row, onOpen }: { row: TopicRowView; onOpen?: (key: string) => void }) {
    return (
        <li
            id={`topic-${row.key}`}
            className="flex flex-col gap-1 px-4 py-3 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-(--color-divider)"
        >
            <h3 className="m-0 text-base font-medium">
                <span tabIndex={-1} data-jump-heading="" className="outline-none">
                    {onOpen ? (
                        <button
                            type="button"
                            className="text-link font-medium"
                            onClick={() => onOpen(row.key)}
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
            {row.level === null ? null : <p className="text-secondary m-0 text-xs">{row.level}</p>}
            {row.gaps.map((gap) => (
                <p key={gap.recordId} className="m-0 text-sm font-medium">
                    {gap.label}
                </p>
            ))}
            {row.note === null ? null : <p className="text-secondary m-0 text-sm">{row.note}</p>}
            {row.links.map((link) => (
                <OutboundLink key={link.url} href={link.url}>
                    {link.text}
                </OutboundLink>
            ))}
            {row.checkThis.map((item) => (
                <CheckThisRow key={item.id} item={item} />
            ))}
            <StampList stamps={row.stamps} />
        </li>
    );
}

export function TopicList({
    rows,
    onOpen,
}: {
    rows: TopicRowView[];
    onOpen?: (key: string) => void;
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
