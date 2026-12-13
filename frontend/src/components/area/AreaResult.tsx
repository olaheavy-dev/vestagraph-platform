"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useIsPhone } from "@/components/shell/useIsPhone";
import { chaptersOf } from "@/lib/area/chapters";
import type { Found } from "@/lib/area/types";
import type { ResultView } from "@/lib/area/view";
import { AtAGlance } from "./AtAGlance";
import { BorderNotice } from "./BorderNotice";
import { ComingNextPanel } from "./ComingNextPanel";
import { EveryUnavailableNotice } from "./EveryUnavailableNotice";
import { GapsOnThisPage } from "./GapsOnThisPage";
import { GlanceList, type GlanceListKind } from "./GlanceList";
import { HowWeGotThis } from "./HowWeGotThis";
import { JumpRow } from "./JumpRow";
import { NotYetCovered } from "./NotYetCovered";
import { OutboundLinks } from "./OutboundLinks";
import { ResultHeader } from "./ResultHeader";
import { RightColumn } from "./RightColumn";
import { TopicList } from "./TopicRow";
import { usePanelLayout } from "./usePanelLayout";

/**
 * The found result in the v3 atlas layout (#585): the Forest Atlas header (the one h1, the navigation row and the coverage plaque with
 * Share), At a glance along its bottom edge and its hairline ledger, the Chapters bar (desktop), the topics in four chapters, the gaps,
 * the topics we only link to, the links that carry the postcode and How we got this on the Warm Paper canvas, with the Places ledger and
 * Remember postcodes in a right column on a wide window (under How we got this otherwise), and the Coming next band. It draws a
 * `ResultView`; every figure in it was quoted or selected by tested code. B3: `onOpenTopic` makes each topic row (and each item of a
 * count's list) open its topic; `detail` is the desktop panel that takes the right column's place, and `sheet` is the phone's bottom
 * sheet. Without `onOpenTopic` the rows are not buttons.
 */
export function AreaResult({
    view,
    nation,
    onOpenTopic,
    detail,
    sheet,
    afterPlaces,
    notice,
}: {
    view: ResultView;
    nation: Found["nation"];
    onOpenTopic?: (key: string, opener: HTMLElement) => void;
    detail?: ReactNode;
    /** The open topic as a bottom sheet (a phone, or a window too narrow for the right column). */
    sheet?: ReactNode;
    /** Drawn straight under the Places ledger (Remember postcodes, C1; moved there by the v3 review). */
    afterPlaces?: ReactNode;
    /** A notice above the header (the offline notice). */
    notice?: ReactNode;
}) {
    const phone = useIsPhone();
    // The same rule as the topic panel (usePanelLayout): the right column is on the page only when the window has room for it.
    const columns = usePanelLayout();
    const chapters = useMemo(() => chaptersOf(view.topics), [view.topics]);
    const [open, setOpen] = useState<GlanceListKind | null>(null);
    const listHeading = useRef<HTMLHeadingElement>(null);
    // A list the jump row or a count opened takes focus once it is on the page.
    const focusWhenShown = useRef(false);
    function focusList() {
        listHeading.current?.focus();
        listHeading.current?.scrollIntoView?.({ block: "nearest" });
    }
    useEffect(() => {
        if (focusWhenShown.current && open !== null) {
            focusWhenShown.current = false;
            focusList();
        }
    }, [open]);

    function showList(kind: GlanceListKind) {
        if (open === kind) {
            focusList();
            return;
        }
        focusWhenShown.current = true;
        setOpen(kind);
    }

    function openList(kind: GlanceListKind) {
        // A count or "Things to check in person →" pressed again closes its list.
        if (open === kind) setOpen(null);
        else showList(kind);
    }

    function jump(target: string) {
        if (target === "questions" || target === "check") {
            showList(target);
            return;
        }
        const part = document.getElementById(target);
        const heading =
            part?.querySelector<HTMLElement>("[data-jump-heading]") ??
            part?.querySelector<HTMLElement>("h2[tabindex]") ??
            part;
        const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
        heading?.scrollIntoView?.({ block: "start", behavior: reduced ? "auto" : "smooth" });
        // The scroll is already under way: focusing must not jump the page to the heading at once.
        heading?.focus({ preventScroll: true });
    }

    // While a topic's panel takes the right column, Remember postcodes moves under How we got this, so the panel can stay in view
    // (sticky) down the whole column and the control is never taken away.
    const panelOpen = columns && Boolean(detail);
    const places = (
        <RightColumn
            postcode={view.postcode}
            places={view.places}
            detail={panelOpen ? detail : undefined}
            after={panelOpen ? undefined : afterPlaces}
        />
    );

    return (
        <div data-area-found="" className="atlas-paper">
            {notice ? <div className="atlas-rail py-4">{notice}</div> : null}
            <div className="atlas-forest">
                <ResultHeader
                    postcode={view.postcode}
                    nation={nation}
                    placeName={view.placeName}
                    sample={view.sample}
                    glance={view.glance}
                />
            </div>
            {view.crossesBorder || view.everySourceUnavailable ? (
                <div className="atlas-rail flex flex-col gap-3 pt-5">
                    {view.crossesBorder ? <BorderNotice /> : null}
                    {view.everySourceUnavailable ? <EveryUnavailableNotice /> : null}
                </div>
            ) : null}
            <AtAGlance view={view} open={open} onOpen={(kind) => openList(kind)} />
            {open === null ? null : (
                <div className="atlas-rail pb-5">
                    <GlanceList
                        ref={listHeading}
                        kind={open}
                        view={view}
                        onClose={() => setOpen(null)}
                        onJump={jump}
                        {...(onOpenTopic ? { onOpenTopic } : {})}
                    />
                </div>
            )}
            {phone ? null : <JumpRow chapters={chapters} onJump={jump} />}
            <div className="atlas-rail py-8 md:py-10">
                <div
                    // The two columns also need the window to be 74 rem wide in CSS, so a window made narrower never overflows in the
                    // moment before the layout hook re-renders (usePanelLayout reads the same 74 rem, at the page's own text size).
                    className={`grid gap-8 ${columns ? "items-start min-[74rem]:grid-cols-[minmax(0,1fr)_22rem] min-[74rem]:gap-10" : ""}`}
                >
                    <div className="flex min-w-0 flex-col gap-10">
                        {/* The per-topic links show where the old "Jump to" row did: not on a phone (AREA-41 is a desktop scenario). */}
                        <TopicList
                            chapters={chapters}
                            onOpen={onOpenTopic}
                            {...(phone ? {} : { onJump: jump })}
                        />
                        {view.showGapsSection ? <GapsOnThisPage gaps={view.gaps} /> : null}
                        <NotYetCovered rows={view.notYetCovered} />
                        <OutboundLinks postcode={view.postcode} />
                        <HowWeGotThis view={view} />
                        {columns ? null : places}
                        {panelOpen ? afterPlaces : null}
                    </div>
                    {columns ? <div className="self-stretch">{places}</div> : null}
                </div>
            </div>
            <ComingNextPanel />
            {sheet}
        </div>
    );
}
