"use client";

import Link from "next/link";
import {
    useCallback,
    useEffect,
    useId,
    useRef,
    useState,
    type FormEvent,
    type RefObject,
} from "react";
import { flushSync } from "react-dom";
import { Button, Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import { BrandMark } from "@/components/art/BrandMark";
import { Icon } from "@/components/art/Icon";
import { DisplayPanel } from "@/components/shell/DisplayPanel";
import { SiteFooter } from "@/components/shell/SiteFooter";
import { SkipLink } from "@/components/shell/SkipLink";
import { useIsPhone } from "@/components/shell/useIsPhone";
import { COPY, CONSENT, PAUSE_LINES, type PauseKind } from "@/lib/chat/copy";
import { takeHandover, type Handover } from "@/lib/chat/handover";
import { firstPause } from "@/lib/chat/pause";
import {
    makeReceipt,
    unconnectedChatService,
    type ChatService,
    type CheckCause,
    type CheckOutcome,
    type ConsentReceipt,
} from "@/lib/chat/service";
import { AreaPanel } from "./AreaPanel";
import { Thread, type AssistantTurn, type Turn } from "./Thread";
import { useIsDesktop } from "./useIsDesktop";

type Phase =
    | { name: "consent" }
    | { name: "checking" }
    | { name: "check-failed"; cause: Exclude<CheckCause, "unavailable"> }
    | { name: "paused"; kind: PauseKind }
    | { name: "open" };

/** Pauses after which nothing more can be sent in this chat (the rate limit only asks the visitor to wait). */
const BLOCKING: readonly PauseKind[] = ["unavailable", "monthly", "daily", "own", "turn"];
/** The bot check runs again before the 6th, 11th, 16th send and so on (WCHAT-120). */
const RECHECK_EVERY = 5;

const causeText = (cause: Exclude<CheckCause, "unavailable">): string =>
    cause === "timeout" ? COPY.tookTooLong : COPY.noCrypto;

/**
 * The chat page (decisions 0063, 0064; the "Sourced Split-Pane AI Workspace" review, FE-111): the forest topbar and the 14-day strip,
 * the consent card first (or the pause line in its place when the chat cannot run, WCHAT-123), then the conversation with its pinned composer, and the area result beside it from 1024 px (a labelled
 * region) or in a modal sheet below that. Everything lives in this tab's memory: nothing is written to cookies or browser storage,
 * and no postcode or question goes into an address (WCHAT-66, WCHAT-75). The server is reached only through `service`.
 */
export function ChatWorkspace({
    service = unconnectedChatService,
    displayPreview,
    initialHandover,
}: {
    service?: ChatService;
    displayPreview?: string;
    /** For tests; the page reads the in-memory hand-over itself. */
    initialHandover?: Handover | null;
}) {
    const [handover] = useState<Handover | null>(() =>
        initialHandover === undefined ? takeHandover() : initialHandover,
    );
    const view = handover?.view ?? null;
    const postcode = view?.postcode ?? null;

    // A service that is not connected cannot run a chat, so the page starts on the unavailable line (WCHAT-123, design section 3):
    // no consent card, no bot check and no receipt. The server render draws the same, so the page never flashes the card.
    const [phase, setPhase] = useState<Phase>(() =>
        service.connected ? { name: "consent" } : { name: "paused", kind: "unavailable" },
    );
    // Taps on "Agree and start chat" are ignored until the arrival check has answered (WCHAT-123: no check for a paused chat).
    const [arrived, setArrived] = useState(false);
    const [turns, setTurns] = useState<Turn[]>([]);
    const [draft, setDraft] = useState("");
    const [notice, setNotice] = useState<PauseKind | null>(null);
    const [recheckFailed, setRecheckFailed] = useState<Exclude<CheckCause, "unavailable"> | null>(
        null,
    );
    const [left, setLeft] = useState<number | null>(null);
    const [announcement, setAnnouncement] = useState("");
    const [checkStatus, setCheckStatus] = useState("");
    const [sheetOpen, setSheetOpen] = useState(false);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [printing, setPrinting] = useState<number | null>(null);

    const receipt = useRef<ConsentReceipt | null>(null);
    const sends = useRef(0);
    const nextId = useRef(1);
    const abort = useRef<AbortController | null>(null);
    const cardHeading = useRef<HTMLHeadingElement>(null);
    const pauseTitle = useRef<HTMLHeadingElement>(null);
    const composer = useRef<HTMLTextAreaElement>(null);
    const panelHeading = useRef<HTMLHeadingElement>(null);
    const sheetOpener = useRef<HTMLButtonElement | null>(null);
    const checking = useRef(false);
    // One request at a time: the lock is taken before the first await of a send and held until that request ends or is stopped
    // (Codex round 1). The ref stops a second Enter in the same moment; `pending` shows it (Send off). It holds the owning request's
    // token, so a stale request can never release a newer one's lock.
    const lock = useRef<symbol | null>(null);
    const [pending, setPending] = useState(false);

    const desktop = useIsDesktop();
    const phone = useIsPhone();
    const panelHeadingId = useId();
    const cardHeadingId = useId();
    const open = phase.name === "open";
    const streaming = turns.some((turn) => turn.role === "assistant" && turn.streaming);
    const hasAnswer = turns.some(
        (turn) =>
            turn.role === "assistant" && (turn.sentences.length > 0 || turn.widgets.length > 0),
    );
    const blocked = notice !== null && BLOCKING.includes(notice);
    const canSend = phase.name === "open" && !blocked;

    // Arriving: a pause that already applies shows in place of the card, with no check and no receipt (WCHAT-123). Otherwise focus
    // goes to the card's heading, so a screen reader reads it first (WCHAT-162).
    // A failed arrival check fails closed as unavailable (decision 0063).
    useEffect(() => {
        let live = true;
        cardHeading.current?.focus();
        // Promise.resolve().then also catches a service that throws at once instead of rejecting.
        Promise.resolve()
            .then(() => service.arrival())
            .catch((): PauseKind[] => ["unavailable"])
            .then((kinds) => {
                if (!live) return;
                const kind = firstPause(kinds);
                if (kind !== null) setPhase({ name: "paused", kind });
                setArrived(true);
            });
        return () => {
            live = false;
        };
    }, [service]);

    // When a pause replaces the card (on arrival or after the tap), focus goes to its title, so a keyboard user keeps their place
    // and a screen reader reads it (WCHAT-162, WCHAT-163).
    const pausedKind = phase.name === "paused" ? phase.kind : null;
    useEffect(() => {
        if (pausedKind !== null) pauseTitle.current?.focus();
    }, [pausedKind]);

    // The browser's own leave-page warning while the conversation has an answer (WCHAT-160).
    useEffect(() => {
        if (!hasAnswer) return;
        const warn = (event: BeforeUnloadEvent) => event.preventDefault();
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [hasAnswer]);

    // Print one answer's widget (WCHAT-89): mark its turn, let React draw the mark before the print dialog reads the page, then
    // clear it. `window.print()` returns when the dialog closes.
    function printTurn(turnId: number) {
        flushSync(() => setPrinting(turnId));
        window.print();
        setPrinting(null);
    }

    async function agree() {
        // One check and one receipt however many taps (WCHAT-114): the button stays focusable but ignores presses while checking.
        if (checking.current || !arrived) return;
        checking.current = true;
        setPhase({ name: "checking" });
        setCheckStatus(COPY.checking);
        // A check that throws fails closed as unavailable (decision 0063), and the button never stays on "Checking…".
        const outcome = await Promise.resolve()
            .then(() => service.check())
            .catch((): CheckOutcome => ({ ok: false, cause: "unavailable" }));
        // Nothing can change the phase while this check waits: taps are ignored while checking, New chat does nothing before the
        // chat is open, and the arrival check has already answered (`arrived`). So the outcome always belongs to this tap.
        checking.current = false;
        if (outcome.ok) {
            receipt.current = makeReceipt(new Date());
            setCheckStatus("");
            setPhase({ name: "open" });
            requestAnimationFrame(() => composer.current?.focus());
        } else if (outcome.cause === "unavailable") {
            // The pause card is an alert and announces itself; a status saying the same would read it twice.
            setCheckStatus("");
            setPhase({ name: "paused", kind: "unavailable" });
        } else {
            setCheckStatus(`${COPY.tryAgain}. ${causeText(outcome.cause)}`);
            setPhase({ name: "check-failed", cause: outcome.cause });
        }
    }

    const updateLast = useCallback((change: (turn: AssistantTurn) => AssistantTurn) => {
        setTurns((current) => {
            const last = current.at(-1);
            if (last?.role !== "assistant") return current;
            return [...current.slice(0, -1), change(last)];
        });
    }, []);

    /** Changes one answer by its id, so a request only ever touches its own answer (Codex round 1). */
    const updateAnswer = useCallback(
        (id: number, change: (turn: AssistantTurn) => AssistantTurn) => {
            setTurns((current) =>
                current.map((turn) =>
                    turn.id === id && turn.role === "assistant" ? change(turn) : turn,
                ),
            );
        },
        [],
    );

    function release() {
        lock.current = null;
        setPending(false);
    }

    /**
     * Sends one message. `replaces` (Retry) names the dropped answer and its question: they are swapped for the new ones only once
     * the server accepts the retry, so a failed re-check or a pause keeps them on screen (Codex round 1).
     */
    async function send(text: string, replaces: readonly number[] = []) {
        const message = text.trim();
        if (
            lock.current !== null ||
            !canSend ||
            message === "" ||
            receipt.current === null ||
            streaming
        )
            return;
        const token = Symbol("send");
        lock.current = token;
        setPending(true);
        try {
            await sendNow(text, message, replaces, token);
        } finally {
            // Only this request's own lock: Stop or New chat may already have released it for a newer one.
            if (lock.current === token) release();
        }
    }

    /**
     * The body of a send. Stop and New chat can take the lock away while it waits, so after every await it checks that its token
     * still owns the lock before applying anything or starting a stream (Codex round 2): a stale request then ends silently.
     */
    async function sendNow(
        submitted: string,
        message: string,
        replaces: readonly number[],
        token: symbol,
    ) {
        const owns = () => lock.current === token;
        if (receipt.current === null) return;
        setRecheckFailed(null);
        if (notice === "rate") setNotice(null);
        if (sends.current > 0 && sends.current % RECHECK_EVERY === 0) {
            const outcome = await Promise.resolve()
                .then(() => service.check())
                .catch((): CheckOutcome => ({ ok: false, cause: "unavailable" }));
            // Stopped or a new chat started while the check ran: drop the outcome, send nothing.
            if (!owns()) return;
            if (!outcome.ok) {
                // The message stays in the box and nothing is sent (WCHAT-121).
                if (outcome.cause === "unavailable") setNotice("unavailable");
                else setRecheckFailed(outcome.cause);
                return;
            }
        }
        const controller = new AbortController();
        abort.current = controller;
        const userTurn: Turn = { id: nextId.current++, role: "user", text: message };
        const answer: AssistantTurn = {
            id: nextId.current++,
            role: "assistant",
            sentences: [],
            widgets: [],
            loadingWidget: null,
            steps: [],
            guardStopped: false,
            dropped: false,
            streaming: true,
        };
        let accepted = false;
        const sentences: string[] = [];
        const accept = () => {
            if (accepted) return;
            accepted = true;
            sends.current += 1;
            // The box is the visitor's: it is cleared only if it still holds the text that was sent. Text typed or changed while
            // the reply was pending, or a draft left in the box when a suggested start was chosen, stays (Codex round 3).
            if (replaces.length === 0) {
                setDraft((current) => (current === submitted ? "" : current));
            }
            setTurns((current) => [
                ...current.filter((turn) => !replaces.includes(turn.id)),
                userTurn,
                answer,
            ]);
            setAnnouncement(COPY.writing);
        };
        try {
            for await (const event of service.send(
                { text: message, receipt: receipt.current, postcode },
                controller.signal,
            )) {
                // After each awaited event: a stopped or replaced request applies nothing more.
                if (controller.signal.aborted || !owns()) break;
                if (event.type === "paused") {
                    // A pause keeps the message in the box and counts nothing (WCHAT-127).
                    const kind = firstPause(event.kinds);
                    if (kind !== null) setNotice(kind);
                    if (accepted)
                        updateAnswer(answer.id, (turn) => ({ ...turn, streaming: false }));
                    break;
                }
                // A lone "done" adds no turn: an empty answer is never shown (WCHAT-62).
                if (event.type !== "done") accept();
                switch (event.type) {
                    case "sentence":
                        sentences.push(event.text);
                        updateAnswer(answer.id, (turn) => ({
                            ...turn,
                            sentences: [...turn.sentences, event.text],
                        }));
                        break;
                    case "widget-loading":
                        updateAnswer(answer.id, (turn) => ({ ...turn, loadingWidget: event.kind }));
                        break;
                    case "widget":
                        updateAnswer(answer.id, (turn) => ({
                            ...turn,
                            loadingWidget: null,
                            widgets: [...turn.widgets, event.widget],
                        }));
                        break;
                    case "steps":
                        updateAnswer(answer.id, (turn) => ({ ...turn, steps: event.steps }));
                        break;
                    case "guard-stopped":
                        updateAnswer(answer.id, (turn) => ({ ...turn, guardStopped: true }));
                        break;
                    case "dropped":
                        updateAnswer(answer.id, (turn) => ({ ...turn, dropped: true }));
                        break;
                    case "done":
                        setLeft(event.left);
                        if (event.left === 0) setNotice("own");
                        break;
                }
            }
        } catch {
            // Stopped by the visitor (or New chat): the abort ends the answer quietly, with no notice.
            if (controller.signal.aborted || !owns()) return;
            // Failed after the answer started: the part shown stays, marked as dropped with Retry (WCHAT-16). Failed before anything
            // was shown: the unavailable line, and the message stays in the box (WCHAT-28).
            if (accepted) updateAnswer(answer.id, (turn) => ({ ...turn, dropped: true }));
            else setNotice("unavailable");
        } finally {
            // Still the current request? A stopped or replaced one ends its own answer only, and announces nothing.
            const current = abort.current === controller;
            if (current) abort.current = null;
            if (accepted) {
                updateAnswer(answer.id, (turn) => ({
                    ...turn,
                    streaming: false,
                    loadingWidget: null,
                }));
                // The whole answer, announced once when it ends (WCHAT-62); never an empty one.
                if (current) setAnnouncement(sentences.join(" "));
            }
        }
    }

    function stop() {
        abort.current?.abort();
        // The stopped request is stale now: it may still finish in the background, but it no longer holds the lock.
        abort.current = null;
        release();
        updateLast((turn) => ({ ...turn, streaming: false, loadingWidget: null }));
        requestAnimationFrame(() => composer.current?.focus());
    }

    // Retry asks the dropped answer's own question again in its place: once the server accepts it, the new question and answer
    // replace the dropped ones; until then (or if it is refused) the dropped answer stays.
    // Retry shows only on the last answer (Thread), so a newer question is never replaced.
    function retry(answerId: number) {
        const at = turns.findIndex((turn) => turn.id === answerId);
        const question = turns[at - 1];
        if (at !== turns.length - 1 || question?.role !== "user") return;
        void send(question.text, [question.id, answerId]);
    }

    function startNewChat() {
        // Stops a streaming answer first (WCHAT-157); keeps the consent, the day's count and the area (WCHAT-155, WCHAT-156).
        abort.current?.abort();
        abort.current = null;
        release();
        setTurns([]);
        setDraft("");
        setRecheckFailed(null);
        setNotice((current) => (current === "turn" || current === "rate" ? null : current));
        setConfirmOpen(false);
        setAnnouncement("");
        requestAnimationFrame(() => composer.current?.focus());
    }

    function newChat() {
        // Nothing to start again before the chat is open (it stays visible but marked as not available, P3-7).
        if (!open) return;
        if (hasAnswer) setConfirmOpen(true);
        else startNewChat();
    }

    function openFullResult(button: HTMLButtonElement) {
        if (desktop) {
            panelHeading.current?.focus();
        } else {
            sheetOpener.current = button;
            setSheetOpen(true);
        }
    }

    function closeSheet() {
        setSheetOpen(false);
        // Focus goes back to the button that opened the sheet (WCHAT-05).
        requestAnimationFrame(() => sheetOpener.current?.focus());
    }

    function onSubmit(event: FormEvent) {
        event.preventDefault();
        void send(draft);
    }

    // No instruction in a paused chat: there is no button to tap (and none with JavaScript off).
    const placeholder =
        phase.name === "paused"
            ? ""
            : !open
              ? COPY.consentPlaceholder
              : phone || postcode === null
                ? COPY.phonePlaceholder
                : COPY.areaPlaceholder(postcode);

    const statusLine =
        left === null ? CONSENT.limits : left === 1 ? COPY.oneLeft : COPY.leftOf(left);

    const regionName = postcode === null ? "Area result" : `Area result for ${postcode}`;

    return (
        <div className="chat-app">
            <SkipLink />
            <header className="chat-topbar" data-print-hide>
                <div className="chat-topbar-row">
                    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                        <Link
                            href="/"
                            aria-label="Vestagraph home"
                            className="brand-link inline-flex min-h-11 items-center gap-2"
                        >
                            <span aria-hidden="true" className="brand-mark flex-none">
                                <BrandMark />
                            </span>
                            <span className="wordmark">vestagraph</span>
                        </Link>
                        <span className="chat-ai-badge">AI</span>
                        <span className="chat-ai-line">{COPY.aiLine}</span>
                    </div>
                    <div className="chat-topbar-actions">
                        {handover === null ? null : (
                            <button
                                type="button"
                                className="btn-quiet chat-back"
                                onClick={() => window.history.back()}
                            >
                                <span aria-hidden="true">←</span> {COPY.backToResult}
                            </button>
                        )}
                        <DisplayPanel preview={displayPreview} />
                        <button
                            type="button"
                            className="btn-quiet"
                            aria-disabled={open ? undefined : true}
                            onClick={newChat}
                        >
                            <span aria-hidden="true">+</span> {COPY.newChat}
                        </button>
                    </div>
                </div>
            </header>
            <p className="chat-strip m-0" data-print-hide>
                {COPY.disclaimer}{" "}
                <a
                    href="/privacy"
                    target="_blank"
                    rel="noopener"
                    aria-label={COPY.privacyLinkName}
                    className="chat-strip-link"
                >
                    {COPY.privacyLink}
                </a>
            </p>
            <div className="chat-body">
                <main id="main" tabIndex={-1} className="chat-main outline-none">
                    <h1 className="sr-only">Ask about an area in the chat</h1>
                    <noscript>
                        {/* Without scripts the card and the box can do nothing, so only the notice shows (WCHAT-118); the pause card's own
                            link back is hidden too, so "Back to the area check" shows once (visual review P3-4). */}
                        <style>{".chat-consent,.chat-dock,.chat-pause-back{display:none}"}</style>
                        <p className="chat-notice">
                            {COPY.needsJavaScript}.{" "}
                            <a href="/area" className="text-link">
                                {COPY.backToCheck}
                            </a>
                        </p>
                    </noscript>
                    {view === null ? null : (
                        <div className="chat-context" data-print-hide>
                            <div className="flex flex-col">
                                <span className="font-display font-semibold">{view.postcode}</span>
                                {view.sample ? (
                                    <span className="text-secondary text-sm">
                                        {COPY.sampleTown}
                                    </span>
                                ) : null}
                            </div>
                            <button
                                type="button"
                                className="btn-quiet"
                                onClick={(event) => openFullResult(event.currentTarget)}
                            >
                                <Icon name="document" size={16} />
                                {COPY.openFullResult}
                            </button>
                        </div>
                    )}
                    <div className="chat-scroll">
                        {phase.name === "paused" ? (
                            <PauseCard
                                kind={phase.kind}
                                titleRef={pauseTitle}
                                inDevelopment={!service.connected}
                            />
                        ) : phase.name === "open" ? (
                            <section aria-label={COPY.conversation}>
                                <Thread
                                    turns={turns}
                                    printing={printing}
                                    actions={{
                                        onOpenFullResult: openFullResult,
                                        onCompare: (from) => {
                                            setDraft(`Compare ${from} with `);
                                            requestAnimationFrame(() => composer.current?.focus());
                                        },
                                        onPrint: printTurn,
                                        onRetry: retry,
                                    }}
                                />
                            </section>
                        ) : (
                            <section
                                className="chat-card chat-consent"
                                aria-labelledby={cardHeadingId}
                            >
                                <h2
                                    id={cardHeadingId}
                                    ref={cardHeading}
                                    tabIndex={-1}
                                    className="flex items-center gap-3 outline-none"
                                >
                                    <span className="chat-ai-badge">AI</span>
                                    <span className="chat-card-title">
                                        {postcode === null
                                            ? CONSENT.titleNoArea
                                            : CONSENT.title(postcode)}
                                    </span>
                                </h2>
                                <p>{CONSENT.answers}</p>
                                <p>{CONSENT.messages}</p>
                                <p>
                                    {CONSENT.withdrawBefore}
                                    <a
                                        href={`mailto:${CONSENT.email}`}
                                        className="font-semibold text-(--color-text-primary)"
                                    >
                                        {CONSENT.email}
                                    </a>
                                    {CONSENT.withdrawAfter}
                                    <a
                                        href="/privacy"
                                        target="_blank"
                                        rel="noopener"
                                        aria-label={COPY.privacyLinkName}
                                        className="text-link underline"
                                    >
                                        {COPY.privacyLink}
                                    </a>
                                </p>
                                <p className="chat-limits">{CONSENT.limits}</p>
                                <div className="flex flex-wrap items-center gap-3">
                                    <button
                                        type="button"
                                        className="btn-primary"
                                        aria-disabled={
                                            phase.name === "checking" || !arrived ? true : undefined
                                        }
                                        onClick={() => void agree()}
                                    >
                                        {phase.name === "checking"
                                            ? COPY.checking
                                            : phase.name === "check-failed"
                                              ? COPY.tryAgain
                                              : COPY.agree}
                                    </button>
                                    {phase.name === "check-failed" ? (
                                        <span className="text-secondary">
                                            {causeText(phase.cause)}
                                        </span>
                                    ) : null}
                                </div>
                            </section>
                        )}
                        <span role="status" className="sr-only">
                            {checkStatus}
                        </span>
                    </div>
                    <div
                        className="chat-dock"
                        data-print-hide
                        data-pinned={phase.name === "open" ? "" : undefined}
                    >
                        {notice !== null && phase.name === "open" ? (
                            <Notice kind={notice} onNewChat={startNewChat} />
                        ) : null}
                        {recheckFailed === null ? null : (
                            <div
                                className="chat-notice flex flex-wrap items-center gap-3"
                                role="alert"
                            >
                                <p className="m-0">{causeText(recheckFailed)}</p>
                                <button
                                    type="button"
                                    className="btn-quiet"
                                    onClick={() => void send(draft)}
                                >
                                    {COPY.tryAgain}
                                </button>
                            </div>
                        )}
                        {turns.length === 0 && phase.name !== "paused" ? (
                            <ul role="list" className="chat-starts m-0 list-none p-0">
                                {COPY.starts.map((start) => (
                                    <li key={start}>
                                        <button
                                            type="button"
                                            className="chat-chip"
                                            disabled={!canSend}
                                            onClick={() => void send(start)}
                                        >
                                            {start}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        ) : null}
                        <form className="chat-composer" onSubmit={onSubmit}>
                            <label htmlFor="chat-message" className="sr-only">
                                {COPY.message}
                            </label>
                            <textarea
                                id="chat-message"
                                ref={composer}
                                rows={1}
                                value={draft}
                                disabled={!canSend}
                                placeholder={placeholder}
                                onChange={(event) => setDraft(event.target.value)}
                                onKeyDown={(event) => {
                                    if (event.key === "Enter" && !event.shiftKey) {
                                        event.preventDefault();
                                        void send(draft);
                                    }
                                }}
                            />
                            {streaming ? (
                                <button type="button" className="btn-primary" onClick={stop}>
                                    {COPY.stop}
                                </button>
                            ) : (
                                <button
                                    type="submit"
                                    className="btn-primary"
                                    disabled={!canSend || pending}
                                >
                                    {COPY.send}
                                </button>
                            )}
                        </form>
                        <div className="chat-status">
                            <span>{phase.name === "open" ? statusLine : COPY.tabOnly}</span>
                            <span>{COPY.noHistory}</span>
                        </div>
                        <span aria-live="polite" className="sr-only" data-chat-announcer>
                            {announcement}
                        </span>
                    </div>
                </main>
                <aside aria-label={regionName} className="chat-side" data-print-hide>
                    <AreaPanel
                        view={view}
                        headingRef={desktop ? panelHeading : undefined}
                        headingId={panelHeadingId}
                    />
                </aside>
            </div>
            <div className="chat-foot" data-print-hide>
                <div className="shell-bar">
                    <Link
                        href="/"
                        className="text-link inline-flex min-h-11 items-center font-medium"
                    >
                        ← Back to Vestagraph
                    </Link>
                </div>
                <SiteFooter />
            </div>
            <ModalOverlay
                isOpen={sheetOpen}
                onOpenChange={(open) => (open ? setSheetOpen(true) : closeSheet())}
                isDismissable
                className="fixed inset-0 z-50 flex items-end justify-center bg-(--color-surface-overlay)"
            >
                <Modal className="chat-sheet">
                    <Dialog aria-label={regionName} className="flex flex-col gap-3 outline-none">
                        <div className="flex justify-end">
                            <Button
                                aria-label="Close"
                                onPress={closeSheet}
                                className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full border-0 bg-(--color-bg-tertiary) text-(--color-text-primary)"
                            >
                                <Icon name="close" size={16} />
                            </Button>
                        </div>
                        <AreaPanel view={view} headingId={`${panelHeadingId}-sheet`} />
                    </Dialog>
                </Modal>
            </ModalOverlay>
            <ModalOverlay
                isOpen={confirmOpen}
                onOpenChange={setConfirmOpen}
                isDismissable
                className="fixed inset-0 z-50 flex items-center justify-center bg-(--color-surface-overlay) p-4"
            >
                <Modal className="surface-card w-full max-w-md p-5">
                    <Dialog role="alertdialog" className="flex flex-col gap-4 outline-none">
                        <Heading slot="title" className="type-subsection m-0">
                            {COPY.newChatQuestion}
                        </Heading>
                        <div className="flex flex-wrap gap-3">
                            <Button className="btn-primary" onPress={startNewChat}>
                                {COPY.startNewChat}
                            </Button>
                            <Button className="btn-quiet" onPress={() => setConfirmOpen(false)}>
                                {COPY.cancel}
                            </Button>
                        </div>
                    </Dialog>
                </Modal>
            </ModalOverlay>
        </div>
    );
}

/**
 * The line shown in place of the consent card when the chat cannot open (WCHAT-27, WCHAT-123, WCHAT-126), with the way back. Its
 * title takes focus when it appears, which is how a screen reader hears it (once). While the chat's server is not built it carries the "In development" mark.
 */
function PauseCard({
    kind,
    titleRef,
    inDevelopment,
}: {
    kind: PauseKind;
    titleRef: RefObject<HTMLHeadingElement | null>;
    inDevelopment: boolean;
}) {
    const titleId = useId();
    return (
        // A named region, not a live region: its title takes focus when it appears, which a screen reader reads once. An alert role
        // as well would announce it twice (visual review P3-3).
        <section className="chat-card" aria-labelledby={titleId} data-chat-pause={kind}>
            <h2
                id={titleId}
                ref={titleRef}
                tabIndex={-1}
                className="chat-card-title m-0 outline-none"
            >
                {PAUSE_LINES[kind]}
            </h2>
            {inDevelopment ? (
                <p className="m-0">
                    <span className="land-pill text-secondary">{COPY.inDevelopment}</span>
                </p>
            ) : null}
            {kind === "unavailable" ? <p className="m-0">{COPY.stillWorks}</p> : null}
            <Link href="/area" className="btn-quiet chat-pause-back self-start">
                {COPY.backToCheck}
            </Link>
        </section>
    );
}

/** A pause or limit line above the composer: its words and one action (WCHAT-91). */
function Notice({ kind, onNewChat }: { kind: PauseKind; onNewChat: () => void }) {
    return (
        <div
            className="chat-notice flex flex-wrap items-center gap-3"
            role={kind === "unavailable" ? "alert" : "status"}
        >
            <p className="m-0">{PAUSE_LINES[kind]}</p>
            {kind === "turn" ? (
                <button type="button" className="btn-quiet" onClick={onNewChat}>
                    {COPY.newChat}
                </button>
            ) : kind ===
              "rate" ? null /* No action yet: WCHAT-91 asks for one; the server task decides it (review P3-8). */ : (
                <Link href="/area" className="btn-quiet">
                    {COPY.backToCheck}
                </Link>
            )}
        </div>
    );
}
