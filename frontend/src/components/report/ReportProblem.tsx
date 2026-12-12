"use client";

import { useEffect, useId, useRef, useState } from "react";

import type { FactContext } from "@/lib/area/topic-detail";
import type { TopicRegistry } from "@/lib/area/types";
import { reportable, type Reason } from "@/lib/report/report-body";
import { sendReport, type SendResult } from "@/lib/report/send-report";

import { useOnline } from "../area/useOnline";
import { useReportedFacts } from "./ReportedFacts";

const CHOICES: { reason: Reason; label: string }[] = [
    { reason: "wrong", label: "Wrong" },
    { reason: "out-of-date", label: "Out of date" },
    { reason: "missing-something", label: "Missing something" },
];

// Proposed wording (REPORT-12 to REPORT-18), for the end-of-batch copy review.
const HEADING = "What's wrong with this fact?";
const THANKS = "Thanks. We count reports for each fact to see what needs checking. We can't reply.";
const FAILED = "Couldn't send. Try again.";
const OFFLINE = "You're offline. Try again when you're back online.";

type Stage = "idle" | "choosing" | "sending";

// While sending the buttons are aria-disabled, not disabled, so focus stays on the chosen one. Only the others dim.
const choiceButton = "btn-quiet aria-disabled:cursor-default";
const dimmed = "opacity-60";

/**
 * "Report a problem" on one fact or gap of a topic's detail (REPORT-01, REPORT-12 to REPORT-19, ReportProblem board). The link opens
 * three fixed reasons and Cancel, with no free text. A reason sends the report behind the invisible bot check (`sendReport`). Every
 * failure reads the same, so a limit reveals nothing (REPORT-19). "Reported" lives in the page's memory only (REPORT-16). A topic
 * that is not counted (the Family view) renders nothing.
 */
export function ReportProblem({
    fact,
    factTitle,
    registry,
    send = sendReport,
}: {
    fact: FactContext;
    factTitle: string;
    registry: TopicRegistry;
    send?: typeof sendReport;
}) {
    const reported = useReportedFacts();
    const online = useOnline();
    const onlineRef = useRef(online);
    useEffect(() => {
        onlineRef.current = online;
    }, [online]);
    const key = `${fact.topicKey}|${fact.recordId}`;
    const [stage, setStage] = useState<Stage>("idle");
    const [chosen, setChosen] = useState<Reason | null>(null);
    const [answer, setAnswer] = useState<"failed" | "offline" | "sent" | null>(null);
    const headingId = useId();
    const linkRef = useRef<HTMLButtonElement>(null);
    const doneRef = useRef<HTMLParagraphElement>(null);
    const firstChoice = useRef<HTMLButtonElement>(null);
    const controller = useRef<AbortController | null>(null);
    const focusLink = useRef(false);
    const focusDone = useRef(false);

    useEffect(() => () => controller.current?.abort(), []);
    useEffect(() => {
        if (stage === "choosing") firstChoice.current?.focus();
    }, [stage]);
    useEffect(() => {
        if (stage === "idle" && focusLink.current) {
            focusLink.current = false;
            linkRef.current?.focus();
        }
        // After React has drawn "Reported" (a microtask would run before the commit, leaving focus on the page body).
        if (focusDone.current && doneRef.current) {
            focusDone.current = false;
            doneRef.current.focus();
        }
    });

    if (!reportable(fact, registry)) return null;
    const done = reported.has(key);

    function cancel() {
        if (stage === "sending") return;
        focusLink.current = true;
        setAnswer(null);
        setStage("idle");
    }

    async function choose(reason: Reason) {
        if (stage === "sending") return;
        const next = new AbortController();
        controller.current = next;
        setChosen(reason);
        setStage("sending");
        let result: SendResult;
        try {
            result = await send(fact, reason, {
                signal: next.signal,
                online: () => onlineRef.current,
            });
        } catch {
            result = "failed";
        }
        if (next.signal.aborted) return;
        setChosen(null);
        setAnswer(result);
        if (result === "sent") {
            focusDone.current = true;
            reported.add(key);
            setStage("idle");
        } else {
            focusLink.current = true;
            setStage("idle");
        }
    }

    return (
        <div data-report-problem="" className="flex flex-col gap-1">
            {done ? (
                <p
                    ref={doneRef}
                    tabIndex={-1}
                    className="text-secondary m-0 min-h-11 content-center text-sm font-medium"
                >
                    Reported
                </p>
            ) : stage === "idle" ? (
                <button
                    ref={linkRef}
                    type="button"
                    aria-label={`Report a problem with ${factTitle}`}
                    onClick={() => {
                        setAnswer(null);
                        setStage("choosing");
                    }}
                    className="text-link inline-flex min-h-11 w-fit items-center text-sm font-medium underline underline-offset-3"
                >
                    Report a problem
                </button>
            ) : (
                <div
                    role="group"
                    aria-labelledby={headingId}
                    aria-busy={stage === "sending"}
                    onKeyDown={(event) => {
                        if (event.key === "Escape" && stage === "sending") {
                            // Swallowed: closing the sheet or panel now would drop the report; the send finishes and answers.
                            event.preventDefault();
                            event.stopPropagation();
                        } else if (event.key === "Escape" && stage === "choosing") {
                            // The panel closes on an Escape nobody used (TopicPanel), the sheet on any that reaches it.
                            event.preventDefault();
                            event.stopPropagation();
                            cancel();
                        }
                    }}
                    className="flex flex-col gap-2"
                >
                    <p id={headingId} className="m-0 text-sm font-medium">
                        {HEADING}
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {CHOICES.map(({ reason, label }, index) => (
                            <button
                                key={reason}
                                ref={index === 0 ? firstChoice : undefined}
                                type="button"
                                aria-disabled={stage === "sending" ? true : undefined}
                                aria-busy={chosen === reason ? true : undefined}
                                onClick={() => void choose(reason)}
                                className={`${choiceButton} ${stage === "sending" && chosen !== reason ? dimmed : ""}`}
                            >
                                {label}
                            </button>
                        ))}
                        <button
                            type="button"
                            aria-disabled={stage === "sending" ? true : undefined}
                            onClick={cancel}
                            className={`${choiceButton} ${stage === "sending" ? dimmed : ""}`}
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            )}
            <p role="status" className="text-secondary m-0 text-sm empty:sr-only">
                {answer === "sent" && done
                    ? THANKS
                    : answer === "failed"
                      ? FAILED
                      : answer === "offline"
                        ? OFFLINE
                        : ""}
            </p>
        </div>
    );
}
