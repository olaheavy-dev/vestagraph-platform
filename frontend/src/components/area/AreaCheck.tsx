"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { fragmentFor, readFragment, type Fragment } from "@/lib/area/fragment";
import { topicDetail } from "@/lib/area/topic-detail";
import type { NotCovered, SampleSet, TopicRegistry } from "@/lib/area/types";
import { isCompletePostcode, normalisePostcode } from "@/lib/postcode";
import { resultView } from "@/lib/area/view";
import { AreaResult } from "./AreaResult";
import { PostcodeForm } from "./PostcodeForm";
import { StateNotice } from "./StateNotice";
import { ReportedFactsProvider } from "@/components/report/ReportedFacts";
import { ReportProblem } from "@/components/report/ReportProblem";
import { RecentPostcodes } from "@/components/recent/RecentPostcodes";
import { useRecentPostcodes } from "@/components/recent/useRecentPostcodes";
import type { FactActionRenderer } from "./TopicDetail";
import { TopicPanel } from "./TopicPanel";
import { TopicSheet } from "./TopicSheet";
import { TopicSkeletons } from "./TopicSkeletons";
import { useAreaCheck, type CheckState } from "./useAreaCheck";
import { useOnline } from "./useOnline";
import { useOpenTopic } from "./useOpenTopic";
import { usePanelLayout } from "./usePanelLayout";

const NATION_NAMES: { [nation in NotCovered["nation"]]: string } = {
    wales: "Wales",
    scotland: "Scotland",
    "northern-ireland": "Northern Ireland",
    // Placeholder until F1 draws the crown dependency card from its board (copy review).
    "crown-dependency": "the Channel Islands and the Isle of Man",
};

const CLOSED_LINE = "Checking a new postcode is not available yet.";

function subscribe(onChange: () => void) {
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
}

function subscribeNothing() {
    return () => {};
}

// A postcode keeps to one line (it would otherwise wrap as "NB2 / 2AA").
function Postcode({ children }: { children: string }) {
    return <span className="whitespace-nowrap">{children}</span>;
}

function TryAgain({ onClick }: { onClick: () => void }) {
    return (
        <button type="button" onClick={onClick} className="btn-quiet">
            Try again
        </button>
    );
}

// The one action of "not found" and "not yet covered": back to the postcode field.
function CheckAnother() {
    return (
        <button
            type="button"
            className="btn-quiet"
            onClick={() => document.getElementById("area-postcode")?.focus()}
        >
            Check another postcode
        </button>
    );
}

/** The one line the status region says for a state (AREA-06, AREA-19 and the others); the form's own message covers "invalid". */
function statusLine(state: CheckState, online: boolean): string {
    switch (state.kind) {
        case "idle":
        case "invalid":
            return "";
        case "loading":
            return `Checking ${state.postcode}…`;
        case "notFound":
            return "We couldn't find that postcode";
        case "notCovered":
            return "Not yet covered";
        case "closed":
            return CLOSED_LINE;
        case "couldNotLoad":
            return online ? "Couldn't load this" : "You're offline";
        case "found":
            return `Result for ${state.postcode}`;
    }
}

/**
 * Check an area (part of #153). The fragment is read in the browser only, so the postcode never reaches our server's page request
 * (decisions 0014 and 0046). A sample postcode is answered from the bundled copies with no request; any other postcode is checked
 * with the API. One state is shown at a time, and when the state changes focus moves to its heading (or the "Checking" line), so a
 * keyboard user is never left on a control that went away. The found result is the B2 layout (`AreaResult`).
 */
export function AreaCheck({
    registry,
    samples,
    onFound,
    renderFactAction,
}: {
    registry: TopicRegistry;
    samples: SampleSet;
    /** Called with the postcode for each found answer (Recent postcodes, ticket C1). */
    onFound?: (postcode: string) => void;
    /** Drawn inside each fact and gap of an open topic (Report a problem, ticket C2); it is given the fact's record, topic, source and council. */
    renderFactAction?: FactActionRenderer;
}) {
    const hash = useSyncExternalStore(
        subscribe,
        () => window.location.hash,
        () => "",
    );
    // False on the server and in the first client render: nothing is drawn until the fragment has been read, so the idle form
    // does not flash before a #sample result.
    const ready = useSyncExternalStore(
        subscribeNothing,
        () => true,
        () => false,
    );
    const fragment = readFragment(hash);
    const recent = useRecentPostcodes();
    const { state, retry } = useAreaCheck(fragment, samples, (postcode) => {
        recent.add(postcode);
        onFound?.(postcode);
    });
    const online = useOnline();
    // The message belongs to the fragment it was typed on: a new fragment clears it.
    const [typedInvalidAt, setTypedInvalidAt] = useState<string | null>(null);
    const typedInvalid = typedInvalidAt === hash;
    const body = useRef<HTMLDivElement>(null);

    // Focus follows the state: to the new state's heading (or the "Checking" line), never left on a control that went away. A
    // found result that only goes offline and online again keeps focus where it is.
    const signature = `${state.kind}:${"postcode" in state ? state.postcode : ""}`;
    useEffect(() => {
        if (!ready || state.kind === "idle" || state.kind === "invalid") return;
        // A link that names a topic opens its sheet or panel, which takes focus itself; this must not take it back (it runs after theirs).
        if (document.querySelector("[data-topic-detail]")) return;
        body.current?.querySelector<HTMLElement>("[data-state-heading]")?.focus();
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only a change of state or postcode moves focus
    }, [ready, signature]);

    function submit(text: string) {
        if (!isCompletePostcode(text)) {
            setTypedInvalidAt(hash);
            return;
        }
        setTypedInvalidAt(null);
        const postcode = normalisePostcode(text);
        const next = fragmentFor({ postcode });
        // The same postcode again changes nothing in the address, so no hashchange fires: check again.
        if ("postcode" in state && state.postcode === postcode) retry();
        if (next !== hash) window.location.hash = next;
    }

    const typed = fragment.kind === "postcode" ? fragment.value : "";
    // A new fragment starts the form afresh (its text and any typed message).
    const form = (
        <PostcodeForm
            key={hash}
            initial={typed}
            onSubmit={submit}
            invalid={typedInvalid || state.kind === "invalid"}
            example={samples.default}
        />
    );

    // Each fact and gap of an open topic gets "Report a problem" (REPORT-01) unless the caller draws its own.
    const factAction: FactActionRenderer =
        renderFactAction ??
        ((fact, factTitle) => (
            <ReportProblem fact={fact} factTitle={factTitle} registry={registry} />
        ));

    // The panel sits straight under the form (RECENT-02); a found result has no form, so it sits under the header and its "Check another postcode" link.
    const panel = <RecentPostcodes recent={recent} />;
    const formWithPanel = (
        <>
            {form}
            {panel}
        </>
    );

    return (
        <ReportedFactsProvider>
            <div className="flex flex-col gap-5">
                <p role="status" className="sr-only">
                    {ready ? statusLine(state, online) : ""}
                </p>
                {ready ? (
                    <div ref={body} className="flex flex-col gap-5">
                        {renderState(state, {
                            registry,
                            online,
                            retry,
                            form: formWithPanel,
                            panel,
                            fragment,
                            renderFactAction: factAction,
                        })}
                    </div>
                ) : null}
            </div>
        </ReportedFactsProvider>
    );
}

function renderState(
    state: CheckState,
    parts: {
        registry: TopicRegistry;
        online: boolean;
        retry: () => void;
        form: React.ReactNode;
        panel: React.ReactNode;
        fragment: Fragment;
        renderFactAction?: FactActionRenderer;
    },
) {
    const { registry, online, retry, form, panel, fragment, renderFactAction } = parts;
    switch (state.kind) {
        case "idle":
        case "invalid":
            return form;
        case "loading":
            return (
                <>
                    {form}
                    <div className="flex flex-col gap-1">
                        <p
                            tabIndex={-1}
                            data-state-heading=""
                            className="type-lead whitespace-nowrap outline-none"
                        >
                            Checking {state.postcode}…
                        </p>
                        <p className="type-body">
                            Getting each topic from our stored copies of the sources.
                        </p>
                        <p className="type-body text-secondary">
                            Topics appear as they arrive; nothing is shown as empty in the meantime.
                        </p>
                    </div>
                    <TopicSkeletons registry={registry} />
                </>
            );
        case "notFound":
            return (
                <>
                    <StateNotice
                        title="We couldn't find that postcode"
                        cause={
                            <>
                                <Postcode>{state.postcode}</Postcode> isn&apos;t in the postcode
                                list we use.
                            </>
                        }
                        reassurance="Check it against a letter or the seller's details; nothing about it has been looked up."
                        action={<CheckAnother />}
                    />
                    {form}
                </>
            );
        case "notCovered":
            return (
                <>
                    {form}
                    <StateNotice
                        title="Not yet covered"
                        cause={
                            <>
                                <Postcode>{state.postcode}</Postcode> is in{" "}
                                {NATION_NAMES[state.nation]}. Vestagraph covers England only for
                                now.
                            </>
                        }
                        reassurance="We don't show results here rather than show the wrong rules or sources."
                        // The board's action "What England-only means ↗" has no target in the specifications yet (parked, see
                        // the design's copy-review list), so the one action is the way back to the field.
                        action={<CheckAnother />}
                    />
                </>
            );
        case "closed":
            return (
                <>
                    {form}
                    <StateNotice
                        title={CLOSED_LINE}
                        action={
                            <a
                                href="#sample"
                                className="text-link inline-flex min-h-11 items-center font-medium"
                            >
                                Try a sample
                            </a>
                        }
                    />
                </>
            );
        case "couldNotLoad":
            return (
                <>
                    {form}
                    {online ? (
                        <StateNotice
                            title="Couldn't load this"
                            cause="The request to our service failed, so we can't say anything about this postcode yet."
                            reassurance="Nothing here is a result, and nothing was saved."
                            action={<TryAgain onClick={retry} />}
                        />
                    ) : (
                        <OfflineNotice retry={retry} focusTarget />
                    )}
                </>
            );
        case "found":
            return (
                <>
                    {online ? null : <OfflineNotice retry={retry} focusTarget={false} />}
                    <FoundResult
                        state={state}
                        registry={registry}
                        panel={panel}
                        fragment={fragment}
                        {...(renderFactAction ? { renderFactAction } : {})}
                    />
                </>
            );
    }
}

function FoundResult({
    state,
    registry,
    panel,
    fragment,
    renderFactAction,
}: {
    state: Extract<CheckState, { kind: "found" }>;
    registry: TopicRegistry;
    panel: React.ReactNode;
    fragment: Fragment;
    renderFactAction?: FactActionRenderer;
}) {
    // The view is built once per answer: drawing again (offline, a hash change for a topic) does not rebuild it.
    const view = useMemo(
        () =>
            resultView(state.answer, registry, {
                sample: state.sample,
                placeName: state.placeName,
            }),
        [state.answer, registry, state.sample, state.placeName],
    );
    // The open topic lives in the address (TOPIC-16); a change to it alone never re-runs the check or rebuilds the view.
    const { openTopic, open, close } = useOpenTopic(
        fragment,
        view.topics.map((row) => row.key),
    );
    const panelLayout = usePanelLayout();
    const detail = useMemo(
        () => (openTopic === null ? null : topicDetail(openTopic, state.answer, view, registry)),
        [openTopic, state.answer, view, registry],
    );
    const parts = detail
        ? { detail, onClose: close, ...(renderFactAction ? { renderFactAction } : {}) }
        : null;
    // Recent postcodes sits right under the header and its "Check another postcode" link (agent's call, C1).
    return (
        <AreaResult
            view={view}
            nation={state.answer.nation}
            afterHeader={panel}
            onOpenTopic={open}
            {...(parts && panelLayout ? { detail: <TopicPanel {...parts} /> } : {})}
            {...(parts && !panelLayout ? { sheet: <TopicSheet {...parts} /> } : {})}
        />
    );
}

function OfflineNotice({ retry, focusTarget }: { retry: () => void; focusTarget: boolean }) {
    return (
        <StateNotice
            title="You're offline"
            cause="This device has no internet connection."
            reassurance="Results already on screen stay; new checks wait until you're back online."
            action={<TryAgain onClick={retry} />}
            focusTarget={focusTarget}
        />
    );
}
