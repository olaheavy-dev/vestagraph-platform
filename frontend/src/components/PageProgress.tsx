"use client";

import "@/styles/loader.css";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
    NAVIGATION_START_EVENT,
    type NavigationStartDetail,
    type NavigationType,
} from "@/lib/page-progress-event";

/**
 * The page loader (FE-121 (2), FE-119): a slim progress hairline at the top of the window while the App Router moves to another page
 * of the site, with "Loading the page…" read out politely. It is the approved recovery-screens review's "hairline progress bar"
 * (docs/reviews/2026-12-13-recovery-screens-review.md, Screen 3), moved from the dropped loading header's bottom edge to the top of the
 * window, in the roofline loader's colours.
 *
 * Why not `loading.tsx`: it wraps each page in a Suspense boundary, so Next.js sends the loader first and the page in a hidden block
 * that only JavaScript swaps in; with JavaScript off, visitors saw only the loader (FE-119's amendment; ENERGY-58 and LAND-22). This
 * component never touches the server HTML: it renders nothing on the server and in the first client render, and only adds its
 * (empty) live region after hydration. Without JavaScript it does not exist, and every page is in the first HTML as before.
 *
 * The start comes from Next.js's own hook, `onRouterTransitionStart` in `instrumentation-client.ts`
 * (https://nextjs.org/docs/app/api-reference/file-conventions/instrumentation-client), which sends NAVIGATION_START_EVENT. Next.js
 * calls it only for a move it really makes, so a click that a handler cancelled never starts the bar, and back and forward count too.
 * (`useLinkStatus` reports only the one `Link` it sits inside.) The end: for a push or replace, the address changes ("after history
 * updates", as `useLinkStatus` has it, which also covers a redirect); for back and forward, whose address changes before the move,
 * the shown page's path changes. Also on `pageshow` from the back-forward cache, and after PROGRESS_GIVE_UP_MS in any case.
 *
 * It shows only when a move takes longer than PROGRESS_DELAY_MS, so a quick move (most are prefetched) never flashes it. The roofline
 * loader (VestagraphLoader) stays for real lookups (#625).
 */
export const PROGRESS_DELAY_MS = 300;
export const PROGRESS_GIVE_UP_MS = 20_000;
const CHECK_EVERY_MS = 100;

/**
 * Whether a router move to `url` goes to another page: not one that changes only the fragment (the browser scrolls, no page loads).
 * `here` is the address now. For back and forward the address has already changed, so the page still shown (`shownPathname`) is
 * compared instead; a back or forward that changes only the query is not counted, as there is no way to see it end.
 */
export function movesToAnotherPage(
    url: string,
    navigationType: NavigationType,
    here: URL,
    shownPathname: string,
): boolean {
    const to = new URL(url, here);
    if (to.origin !== here.origin) return false;
    if (navigationType === "traverse") return to.pathname !== shownPathname;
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
    const pathname = usePathname();
    const [showing, setShowing] = useState(false);
    const shown = useRef(pathname);
    const finishRef = useRef<() => void>(() => {});

    // The shown page changed: any move under way has arrived (the only end a back or forward move has).
    useEffect(() => {
        if (shown.current !== pathname) {
            shown.current = pathname;
            finishRef.current();
        }
    }, [pathname]);

    useEffect(() => {
        let startedAt: string | null = null;
        const timers: ReturnType<typeof setTimeout>[] = [];
        let check: ReturnType<typeof setInterval> | undefined;

        const clear = () => {
            for (const timer of timers.splice(0)) clearTimeout(timer);
            clearInterval(check);
            check = undefined;
        };
        const finish = () => {
            startedAt = null;
            clear();
            setShowing(false);
        };
        finishRef.current = finish;

        // Next.js sends this inside its own transition, so nothing here sets state at once: a state change made now would wait for
        // the move itself. The timers set it later, outside the transition. A second move during a slow one restarts the timers and
        // leaves the bar as it is.
        const onStart = (event: Event) => {
            const { url, navigationType } = (event as CustomEvent<NavigationStartDetail>).detail;
            if (
                !movesToAnotherPage(
                    url,
                    navigationType,
                    new URL(window.location.href),
                    shown.current,
                )
            )
                return;
            clear();
            startedAt = window.location.href;
            timers.push(setTimeout(() => setShowing(true), PROGRESS_DELAY_MS));
            timers.push(setTimeout(finish, PROGRESS_GIVE_UP_MS));
            if (navigationType !== "traverse") {
                check = setInterval(() => {
                    if (window.location.href !== startedAt) finish();
                }, CHECK_EVERY_MS);
            }
        };

        // The back-forward cache can bring back this page as it was when it was left, bar and all.
        const onPageShow = () => {
            if (startedAt !== null) finish();
        };

        window.addEventListener(NAVIGATION_START_EVENT, onStart);
        window.addEventListener("pageshow", onPageShow);
        return () => {
            window.removeEventListener(NAVIGATION_START_EVENT, onStart);
            window.removeEventListener("pageshow", onPageShow);
            clear();
            finishRef.current = () => {};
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
