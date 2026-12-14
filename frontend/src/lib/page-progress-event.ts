/**
 * The event `instrumentation-client.ts` sends on `window` when the App Router starts a move to another address, and PageProgress
 * listens for (FE-121 (2)). Its own small module, so the instrumentation file imports no component or stylesheet.
 */
export const NAVIGATION_START_EVENT = "vg:navigation-start";

export type NavigationType = "push" | "replace" | "traverse";

export type NavigationStartDetail = { url: string; navigationType: NavigationType };
