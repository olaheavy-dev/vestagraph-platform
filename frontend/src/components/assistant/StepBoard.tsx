"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowLink } from "@/components/layout/ArrowLink";
import { CHATGPT_STEPS, CLAUDE_STEPS, LINKS, type Step } from "./content";

// The Visual Stepboard of "Use in ChatGPT or Claude" (approved review 2026-12-12, #603; HOWTO-21 to HOWTO-28): a two-tab switcher
// (ChatGPT | Claude) with the server address beside it, then every step of the chosen app at once as numbered cards, then "Try a
// question:". The tabs follow the WAI-ARIA tabs pattern with automatic activation (https://www.w3.org/WAI/ARIA/apg/patterns/tabs/):
// one tab stop, arrow keys, Home and End. Motion (founder, 13 Dec 2026, on #603): the pill slides under the chosen tab, the cards fade
// and rise in a short stagger when the app changes, a card lifts on hover and Copy turns into Copied. Nothing moves on arrival, and all
// of it is off under prefers-reduced-motion (the CSS file).

type App = "chatgpt" | "claude";

const APPS: readonly { key: App; name: string; steps: readonly Step[] }[] = [
    { key: "chatgpt", name: "ChatGPT", steps: CHATGPT_STEPS },
    { key: "claude", name: "Claude", steps: CLAUDE_STEPS },
];

const COPIED_FOR_MS = 1800;

function ServerAddress({ address }: { address: string | null }) {
    const [copied, setCopied] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    useEffect(
        () => () => {
            if (timer.current !== null) clearTimeout(timer.current);
        },
        [],
    );

    async function copy() {
        if (address === null) return;
        try {
            await navigator.clipboard.writeText(address);
        } catch {
            // A browser that refuses the clipboard leaves the address on screen to copy by hand; nothing else to do.
            return;
        }
        setCopied(true);
        if (timer.current !== null) clearTimeout(timer.current);
        timer.current = setTimeout(() => setCopied(false), COPIED_FOR_MS);
    }

    return (
        <div className="howto-address" data-server-address="">
            <p className="howto-address-text m-0">
                <span>Server address:</span>{" "}
                {address === null ? (
                    <span>published when live</span>
                ) : (
                    <span className="howto-address-value">{address}</span>
                )}
            </p>
            {address === null ? null : (
                <button
                    type="button"
                    className="howto-copy"
                    data-copied={copied ? "true" : "false"}
                    onClick={() => void copy()}
                >
                    <span aria-hidden="true" className="howto-copy-icon">
                        {copied ? "✓" : "⧉"}
                    </span>
                    {/* The name starts with the visible word, so it matches what is shown (WCAG 2.5.3, Label in Name). */}
                    {copied ? (
                        "Copied"
                    ) : (
                        <>
                            Copy <span className="sr-only">the server address</span>
                        </>
                    )}
                </button>
            )}
            {address === null ? null : (
                <span role="status" className="sr-only">
                    {copied ? "Server address copied" : ""}
                </span>
            )}
        </div>
    );
}

function StepCard({ step, index }: { step: Step; index: number }) {
    return (
        <li className="howto-card" style={{ ["--howto-stagger" as string]: `${index * 30}ms` }}>
            <div className="flex flex-wrap items-center gap-3">
                <span aria-hidden="true" className="howto-badge" data-step-badge="">
                    {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="howto-card-title m-0 flex-1 basis-32">{step.title}</h3>
            </div>
            <p aria-hidden="true" className="howto-cue m-0" data-step-cue="">
                {step.cue}
            </p>
            <p className="howto-card-text m-0" data-step-text="">
                {step.text}
            </p>
        </li>
    );
}

export function StepBoard({ serverAddress }: { serverAddress: string | null }) {
    const [chosen, setChosen] = useState<App>("chatgpt");
    // The cards' reveal plays only after the visitor changes app, never on arrival.
    const [switched, setSwitched] = useState(false);
    const tabs = useRef<Record<App, HTMLButtonElement | null>>({ chatgpt: null, claude: null });

    function choose(app: App, focus = false) {
        if (app !== chosen) setSwitched(true);
        setChosen(app);
        if (focus) tabs.current[app]?.focus();
    }

    function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
        const last = APPS.length - 1;
        const next =
            event.key === "ArrowRight"
                ? index === last
                    ? 0
                    : index + 1
                : event.key === "ArrowLeft"
                  ? index === 0
                      ? last
                      : index - 1
                  : event.key === "Home"
                    ? 0
                    : event.key === "End"
                      ? last
                      : null;
        if (next === null) return;
        event.preventDefault();
        choose(APPS[next]!.key, true);
    }

    return (
        <div className="flex flex-col gap-6" data-stepboard="">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div
                    role="tablist"
                    aria-label="Choose your assistant app"
                    className="howto-tabs"
                    data-chosen={chosen}
                >
                    <span aria-hidden="true" className="howto-tab-pill" />
                    {APPS.map((entry, index) => (
                        <button
                            key={entry.key}
                            ref={(element) => {
                                tabs.current[entry.key] = element;
                            }}
                            type="button"
                            role="tab"
                            id={`howto-tab-${entry.key}`}
                            aria-selected={entry.key === chosen}
                            aria-controls={`howto-panel-${entry.key}`}
                            tabIndex={entry.key === chosen ? 0 : -1}
                            className="howto-tab"
                            onClick={() => choose(entry.key)}
                            onKeyDown={(event) => onKeyDown(event, index)}
                        >
                            <span className="howto-tab-name">{entry.name}</span>{" "}
                            <span className="howto-tab-count">{entry.steps.length} steps</span>
                        </button>
                    ))}
                </div>
                <ServerAddress address={serverAddress} />
            </div>
            {APPS.map((entry) => (
                <div
                    key={entry.key}
                    role="tabpanel"
                    id={`howto-panel-${entry.key}`}
                    aria-labelledby={`howto-tab-${entry.key}`}
                    // Every panel is rendered, so each tab's aria-controls names a real element; the other app's is hidden. The panel
                    // is a tab stop (WAI-ARIA tabs pattern), because the ChatGPT panel holds no link or button of its own.
                    hidden={entry.key !== chosen}
                    tabIndex={0}
                    className="howto-panel flex flex-col gap-6"
                >
                    <h2 className="sr-only">Connect in {entry.name}</h2>
                    <ol
                        role="list"
                        className="howto-grid m-0 list-none p-0"
                        data-app={entry.key}
                        data-reveal={switched ? "true" : "false"}
                    >
                        {entry.steps.map((step, index) => (
                            <StepCard key={step.title} step={step} index={index} />
                        ))}
                    </ol>
                    {entry.key === "claude" ? (
                        <div className="howto-note flex flex-col gap-1" data-claude-note="">
                            <p className="m-0">
                                On the free plan, Claude allows one custom connector. Claude
                                connects from Anthropic’s cloud, so the server address must be
                                public HTTPS on port 443. Anthropic warns that Claude can access and
                                perform actions within the services you connect.
                            </p>
                            <div className="flex flex-wrap gap-x-6">
                                <ArrowLink href={LINKS.claudeDocs.href} external small>
                                    {LINKS.claudeDocs.label}
                                </ArrowLink>
                                <ArrowLink href={LINKS.claudeHelp.href} external small>
                                    {LINKS.claudeHelp.label}
                                </ArrowLink>
                            </div>
                        </div>
                    ) : null}
                    <p className="howto-try m-0" data-try-question="">
                        <strong>Try a question:</strong> An example question will appear here once
                        tested against the live tools.
                    </p>
                </div>
            ))}
        </div>
    );
}
