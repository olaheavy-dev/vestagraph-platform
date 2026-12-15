"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { OutboundLink } from "@/components/area/OutboundLink";
import { VestagraphLoader } from "@/components/VestagraphLoader";
import { FORMAT_ERROR, normaliseNumber } from "@/lib/energy/number";
import { REGISTER_CONNECTED } from "@/lib/energy/register";
import { INITIAL_STATE, type LookupState } from "@/lib/energy/state";
import { GOV_UK_SEARCH } from "@/lib/energy/view";
import { CertificateDossier } from "./CertificateDossier";
import { CheckingSkeleton } from "./CheckingSkeleton";
import { EmptyCards } from "./EmptyCards";
import { ReferenceStrip } from "./ReferenceStrip";
import { StatePanel } from "./StatePanel";

const CHECKING_RECORDS = "Checking official records…";

type Action = (previous: LookupState, form: FormData) => Promise<LookupState>;

/**
 * Check an energy certificate: the Forest Atlas lookup header and the result below it (ENERGY-02 to ENERGY-60; review of 12 Dec 2026).
 * The form posts to this same address with `method="post"` (a Server Function), so the number is never in a URL and the form works
 * without JavaScript (ENERGY-39, ENERGY-58). With JavaScript the format is checked first, so a wrong number never reaches the server
 * (ENERGY-05 to ENERGY-07). Nothing is kept in the browser (ENERGY-41).
 */
export function EnergyLookup({
    action,
    connected = REGISTER_CONNECTED,
}: {
    action: Action;
    /** Whether the register is connected (FE-115): the lines that say the number goes to the register show only then. */
    connected?: boolean;
}) {
    const [state, formAction, pending] = useActionState(action, INITIAL_STATE);
    const [value, setValue] = useState(state.typed);
    const [clientError, setClientError] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    const result = useRef<HTMLDivElement>(null);
    const showError = !pending && (clientError || state.kind === "format-error");

    // A new answer takes the focus to the first thing a visitor must hear: the notice when there is one, else the sample note, or the
    // panel's first line (`data-epc-focus`), so a keyboard or screen reader user starts there (ENERGY-50).
    useEffect(() => {
        if (state === INITIAL_STATE) return;
        if (state.kind === "format-error") {
            input.current?.focus();
            return;
        }
        result.current?.querySelector<HTMLElement>("[data-epc-focus]")?.focus();
    }, [state]);

    function onSubmit(event: FormEvent<HTMLFormElement>) {
        if (pending) {
            event.preventDefault();
            return;
        }
        if (normaliseNumber(value) === null) {
            event.preventDefault();
            setClientError(true);
            input.current?.focus();
            return;
        }
        setClientError(false);
    }

    return (
        <div className="epc-page">
            <div className="epc-hero" data-page-head="">
                <div className="epc-wrap epc-hero-inner">
                    <Link href="/" className="epc-back">
                        ← Back to Vestagraph
                    </Link>
                    <h1 className="epc-h1">Check an energy certificate</h1>
                    <form
                        method="post"
                        action={formAction}
                        onSubmit={onSubmit}
                        noValidate
                        className="epc-form"
                    >
                        <label htmlFor="epc-number" className="epc-label">
                            Certificate number
                        </label>
                        <div className="epc-bar">
                            {/* Not remembered by the browser, and masked for any analytics or session-replay tool (ENERGY-56). */}
                            <input
                                ref={input}
                                id="epc-number"
                                name="number"
                                type="text"
                                inputMode="numeric"
                                autoComplete="off"
                                spellCheck={false}
                                placeholder="0000-0000-0000-0000-0000"
                                data-private=""
                                data-sentry-mask=""
                                className="epc-input"
                                value={value}
                                onChange={(event) => setValue(event.target.value)}
                                aria-invalid={showError ? true : undefined}
                                aria-describedby={showError ? "epc-error epc-help" : "epc-help"}
                            />
                            <button
                                type="submit"
                                className="epc-search"
                                aria-disabled={pending ? true : undefined}
                            >
                                {pending ? "Checking" : "Search"}
                            </button>
                        </div>
                        <p id="epc-error" className="epc-error" aria-live="assertive">
                            {showError ? (
                                <>
                                    <svg
                                        aria-hidden="true"
                                        width="18"
                                        height="18"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                    >
                                        <circle cx="12" cy="12" r="9" />
                                        <path d="M12 7v6M12 16.5v.5" />
                                    </svg>
                                    {FORMAT_ERROR}
                                </>
                            ) : null}
                        </p>
                        <p id="epc-help" className="epc-help">
                            The number is on the certificate. If you don’t have it, you can find it
                            on GOV.UK.{" "}
                            <OutboundLink href={GOV_UK_SEARCH} className="epc-hero-link">
                                Find an energy certificate (gov.uk) ↗
                            </OutboundLink>
                        </p>
                        <ul role="list" className="epc-chips" aria-label="Privacy">
                            <li className="epc-chip">
                                <svg
                                    aria-hidden="true"
                                    width="13"
                                    height="13"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                >
                                    <rect x="5" y="11" width="14" height="10" rx="2" />
                                    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                                </svg>
                                No address shown or stored
                            </li>
                            {connected ? (
                                <li className="epc-chip">Sent only to the GOV.UK register</li>
                            ) : null}
                        </ul>
                    </form>
                </div>
            </div>
            {/* One persistent polite region, outside the aria-busy block, so the wait is announced when its text changes (as Check an
                area does). The visible loader below is silent. */}
            <p className="sr-only" aria-live="polite" data-epc-announcer="">
                {pending ? CHECKING_RECORDS : ""}
            </p>
            <div className="epc-wrap epc-body" ref={result} aria-busy={pending ? true : undefined}>
                <Result state={state} pending={pending} hidden={showError} connected={connected} />
            </div>
        </div>
    );
}

function Result({
    state,
    pending,
    hidden,
    connected,
}: {
    state: LookupState;
    pending: boolean;
    hidden: boolean;
    connected: boolean;
}) {
    if (pending)
        return (
            <>
                <div className="mb-4 flex">
                    <VestagraphLoader size="sm" label={CHECKING_RECORDS} announce={false} />
                </div>
                <CheckingSkeleton />
            </>
        );
    if (hidden || state.kind === "empty" || state.kind === "format-error")
        return <EmptyCards connected={connected} />;
    return (
        <>
            {state.kind === "shown" ? (
                <CertificateDossier certificate={state.certificate} />
            ) : (
                <StatePanel kind={state.kind} />
            )}
            <ReferenceStrip connected={connected} />
        </>
    );
}
