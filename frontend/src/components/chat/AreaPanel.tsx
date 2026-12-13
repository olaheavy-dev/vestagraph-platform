import Link from "next/link";
import type { RefObject } from "react";
import { Icon } from "@/components/art/Icon";
import { COPY } from "@/lib/chat/copy";
import type { ResultView } from "@/lib/area/view";

/**
 * The area result beside the chat (WCHAT-01, WCHAT-02): the postcode with the clay-hearth underline, the place line, the sample
 * label, the coverage line and one card per topic, each quoting the result view's own lines (rule 2: nothing is calculated here; a
 * topic with no record says what the view says, never zero, rule 7). With no area it is the empty state saying what to ask
 * (WCHAT-154). The same content fills the side region on desktop and the modal sheet on a phone or tablet.
 */
export function AreaPanel({
    view,
    headingRef,
    headingId,
}: {
    view: ResultView | null;
    headingRef?: RefObject<HTMLHeadingElement | null>;
    headingId: string;
}) {
    if (view === null) {
        return (
            <div className="chat-panel-empty flex flex-col gap-2" data-chat-panel-empty>
                <h2
                    id={headingId}
                    ref={headingRef}
                    tabIndex={-1}
                    className="type-subsection outline-none"
                >
                    {COPY.emptyTitle}
                </h2>
                <p className="text-secondary m-0">{COPY.emptyText}</p>
            </div>
        );
    }
    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                    <h2
                        id={headingId}
                        ref={headingRef}
                        tabIndex={-1}
                        className="chat-postcode font-display outline-none"
                    >
                        {view.postcode}
                    </h2>
                    {view.placeName === null ? null : (
                        <p className="text-secondary m-0 text-sm">{view.placeName}</p>
                    )}
                </div>
                <p className="chat-plaque m-0">
                    {COPY.coverage(view.glance.coverageFound, view.glance.coverageTotal)}
                </p>
            </div>
            {view.sample ? (
                <p className="m-0">
                    <span className="chat-badge-sample">{COPY.sampleTown}</span>
                </p>
            ) : null}
            <ul role="list" className="m-0 flex list-none flex-col gap-3 p-0">
                {view.topics.map((topic) => (
                    <li key={topic.key} className="chat-topic-card">
                        <span className="text-secondary text-sm">{topic.name}</span>
                        {topic.lines.slice(0, 2).map((line, index) => (
                            <span
                                key={line}
                                className={index === 0 ? "font-semibold" : "text-secondary text-sm"}
                            >
                                {line}
                            </span>
                        ))}
                    </li>
                ))}
            </ul>
            <Link href="/area" className="chat-panel-link">
                {COPY.openFullAreaPage}
                <Icon name="chevron-right" size={16} />
            </Link>
        </div>
    );
}
