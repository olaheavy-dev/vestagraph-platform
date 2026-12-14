"use client";

import { useEffect, useState } from "react";
import { BrandMark } from "@/components/art/BrandMark";
import { SkipLink } from "@/components/shell/SkipLink";
import "@/styles/recovery.css";

/**
 * What error.tsx and global-error.tsx show. Never the error's message: from a Server Component it
 * is a generic one anyway, and from a Client Component it may hold anything. The digest is the id
 * the server logged the real error under, so a user can quote it.
 *
 * The Recovery Stage (#608; docs/reviews/2026-12-13-recovery-screens-review.md, Screen 2). Self-contained on purpose: no SiteShell, no
 * header with its Display panel, no context provider and no next/link, so global-error.tsx can show it when the root layout itself
 * threw. Its own brand bar and links are plain anchors, which load the page afresh.
 */
export function ErrorMessage({ error, retry }: { error: unknown; retry: () => void }) {
    const digest =
        error instanceof Error && "digest" in error && typeof error.digest === "string"
            ? error.digest
            : undefined;
    return (
        <div className="rec-page rec-error flex min-h-dvh flex-col">
            <SkipLink />
            <header className="rec-bar">
                <div className="rec-wrap rec-bar-inner">
                    {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full load of the home page starts afresh, and needs no router (global-error) */}
                    <a href="/" aria-label="Vestagraph home" className="rec-brand">
                        <span aria-hidden="true" className="rec-brand-mark">
                            <BrandMark />
                        </span>
                        <span className="rec-wordmark">vestagraph</span>
                    </a>
                </div>
            </header>
            <main id="main" tabIndex={-1} className="rec-error-main outline-none">
                <div className="rec-wrap">
                    <div className="rec-stage">
                        <div className="rec-stage-copy">
                            <p className="rec-pill">Unexpected error</p>
                            <h1 className="rec-h1 rec-h1-ink">
                                <span className="rec-hearth">Something went wrong</span>
                            </h1>
                            <p className="rec-stage-lead">
                                This page couldn&apos;t be shown. Try again; if it keeps happening,
                                tell us what you were doing
                                {digest ? " and quote the reference below" : ""}.
                            </p>
                            {digest ? <Reference digest={digest} /> : null}
                            <div className="rec-actions">
                                <button type="button" onClick={() => retry()} className="rec-retry">
                                    <RetryIcon />
                                    Try again
                                </button>
                                {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- as the brand link: a full load, no router */}
                                <a href="/" className="rec-home-link">
                                    Go to the home page <span aria-hidden="true">→</span>
                                </a>
                            </div>
                        </div>
                        <div className="rec-stage-art">
                            {/* eslint-disable-next-line @next/next/no-img-element -- a fixed, pre-sized file in public/, as the landing's illustrations */}
                            <img
                                src="/images/error-blueprint.webp"
                                alt=""
                                width={603}
                                height={750}
                                decoding="async"
                            />
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}

/** How long the button says "Copied ✓" before it goes back to "Copy reference". */
export const COPIED_RESET_MS = 2500;

/**
 * The server's reference in a mono box, with a button that copies it. The result is said in a polite status line. The line is emptied
 * before each try, so a second copy is announced again, and the button goes back to "Copy reference" after a moment, so its name is
 * never a stale "Copied".
 */
function Reference({ digest }: { digest: string }) {
    const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
    useEffect(() => {
        if (copy !== "copied") return;
        const timer = setTimeout(() => setCopy("idle"), COPIED_RESET_MS);
        return () => clearTimeout(timer);
    }, [copy]);
    const onCopy = async () => {
        setCopy("idle");
        try {
            await navigator.clipboard.writeText(digest);
            setCopy("copied");
        } catch {
            setCopy("failed");
        }
    };
    return (
        <div className="rec-ref">
            <p className="rec-ref-text">
                Reference: <code className="rec-ref-code">{digest}</code>
            </p>
            <button type="button" onClick={() => void onCopy()} className="rec-copy">
                <CopyIcon />
                {copy === "copied" ? "Copied ✓" : "Copy reference"}
            </button>
            <p role="status" className="rec-ref-status">
                {copy === "copied"
                    ? "Reference copied."
                    : copy === "failed"
                      ? "Copying didn’t work. Select the reference to copy it."
                      : ""}
            </p>
        </div>
    );
}

function RetryIcon() {
    return (
        <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M19 12a7 7 0 1 1-2.05-4.95" />
            <path d="M19 4v4h-4" />
        </svg>
    );
}

function CopyIcon() {
    return (
        <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <rect x="9" y="9" width="11" height="11" rx="2" />
            <path d="M5 15V6a2 2 0 0 1 2-2h8" />
        </svg>
    );
}
