"use client";

import "@/styles/loader.css";
import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * The page loader (FE-121 (2), FE-119): a slim progress hairline at the top of the window while a link takes the visitor to another
 * page of the site, with "Loading the page…" read out politely. It is the approved recovery-screens review's "hairline progress bar"
 * (docs/reviews/2026-12-13-recovery-screens-review.md, Screen 3), without the review's `loading.tsx`.
 *
 * Why not `loading.tsx`: it wraps each page in a Suspense boundary, so Next.js sends the loader first and the page in a hidden block
 * that only JavaScript swaps in; with JavaScript off, visitors saw only the loader (FE-119's amendment; ENERGY-58 and LAND-22). This
 * component never touches the server HTML: it renders nothing on the server and in the first client render, and only adds its
 * (empty) live region after hydration. Without JavaScript it does not exist, and every page is in the first HTML as before.
 *
 * Why not `useLinkStatus` (https://nextjs.org/docs/app/api-reference/functions/use-link-status): it reports the one `Link` it sits
 * inside, so a site-wide bar would need a wrapper around every link. Instead one listener sees clicks on links to another page of
 * this site and ends at the same moment `useLinkStatus` does, when the address changes ("after history updates").
 *
 * It shows only when a move takes longer than PROGRESS_DELAY_MS, so a quick move (most are prefetched) never flashes it, and it gives
 * up after PROGRESS_GIVE_UP_MS, so a move that something cancelled never leaves it behind. The roofline loader (VestagraphLoader)
 * stays for real lookups (#625).
 */
export const PROGRESS_DELAY_MS = 300;
export const PROGRESS_GIVE_UP_MS = 20_000;
const CHECK_EVERY_MS = 100;

/** Whether this click on this link starts a move to another page of this site, as Next.js's `Link` would make it. */
export function startsNavigation(event: MouseEvent, anchor: HTMLAnchorElement, here: URL): boolean {
    if (event.defaultPrevented || event.button !== 0) return false;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
    const target = anchor.getAttribute("target");
    if ((target !== null && target !== "" && target !== "_self") || anchor.hasAttribute("download"))
        return false;
    const to = new URL(anchor.href, here);
    if (to.origin !== here.origin) return false;
    // Only the fragment differs (or nothing does): the browser scrolls, no page loads.
    return to.pathname !== here.pathname || to.search !== here.search;
}

// True only once React runs in the browser after hydration, so the server HTML and the first client render are both empty.
const noSubscription = () => () => {};
const useHydrated = () =>
    useSyncExternalStore(
        noSubscription,
        () => true,
        () => false,
    );

export function PageProgress() {
    const hydrated = useHydrated();
    const [showing, setShowing] = useState(false);

    useEffect(() => {
        let startedAt: string | null = null;
        const timers: ReturnType<typeof setTimeout>[] = [];
        let check: ReturnType<typeof setInterval> | undefined;

        const finish = () => {
            startedAt = null;
            for (const timer of timers.splice(0)) clearTimeout(timer);
            clearInterval(check);
            setShowing(false);
        };

        const onClick = (event: MouseEvent) => {
            const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
            if (!(anchor instanceof HTMLAnchorElement)) return;
            if (!startsNavigation(event, anchor, new URL(window.location.href))) return;
            finish();
            startedAt = window.location.href;
            timers.push(setTimeout(() => setShowing(true), PROGRESS_DELAY_MS));
            timers.push(setTimeout(finish, PROGRESS_GIVE_UP_MS));
            check = setInterval(() => {
                if (window.location.href !== startedAt) finish();
            }, CHECK_EVERY_MS);
        };

        // The back-forward cache can bring back this page as it was when it was left, bar and all.
        const onPageShow = () => {
            if (startedAt !== null) finish();
        };

        // The capture phase sees the click before Next.js's Link handles it.
        document.addEventListener("click", onClick, { capture: true });
        window.addEventListener("pageshow", onPageShow);
        return () => {
            document.removeEventListener("click", onClick, { capture: true });
            window.removeEventListener("pageshow", onPageShow);
            finish();
        };
    }, []);

    if (!hydrated) return null;
    return (
        <>
            {showing ? (
                <div className="vg-progress" aria-hidden="true">
                    <div className="vg-progress-bar" />
                </div>
            ) : null}
            <div role="status" aria-live="polite" className="sr-only">
                {showing ? "Loading the page…" : ""}
            </div>
        </>
    );
}
