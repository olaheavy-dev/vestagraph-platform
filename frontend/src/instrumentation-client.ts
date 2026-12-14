import {
    NAVIGATION_START_EVENT,
    type NavigationStartDetail,
    type NavigationType,
} from "@/lib/page-progress-event";

// Runs in the browser before hydration (https://nextjs.org/docs/app/api-reference/file-conventions/instrumentation-client). Its one
// job: tell PageProgress (the page loader, FE-121 (2)) that the App Router has started a move. Next.js calls this hook only for a move it
// really makes: after a link's own click handler and `onNavigate`, so a cancelled click never starts the bar, and also for back and
// forward ("traverse"). Nothing is recorded or sent anywhere.
export function onRouterTransitionStart(url: string, navigationType: NavigationType) {
    window.dispatchEvent(
        new CustomEvent<NavigationStartDetail>(NAVIGATION_START_EVENT, {
            detail: { url, navigationType },
        }),
    );
}
