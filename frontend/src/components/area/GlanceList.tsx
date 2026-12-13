import { forwardRef } from "react";
import type { ResultView } from "@/lib/area/view";

export type GlanceListKind = "found" | "not-known" | "questions" | "check";

const TITLES: { [kind in GlanceListKind]: string } = {
    found: "Topics with facts",
    "not-known": "Topics not known",
    questions: "Questions to ask",
    check: "Things to check in person",
};

/**
 * The list a count, or "Things to check in person →", opens under At a glance (GLANCE-07, GLANCE-08). "Things to check in person" is the
 * reviewed list per counted topic from the registry, the same for every postcode and never written by AI; a count of zero is "None to
 * list". Focus moves to the heading when it opens.
 */
export const GlanceList = forwardRef<
    HTMLHeadingElement,
    {
        kind: GlanceListKind;
        view: ResultView;
        onClose: () => void;
        onJump: (target: string) => void;
        /** Opens a topic's detail (B3); each item of a count's list opens its topic (GLANCE-07). */
        onOpenTopic?: (key: string, opener: HTMLElement) => void;
    }
>(function GlanceList({ kind, view, onClose, onJump, onOpenTopic }, ref) {
    // An item opens its topic's detail; without a detail to open (a page that has none) it scrolls to the topic's row.
    const goTo = (key: string, opener: HTMLElement) =>
        onOpenTopic ? onOpenTopic(key, opener) : onJump(`topic-${key}`);
    // Only the topics the count counts (the engine counts "not-known" alone); a not-covered topic is still shown in its own row.
    const notKnown = view.topics.filter((row) => row.outcome === "not-known");
    const found = view.topics.filter((row) => row.outcome === "found");
    return (
        <section
            id="glance-list"
            aria-labelledby="glance-list-heading"
            className="surface-card atlas-enter-fast flex flex-col gap-2 p-4"
        >
            <h3
                id="glance-list-heading"
                ref={ref}
                tabIndex={-1}
                className="type-subsection outline-none"
            >
                {TITLES[kind]}
            </h3>
            {kind === "questions" ? (
                view.glance.questions.length === 0 ? (
                    <p className="m-0">None to list</p>
                ) : (
                    <ul role="list" className="m-0 flex list-none flex-col gap-2 p-0">
                        {view.glance.questions.map((question) => (
                            <li key={question.recordId} className="text-sm">
                                {question.topicKey === null ? (
                                    question.text
                                ) : (
                                    <a
                                        href={`#topic-${question.topicKey}`}
                                        className="text-link"
                                        onClick={(event) => {
                                            event.preventDefault();
                                            goTo(question.topicKey as string, event.currentTarget);
                                        }}
                                    >
                                        {question.text}
                                    </a>
                                )}
                            </li>
                        ))}
                    </ul>
                )
            ) : kind === "check" ? (
                <div className="flex flex-col gap-3">
                    {view.checkInPerson.map((entry) => (
                        <div key={entry.topicKey} className="flex flex-col gap-1">
                            <h4 className="m-0 text-sm font-semibold">{entry.topicName}</h4>
                            <ul
                                role="list"
                                className="m-0 flex list-disc flex-col gap-1 pl-5 text-sm"
                            >
                                {entry.items.map((item) => (
                                    <li key={item}>{item}</li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </div>
            ) : (kind === "found" ? found : notKnown).length === 0 ? (
                <p className="m-0">None to list</p>
            ) : (
                <ul role="list" className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
                    {(kind === "found" ? found : notKnown).map((row) => (
                        <li key={row.key}>
                            <a
                                href={`#topic-${row.key}`}
                                className="text-link"
                                onClick={(event) => {
                                    event.preventDefault();
                                    goTo(row.key, event.currentTarget);
                                }}
                            >
                                {row.name}
                            </a>
                        </li>
                    ))}
                </ul>
            )}
            <button type="button" className="btn-quiet self-start" onClick={onClose}>
                Close
            </button>
        </section>
    );
});
