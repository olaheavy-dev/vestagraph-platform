import type { ReactNode, Ref } from "react";
import { Icon } from "@/components/art/Icon";
import { TOPIC_ICONS } from "@/lib/area/topic-icons";
import type { FactContext, FactView, TopicDetailView } from "@/lib/area/topic-detail";
import { OutboundLink } from "./OutboundLink";
import { SourceStampLink } from "./SourceStampLink";
import { StampGroup } from "./ShowSources";

/** Draws what goes inside one fact or gap: its context and its heading (a fact drawn under another, such as a school's inspection, has the parent's name and its own first line), for its accessible name. */
export type FactActionRenderer = (fact: FactContext, factTitle: string) => ReactNode;

/**
 * One topic's detail, the same inside the phone sheet and the desktop panel (TopicSheets and TopicPanel boards). Order (B29, without the
 * map): the title and headline, the facts with the area each covers, the gaps, What to do next, Explain this. Each fact and gap carries its own source stamp after the Report a problem slot (REPORT-01); a topic with neither lists its stamps at the end. It draws
 * a `TopicDetailView`; every word that is a figure was quoted by tested code. `renderFactAction` is C2's hook (Report a problem): it is
 * called once for each fact and each gap and draws what it returns inside that fact's card, after its content. The title is the one
 * thing focus can be sent to.
 */
export function TopicDetail({
    detail,
    onClose,
    renderFactAction,
    headingRef,
}: {
    detail: TopicDetailView;
    onClose: () => void;
    renderFactAction?: FactActionRenderer;
    headingRef?: Ref<HTMLHeadingElement>;
}) {
    const action = (context: FactContext, factTitle: string): ReactNode =>
        renderFactAction ? (
            <div data-fact-action="" className="flex flex-col">
                {renderFactAction(context, factTitle)}
            </div>
        ) : null;
    const top = detail.facts.filter((fact) => fact.parentId === null);
    const childrenOf = (fact: FactView) =>
        detail.facts.filter((entry) => entry.parentId === fact.context.recordId);
    const checks = detail.whatToDoNext.checks;
    const asks = detail.whatToDoNext.asks;
    return (
        <div data-topic-detail={detail.key} className="flex min-h-0 flex-1 flex-col">
            <div className="flex flex-none items-start justify-between gap-2 border-b border-(--color-divider) px-4 pt-2 pb-3">
                <div className="flex min-w-0 gap-2.5">
                    <span
                        aria-hidden="true"
                        className="flex size-9 flex-none items-center justify-center rounded-(--border-radius-md) bg-(--color-bg-tertiary) text-(--color-accent-primary)"
                    >
                        <Icon name={TOPIC_ICONS[detail.key] ?? "document"} size={18} />
                    </span>
                    <div className="flex min-w-0 flex-col gap-0.5">
                        <h2
                            ref={headingRef}
                            tabIndex={-1}
                            className="m-0 text-lg font-semibold outline-none"
                        >
                            {detail.name}
                        </h2>
                        {detail.headline.map((line) => (
                            <p key={line} className="text-secondary m-0 text-sm">
                                {line}
                            </p>
                        ))}
                    </div>
                </div>
                <button
                    type="button"
                    aria-label="Close"
                    onClick={onClose}
                    className="btn-quiet size-11 flex-none rounded-full p-0"
                >
                    <Icon name="close" size={18} />
                </button>
            </div>
            {/* A region a keyboard can focus, so a sheet with no links in it can still be scrolled (axe: scrollable-region-focusable). */}
            <div
                data-topic-scroll=""
                tabIndex={0}
                role="region"
                aria-label={detail.name}
                className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pt-3 pb-4"
            >
                {detail.leadLinks === null ? null : (
                    <section className="flex flex-col gap-1">
                        <h3 className="m-0 text-xs font-semibold tracking-[0.04em] uppercase">
                            {detail.leadLinks.heading}
                        </h3>
                        <ul role="list" className="m-0 flex list-none flex-col p-0">
                            {detail.leadLinks.links.map((link) => (
                                <li key={link.url}>
                                    <OutboundLink href={link.url}>{link.text}</OutboundLink>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
                {top.map((fact) => (
                    <FactCard
                        key={fact.context.recordId + (fact.title ?? "")}
                        fact={fact}
                        action={action}
                        topicName={detail.name}
                    >
                        {childrenOf(fact).map((child) => (
                            <FactCard
                                key={child.context.recordId}
                                fact={child}
                                action={action}
                                topicName={fact.title ?? detail.name}
                                nested
                            />
                        ))}
                    </FactCard>
                ))}
                {detail.gaps.map((gap) => (
                    <section
                        key={gap.recordId}
                        data-gap=""
                        aria-label={gap.heading}
                        className="flex flex-col gap-1 rounded-(--border-radius-md) bg-(--color-bg-tertiary) p-3"
                    >
                        <h3 className="m-0 text-xs font-semibold tracking-[0.04em] uppercase">
                            {gap.heading}
                        </h3>
                        <p className="m-0 text-sm font-medium">{gap.label}</p>
                        {gap.reassurance === null ? null : (
                            <p className="text-secondary m-0 text-sm">{gap.reassurance}</p>
                        )}
                        {action(gap.context, gap.label)}
                        <SourceStampLink stamp={gap.context.source} />
                    </section>
                ))}
                {detail.notes.map((note) => (
                    <p key={note} className="text-secondary m-0 text-sm">
                        {note}
                    </p>
                ))}
                {detail.links.length === 0 ? null : (
                    <ul role="list" className="m-0 flex list-none flex-col p-0">
                        {detail.links.map((link) => (
                            <li key={link.url}>
                                <OutboundLink href={link.url}>{link.text}</OutboundLink>
                            </li>
                        ))}
                    </ul>
                )}
                <section className="flex flex-col gap-1">
                    <h3 className="m-0 text-xs font-semibold tracking-[0.04em] uppercase">
                        What to do next
                    </h3>
                    <ul role="list" className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
                        {asks.map((ask) => (
                            <li key={ask}>Ask: “{ask}”</li>
                        ))}
                        {checks.map((check) => (
                            <li key={check}>Check in person: {check}</li>
                        ))}
                    </ul>
                </section>
                <section className="flex flex-col gap-1">
                    <h3 className="m-0 text-xs font-semibold tracking-[0.04em] uppercase">
                        Explain this
                    </h3>
                    <p className="m-0 text-sm">
                        {detail.explainThis ?? "Explanation not yet available"}
                    </p>
                </section>
                {detail.facts.length === 0 && detail.gaps.length === 0 ? (
                    // Two or more stamps fold behind "Show sources"; one stays in view (FE-122).
                    <StampGroup stamps={detail.stamps} subject={`for ${detail.name}`} />
                ) : null}
            </div>
        </div>
    );
}

function FactCard({
    fact,
    action,
    topicName,
    nested = false,
    children,
}: {
    fact: FactView;
    action: (context: FactContext, factTitle: string) => ReactNode;
    topicName: string;
    nested?: boolean;
    children?: ReactNode;
}) {
    return (
        <section
            data-fact=""
            data-record={fact.context.recordId}
            aria-label={fact.title ?? undefined}
            className={
                nested
                    ? "flex flex-col gap-1 rounded-(--border-radius-md) bg-(--color-bg-tertiary) px-3 py-2"
                    : "flex flex-col gap-1.5 border-t border-(--color-divider) pt-3 first:border-t-0 first:pt-0"
            }
        >
            {fact.title === null ? null : (
                <h3 className="m-0 text-base font-medium">{fact.title}</h3>
            )}
            {fact.lines.map((line) => (
                <p key={line} className="m-0 text-sm">
                    {line}
                </p>
            ))}
            {fact.rows.length === 0 ? null : (
                <dl className="m-0 flex flex-col">
                    {fact.rows.map((row, index) => (
                        <div
                            key={`${row.label}-${row.hint ?? ""}-${index}`}
                            className="flex justify-between gap-3 py-0.5 text-sm"
                        >
                            <dt className="flex flex-col text-(--color-text-secondary)">
                                <span>{row.label}</span>
                                {row.hint === undefined ? null : (
                                    <span className="text-xs">{row.hint}</span>
                                )}
                            </dt>
                            <dd className="m-0 text-right font-medium tabular-nums">{row.value}</dd>
                        </div>
                    ))}
                </dl>
            )}
            {fact.level === null ? null : (
                <p className="text-secondary m-0 text-xs">{fact.level}</p>
            )}
            {fact.limit === null ? null : (
                <p className="text-secondary m-0 text-xs">{fact.limit}</p>
            )}
            {children}
            {action(
                fact.context,
                fact.title ?? [topicName, fact.lines[0]].filter(Boolean).join(", "),
            )}
            <SourceStampLink stamp={fact.stamp} />
        </section>
    );
}
