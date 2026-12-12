"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useIsPhone } from "@/components/shell/useIsPhone";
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

/**
 * The found result (B2): the header with Share, At a glance, the jump row (desktop), one row per topic, the gaps, the topics we only
 * link to, the links that carry the postcode, How we got this and Coming next, with the places in a right column on a wide screen.
 * It draws a `ResultView`; every figure in it was quoted or selected by tested code. B3: `onOpenTopic` makes each topic row (and each
 * item of a count's list) open its topic; `detail` is the desktop panel that takes the right column's place, and `sheet` is the phone's
 * bottom sheet. Without `onOpenTopic` the rows are not buttons.
 */
export function AreaResult({
    view,
    nation,
    onOpenTopic,
    detail,
    sheet,
    afterHeader,
}: {
    view: ResultView;
    nation: Found["nation"];
    onOpenTopic?: (key: string, opener: HTMLElement) => void;
    detail?: ReactNode;
    /** The open topic as a bottom sheet (a phone, or a window too narrow for the right column). */
    sheet?: ReactNode;
    /** Drawn right after the header (Recent postcodes, C1). */
    afterHeader?: ReactNode;
}) {
    const phone = useIsPhone();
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
        const heading = part?.querySelector<HTMLElement>("[data-jump-heading]") ?? part;
        const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
        heading?.scrollIntoView?.({ block: "start", behavior: reduced ? "auto" : "smooth" });
        heading?.focus();
    }

    return (
        <div className="flex flex-col gap-5 md:relative md:left-1/2 md:w-[min(72rem,calc(100vw-4rem))] md:-translate-x-1/2">
            <div data-area-found="" className="@container flex flex-col gap-5">
                <ResultHeader
                    postcode={view.postcode}
                    nation={nation}
                    placeName={view.placeName}
                    sample={view.sample}
                />
                {afterHeader}
                {view.crossesBorder ? <BorderNotice /> : null}
                {view.everySourceUnavailable ? <EveryUnavailableNotice /> : null}
                <AtAGlance view={view} open={open} onOpen={(kind) => openList(kind)} />
                {open === null ? null : (
                    <GlanceList
                        ref={listHeading}
                        kind={open}
                        view={view}
                        onClose={() => setOpen(null)}
                        onJump={jump}
                        {...(onOpenTopic ? { onOpenTopic } : {})}
                    />
                )}
                {phone ? null : <JumpRow view={view} onJump={jump} />}
                <div className="grid gap-5 @[70rem]:grid-cols-[minmax(0,1fr)_22rem] @[70rem]:items-start">
                    <div className="flex min-w-0 flex-col gap-5">
                        <TopicList rows={view.topics} onOpen={onOpenTopic} />
                        {view.showGapsSection ? <GapsOnThisPage gaps={view.gaps} /> : null}
                        <NotYetCovered rows={view.notYetCovered} />
                        <OutboundLinks postcode={view.postcode} />
                        <HowWeGotThis view={view} />
                        <ComingNextPanel />
                    </div>
                    <div className="hidden @[70rem]:block @[70rem]:self-stretch">
                        <RightColumn places={view.places} detail={detail} />
                    </div>
                </div>
            </div>
            {sheet}
        </div>
    );
}
