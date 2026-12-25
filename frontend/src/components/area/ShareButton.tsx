"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/art/Icon";
import { shareUrl } from "@/lib/area/fragment";

// The share sheet's title: it never holds the postcode (copy-review item 6; SHARE-05). The link carries the postcode after "#" only.
const SHARE_TITLE = "A postcode result on Vestagraph";
const COPIED_FOR_MS = 3000;

type ShareState = "idle" | "copied" | "failed";

/**
 * Share (SHARE-01 to SHARE-05, ShareStates board). A device with a share sheet opens it with the link (a cancelled sheet shows
 * nothing); otherwise the link is copied and the control says "Link copied" in a polite live region for about 3 s, with its width
 * fixed so nothing moves. A refused copy shows the link in a selected, read-only field. The link holds the postcode after "#" and no
 * topic or other setting, and nothing is stored or logged to make it.
 */
export function ShareButton({
    postcode,
    failureSlot,
    tone = "page",
}: {
    postcode: string;
    /** Where a refused copy is drawn (the header's full-width line); inline under the button when there is none. */
    failureSlot?: HTMLElement | null;
    /** "forest": the mint action on the Forest Atlas header (v3, #585); "page": the quiet outlined control. */
    tone?: "page" | "forest";
}) {
    const [state, setState] = useState<ShareState>("idle");
    const [link, setLink] = useState("");
    const fieldRef = useRef<HTMLInputElement>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    useEffect(() => () => clearTimeout(timer.current), []);
    useEffect(() => {
        if (state === "failed") fieldRef.current?.select();
    }, [state]);

    async function share() {
        const url = shareUrl(window.location.origin, postcode);
        setLink(url);
        clearTimeout(timer.current);
        if (typeof navigator.share === "function") {
            try {
                await navigator.share({ title: SHARE_TITLE, url });
                return;
            } catch (error) {
                // Closing the share sheet is not a failure: show nothing.
                if (error instanceof Error && error.name === "AbortError") return;
                // Any other failure of the sheet falls back to copying.
            }
        }
        try {
            await navigator.clipboard.writeText(url);
            setState("copied");
            timer.current = setTimeout(() => setState("idle"), COPIED_FOR_MS);
        } catch {
            setState("failed");
        }
    }

    const message = (
        <p className="m-0 flex items-start gap-2 text-sm">
            <Icon name="info" size={18} />
            <span>Couldn&apos;t copy. Here&apos;s the link to copy yourself</span>
        </p>
    );
    const field = (
        <label className="flex w-full flex-col gap-1 text-sm font-medium">
            Link
            <input
                ref={fieldRef}
                readOnly
                value={link}
                className="field min-h-11 text-sm"
                onFocus={(e) => e.currentTarget.select()}
            />
        </label>
    );
    // The refused copy: the message and the link in a field, in the error colours (ShareStates, state 4).
    const failure = (
        <div
            data-share-error=""
            className="flex w-full flex-col gap-2 rounded-(--border-radius-md) border border-(--color-status-error) bg-(--color-status-error-bg) p-3"
        >
            {message}
            {failureSlot ? field : null}
        </div>
    );

    return (
        <div className="flex flex-col items-end gap-2">
            <button
                type="button"
                onClick={() => void share()}
                data-share-tone={tone}
                className={`btn-quiet min-w-[min(8rem,40vw)] flex-none border-[1.5px] border-(--color-accent-primary) px-4 text-base font-semibold ${tone === "forest" ? "atlas-share" : state === "copied" ? "bg-(--color-status-success-bg)" : ""}`}
            >
                <Icon name={state === "copied" ? "check" : "upload"} size={18} />
                {state === "copied" ? "Link copied" : "Share"}
            </button>
            {/* Always on the page, so a screen reader announces what appears in it: "Link copied" or why the copy failed. */}
            {failureSlot ? (
                <span role="status" className="sr-only">
                    {state === "copied" ? "Link copied" : ""}
                </span>
            ) : (
                <div role="status" className={state === "failed" ? "w-full" : "sr-only"}>
                    {state === "copied" ? "Link copied" : null}
                    {state === "failed" ? failure : null}
                </div>
            )}
            {state === "failed" ? (failureSlot ? createPortal(failure, failureSlot) : field) : null}
        </div>
    );
}
