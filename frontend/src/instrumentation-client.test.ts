import { onRouterTransitionStart } from "./instrumentation-client";
import { NAVIGATION_START_EVENT, type NavigationStartDetail } from "@/lib/page-progress-event";

describe("onRouterTransitionStart (FE-121 (2))", () => {
    it("tells PageProgress where the router is going and how", () => {
        const seen: NavigationStartDetail[] = [];
        const listener = (event: Event) =>
            seen.push((event as CustomEvent<NavigationStartDetail>).detail);
        window.addEventListener(NAVIGATION_START_EVENT, listener);
        onRouterTransitionStart("/privacy", "push");
        onRouterTransitionStart("/", "traverse");
        window.removeEventListener(NAVIGATION_START_EVENT, listener);
        expect(seen).toEqual([
            { url: "/privacy", navigationType: "push" },
            { url: "/", navigationType: "traverse" },
        ]);
    });
});
