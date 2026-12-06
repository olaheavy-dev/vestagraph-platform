"use client";

import { useEffect, useRef, useState } from "react";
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
export function ShareButton({ postcode }: { postcode: string }) {
    const [state, setState] = useState<ShareState>("idle");
    const [link, setLink] = useState("");
    const field = useRef<HTMLInputElement>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    useEffect(() => () => clearTimeout(timer.current), []);
    useEffect(() => {
        if (state === "failed") field.current?.select();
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

    return (
        <div className="flex flex-col items-end gap-2">
            <button
                type="button"
                onClick={() => void share()}
                className="btn-quiet min-w-32 flex-none border-[1.5px] border-(--color-accent-primary) px-4 text-base font-semibold"
            >
                {state === "copied" ? "Link copied" : "Share"}
            </button>
            {/* Always on the page, so a screen reader announces what appears in it: "Link copied" or why the copy failed. */}
            <div role="status" className={state === "failed" ? "w-full" : "sr-only"}>
                {state === "copied" ? "Link copied" : null}
                {state === "failed" ? (
                    <p className="m-0 text-sm">
                        Couldn&apos;t copy. Here&apos;s the link to copy yourself
                    </p>
                ) : null}
            </div>
            {state === "failed" ? (
                <div className="flex w-full flex-col gap-1">
                    <label className="flex flex-col gap-1 text-sm font-medium">
                        Link
                        <input
                            ref={field}
                            readOnly
                            value={link}
                            className="field min-h-11 text-sm"
                            onFocus={(e) => e.currentTarget.select()}
                        />
                    </label>
                </div>
            ) : null}
        </div>
    );
}
