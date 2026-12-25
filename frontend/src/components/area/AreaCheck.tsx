"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { fragmentFor, readFragment, type Fragment } from "@/lib/area/fragment";
import { topicDetail } from "@/lib/area/topic-detail";
import type { NotCovered, SampleSet, TopicRegistry } from "@/lib/area/types";
import { isCompletePostcode, normalisePostcode } from "@/lib/postcode";
import { monthYear } from "@/lib/area/format";
import { resultView } from "@/lib/area/view";
import Link from "next/link";
import { VestagraphLoader } from "@/components/VestagraphLoader";
import { Container } from "@/components/layout/Container";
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

const NATION_NAMES: { [nation in Exclude<NotCovered["nation"], "crown-dependency">]: string } = {
    wales: "Wales",
    scotland: "Scotland",
    "northern-ireland": "Northern Ireland",
};

// A Crown dependency is named from the answer's `place` (FE-109), never guessed.
const PLACE_NAMES: { [place in NonNullable<NotCovered["place"]>]: string } = {
    "channel-islands": "the Channel Islands",
    "isle-of-man": "the Isle of Man",
};

function placeName(state: { nation: NotCovered["nation"]; place: NotCovered["place"] }): string {
    if (state.nation !== "crown-dependency") return NATION_NAMES[state.nation];
    // The answer check (check.ts) refuses a Crown dependency without a known place, so a missing one is a programming error.
    if (!state.place) throw new Error("a Crown dependency answer without its place");
    return PLACE_NAMES[state.place];
}

const CLOSED_LINE = "Checking a new postcode is not available yet.";

function subscribe(onChange: () => void) {
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
}

function subscribeNothing() {
    return () => {};
}

// A postcode keeps to one line (it would otherwise wrap as "NB2 / 2AA"): one inline box, which may still wrap inside when it is wider
// than the line, at 320 px with large text (#682).
function Postcode({ children }: { children: string }) {
    return <span className="inline-block max-w-full">{children}</span>;
}

function TryAgain({ onClick }: { onClick: () => void }) {
    return (
        <button type="button" onClick={onClick} className="btn-quiet">
            Try again
        </button>
    );
}

// The one action of "not found" and "not yet covered": back to the postcode field.
function CheckAnother({ primary = false }: { primary?: boolean }) {
    return (
        <button
            type="button"
            className={primary ? "btn-primary self-start" : "btn-quiet"}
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
            return "";
        case "invalid":
            // A typed incomplete postcode is answered by the form's own message (focus goes to the field); the status line only repeats
            // it for a text the API refused, which the visitor did not see being checked (AREA-04).
            return state.refused ? "Enter a full postcode" : "";
        case "loading":
            return `Checking ${state.postcode}…`;
        case "notFound":
            return "We don't know this postcode yet";
        case "retired":
            return "This postcode is no longer in use";
        case "noLocation":
            return "We can't place this postcode on a map";
        case "lookupUnavailable":
            return "We can't look up postcodes right now";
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
            refused={state.kind === "invalid" && state.refused === true}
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

    const content = ready
        ? renderState(state, {
              registry,
              online,
              retry,
              form: formWithPanel,
              formOnly: form,
              panel,
              fragment,
              renderFactAction: factAction,
          })
        : null;
    // The one live region stays in the same place whatever is drawn, so each state's line is announced. A found result is the full-width
    // Forest Atlas layout with its own h1 (the postcode) and navigation row; everything else sits in the form view's frame with its title (#585).
    return (
        <ReportedFactsProvider>
            <p role="status" className="sr-only">
                {ready ? statusLine(state, online) : ""}
            </p>
            {ready && state.kind === "found" ? (
                <div ref={body}>{content}</div>
            ) : (
                <FormFrame>
                    {ready ? (
                        <div ref={body} className="flex flex-col gap-5">
                            {content}
                        </div>
                    ) : null}
                </FormFrame>
            )}
        </ReportedFactsProvider>
    );
}

/**
 * The frame of the form view and its state cards (FE-122; founder, 14 Dec 2026: "Move it to the rail (Recommended)"): the 1200 px rail
 * the shared header and footer use (FE-120; sides 20 / 32 / 40 px at 390 / 768 / 1440), so the h1 lines up with the logo. It keeps what
 * the retired inner page frame (InnerPage, removed in #620) drew: "← Back to Vestagraph", the "Check an area" h1 and the same spacing (the h1 60 px below the
 * frame's top). The form and cards keep their 624 px reading width, at the rail's left edge. The `inner-page` class keeps the state
 * cards' h2 and paragraph sizes and grey (globals.css; kept on purpose in #620).
 */
function FormFrame({ children }: { children: React.ReactNode }) {
    return (
        <Container
            width="landing"
            data-area-form=""
            className="inner-page flex flex-col gap-5 pt-2 pb-7 md:gap-8 md:pb-10"
        >
            <div data-page-head="" className="flex flex-col gap-2">
                <Link
                    href="/"
                    className="text-link inline-flex min-h-11 items-center self-start text-base font-medium md:text-[1.0625rem]"
                >
                    ← Back to Vestagraph
                </Link>
                <h1 className="type-page-title">Check an area</h1>
            </div>
            <div className="flex max-w-[39rem] flex-col gap-5">{children}</div>
        </Container>
    );
}

function renderState(
    state: CheckState,
    parts: {
        registry: TopicRegistry;
        online: boolean;
        retry: () => void;
        form: React.ReactNode;
        /** The form alone, for the cards that put their own button under it before the Remember panel. */
        formOnly: React.ReactNode;
        panel: React.ReactNode;
        fragment: Fragment;
        renderFactAction?: FactActionRenderer;
    },
) {
    const { registry, online, retry, form, formOnly, panel, fragment, renderFactAction } = parts;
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
                            className="type-lead shadow-none outline-none"
                        >
                            Checking <Postcode>{state.postcode}</Postcode>…
                        </p>
                        {/* Silent: the page's one status line (statusLine, "Checking <postcode>…") is the one polite announcement. */}
                        <div className="flex self-start">
                            <VestagraphLoader
                                size="sm"
                                label="Checking official records…"
                                announce={false}
                            />
                        </div>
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
                        title="We don't know this postcode yet"
                        tone="gap"
                        cause="New postcodes can take a few months to reach the list we use."
                        reassurance={
                            <>
                                <Postcode>{state.postcode}</Postcode> isn&apos;t in that list. Check
                                it against a letter or the seller&apos;s details; nothing about it
                                has been looked up.
                            </>
                        }
                    />
                    {formOnly}
                    <CheckAnother primary />
                    {panel}
                </>
            );
        case "retired":
            return (
                <>
                    <StateNotice
                        title="This postcode is no longer in use"
                        tone="gap"
                        cause={
                            <>
                                <Postcode>{state.postcode}</Postcode> was retired in{" "}
                                {monthYear(state.retiredOn)}.
                            </>
                        }
                        reassurance="The postcode list we use says it stopped being used then, so nothing about it has been looked up. A home that had it may now have a different postcode."
                    />
                    {formOnly}
                    <CheckAnother primary />
                    {panel}
                </>
            );
        case "noLocation":
            return (
                <>
                    <StateNotice
                        title="We can't place this postcode on a map"
                        tone="gap"
                        cause={
                            <>
                                <Postcode>{state.postcode}</Postcode> is in the postcode list we
                                use, but the list gives it no exact location. This is mostly true of
                                PO Box postcodes, which are not homes.
                            </>
                        }
                        reassurance="We don't show distances or nearby places rather than measure them from the wrong spot."
                    />
                    {formOnly}
                    <CheckAnother primary />
                    {panel}
                </>
            );
        case "lookupUnavailable":
            return (
                <>
                    {form}
                    <StateNotice
                        title="We can't look up postcodes right now"
                        tone="failed"
                        cause="The postcode lookup we use isn't answering."
                        reassurance="Your postcode isn't wrong; this is on our side."
                        action={<TryAgain onClick={retry} />}
                    />
                </>
            );
        case "notCovered":
            return (
                <>
                    {formOnly}
                    <StateNotice
                        title="Not yet covered"
                        tone="unsupported"
                        cause={
                            <>
                                <Postcode>{state.postcode}</Postcode> is in {placeName(state)}.
                                Vestagraph covers England only for now.
                            </>
                        }
                        reassurance="We don't show results here rather than show the wrong rules or sources."
                        // The board's action "What England-only means ↗" has no target in the specifications yet (parked, see
                        // the design's copy-review list), so the one action is the way back to the field.
                        action={<CheckAnother />}
                    />
                    {panel}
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
                            tone="failed"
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
                <FoundResult
                    state={state}
                    registry={registry}
                    panel={panel}
                    fragment={fragment}
                    notice={online ? null : <OfflineNotice retry={retry} focusTarget={false} />}
                    {...(renderFactAction ? { renderFactAction } : {})}
                />
            );
    }
}

function FoundResult({
    state,
    registry,
    panel,
    fragment,
    notice,
    renderFactAction,
}: {
    state: Extract<CheckState, { kind: "found" }>;
    registry: TopicRegistry;
    panel: React.ReactNode;
    fragment: Fragment;
    notice: React.ReactNode;
    renderFactAction?: FactActionRenderer;
}) {
    // The view is built once per answer: drawing again (offline, a hash change for a topic) does not rebuild it.
    const view = useMemo(
        () =>
            resultView(state.answer, registry, {
                sample: state.sample,
                // A real postcode names its council in the header (AREA-58, from the answer's place); a sample keeps its made-up town.
                placeName: state.sample ? state.placeName : (state.answer.place?.name ?? null),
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
    // Recent postcodes sits straight under the Places ledger, so At a glance starts right under the header (v3 review, P1: "Move the
    // opt-in device-history control into a compact, honest utility card below the right-hand Places ledger").
    return (
        <AreaResult
            view={view}
            nation={state.answer.nation}
            afterPlaces={panel}
            notice={notice}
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
            tone="failed"
            cause="This device has no internet connection."
            reassurance="Results already on screen stay; new checks wait until you're back online."
            action={<TryAgain onClick={retry} />}
            focusTarget={focusTarget}
        />
    );
}
