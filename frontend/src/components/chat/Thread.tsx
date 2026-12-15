import { useId } from "react";
import { Icon } from "@/components/art/Icon";
import { VestagraphLoader } from "@/components/VestagraphLoader";
import { COPY } from "@/lib/chat/copy";
import {
    isNearby,
    type NearbyWidget as NearbyData,
    type StepState,
    type Widget,
} from "@/lib/chat/service";
import { NOT_KNOWN } from "@/lib/area/format";

export type UserTurn = { id: number; role: "user"; text: string };
export type AssistantTurn = {
    id: number;
    role: "assistant";
    sentences: string[];
    widgets: Widget[];
    loadingWidget: string | null;
    steps: { label: string; state: StepState }[];
    guardStopped: boolean;
    dropped: boolean;
    streaming: boolean;
};
export type Turn = UserTurn | AssistantTurn;

export type WidgetActions = {
    onOpenFullResult: (button: HTMLButtonElement) => void;
    onCompare: (postcode: string) => void;
    onPrint: (turnId: number) => void;
    /** Asks the dropped answer's own question again; offered only on the last answer. */
    onRetry: (answerId: number) => void;
};

const STEP_MARK: { [state in StepState]: string } = { done: "✓", now: "●", waiting: "○" };

/**
 * The conversation: the visitor's messages and the answers. An answer's sentences arrive one at a time, each already passed by the
 * output guard (WCHAT-09); a stopped sentence is never shown and the answer ends with the notice (WCHAT-10). The thread itself is not
 * a live region: the composer's polite region announces "Writing…" once and the whole answer once (WCHAT-62).
 */
export function Thread({
    turns,
    printing,
    actions,
}: {
    turns: Turn[];
    printing: number | null;
    actions: WidgetActions;
}) {
    return (
        <ol role="list" className="m-0 flex list-none flex-col gap-6 p-0">
            {turns.map((turn, index) =>
                turn.role === "user" ? (
                    <li key={turn.id} className="chat-user" data-chat-turn="user">
                        <p className="m-0">{turn.text}</p>
                    </li>
                ) : (
                    <li
                        key={turn.id}
                        className="flex flex-col gap-3"
                        data-chat-turn="assistant"
                        aria-busy={turn.streaming}
                        data-printing={printing === turn.id ? "" : undefined}
                    >
                        <p className="m-0 flex items-center gap-2 text-sm font-medium">
                            <span className="chat-ai-badge">AI</span>
                            <span className="text-secondary">{COPY.assistant}</span>
                        </p>
                        {turn.steps.length > 0 ? (
                            <ol role="list" className="chat-steps m-0 list-none p-0">
                                {turn.steps.map((step) => (
                                    <li key={step.label} data-step={step.state}>
                                        <span aria-hidden="true">{STEP_MARK[step.state]}</span>{" "}
                                        {step.label}
                                    </li>
                                ))}
                            </ol>
                        ) : null}
                        {turn.sentences.length > 0 ? (
                            <p className="chat-answer m-0">{turn.sentences.join(" ")}</p>
                        ) : turn.streaming ? (
                            // Silent: the composer's polite region announces "Writing…" once (WCHAT-62).
                            <VestagraphLoader size="xs" label={COPY.writing} announce={false} />
                        ) : null}
                        {turn.widgets.map((widget, place) =>
                            isNearby(widget) ? (
                                <NearbyWidget
                                    key={place}
                                    widget={widget}
                                    onOpenFullResult={actions.onOpenFullResult}
                                    onCompare={actions.onCompare}
                                    onPrint={() => actions.onPrint(turn.id)}
                                />
                            ) : null,
                        )}
                        {turn.loadingWidget === null ? null : <WidgetSkeleton />}
                        {turn.guardStopped ? (
                            <p className="chat-notice m-0" role="status">
                                {COPY.guardStopped}
                            </p>
                        ) : null}
                        {turn.dropped && index === turns.length - 1 ? (
                            <div
                                className="chat-notice flex flex-wrap items-center gap-3"
                                role="alert"
                            >
                                <p className="m-0">{COPY.dropped}</p>
                                <button
                                    type="button"
                                    className="btn-quiet"
                                    onClick={() => actions.onRetry(turn.id)}
                                >
                                    {COPY.retry}
                                </button>
                            </div>
                        ) : null}
                    </li>
                ),
            )}
        </ol>
    );
}

/** A still placeholder shaped like the widget that will arrive; no spinner (WCHAT-90). It shimmers only without reduced motion. */
function WidgetSkeleton() {
    return (
        <div className="chat-widget chat-skeleton" aria-hidden="true" data-chat-skeleton>
            <span />
            <span />
            <span />
        </div>
    );
}

/** A place's distance bar: the server's percent as a fill width. Hidden from screen readers; the distance says it in words. */
function DistanceBar({ percent }: { percent: number }) {
    return (
        <span
            aria-hidden="true"
            data-distance-bar={percent}
            className="block h-1 w-full basis-full overflow-hidden rounded-full bg-(--atlas-linen-edge) [print-color-adjust:exact]"
        >
            <span
                data-bar-fill=""
                data-minimum-mark={percent === 0 ? "" : undefined}
                className="block h-full min-w-1 rounded-full bg-(--color-accent-primary) [print-color-adjust:exact]"
                style={{ width: `${percent}%` }}
            />
        </span>
    );
}

/**
 * The Nearby widget, drawn from the tool result only (WCHAT-12, WCHAT-13): each place's name, its distance and walking time as the
 * server wrote them, "Not known" where one is missing (rule 7). The proportional bar is the server's percent for the place (DA-48,
 * #638): drawn as sent, none where the server sends none, and a real 0% keeps a minimum mark. The page calculates nothing (rule 2).
 */
function NearbyWidget({
    widget,
    onOpenFullResult,
    onCompare,
    onPrint,
}: {
    widget: NearbyData;
    onOpenFullResult: (button: HTMLButtonElement) => void;
    onCompare: (postcode: string) => void;
    onPrint: () => void;
}) {
    // useId: two widgets for the same postcode must not share an id (axe duplicate-id-aria).
    const headingId = useId();
    return (
        <section className="chat-widget" aria-labelledby={headingId} data-chat-widget="nearby">
            <div className="chat-widget-head">
                <h3 id={headingId} className="m-0 text-base font-semibold">
                    Nearby places, {widget.postcode}
                </h3>
                {widget.sample ? (
                    <span className="chat-badge-sample">{COPY.sampleData}</span>
                ) : null}
            </div>
            <ul role="list" className="m-0 list-none p-0">
                {widget.places.map((place) => (
                    <li key={place.name} className="chat-widget-row">
                        <span className="font-medium">{place.name}</span>
                        <span className="text-right">
                            <span className="font-mono tabular-nums">
                                {place.display ?? NOT_KNOWN}
                            </span>{" "}
                            {place.walking === null ? null : (
                                <span className="text-secondary text-sm">({place.walking})</span>
                            )}
                        </span>
                        {place.bar === null || place.bar === undefined ? null : (
                            <DistanceBar percent={place.bar} />
                        )}
                    </li>
                ))}
            </ul>
            <div className="chat-widget-foot">
                <div className="flex flex-wrap gap-2" data-print-hide>
                    <button
                        type="button"
                        className="btn-quiet"
                        onClick={() => onCompare(widget.postcode)}
                    >
                        <Icon name="chevron-right" size={16} />
                        {COPY.compareWith}
                    </button>
                    <button
                        type="button"
                        className="btn-quiet"
                        onClick={(event) => onOpenFullResult(event.currentTarget)}
                    >
                        <Icon name="document" size={16} />
                        {COPY.openFullResult}
                    </button>
                    <button type="button" className="btn-quiet" onClick={onPrint}>
                        <Icon name="document" size={16} />
                        {COPY.print}
                    </button>
                </div>
                {widget.sources.length > 0 ? (
                    <p className="text-secondary m-0 text-sm">
                        {COPY.sources} {widget.sources.join(", ")}
                    </p>
                ) : null}
            </div>
        </section>
    );
}
