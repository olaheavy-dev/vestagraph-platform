import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";

import { onRouterTransitionStart } from "@/instrumentation-client";
import type { NavigationType } from "@/lib/page-progress-event";
import {
    movesToAnotherPage,
    PageProgress,
    PROGRESS_DELAY_MS,
    PROGRESS_GIVE_UP_MS,
} from "./PageProgress";

const path = vi.hoisted(() => ({ current: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => path.current }));

const css = readFileSync(join(__dirname, "../styles/loader.css"), "utf8");
const here = () => new URL(window.location.href);
const bar = () => document.querySelector(".vg-progress");

// What Next.js does when the router starts a move: call the instrumentation hook (which sends the event PageProgress listens for).
const start = (url: string, type: NavigationType = "push") =>
    act(() => onRouterTransitionStart(url, type));
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

beforeEach(() => {
    path.current = "/";
    window.history.replaceState(null, "", "/");
});

afterEach(() => {
    vi.useRealTimers();
});

describe("movesToAnotherPage (FE-121 (2))", () => {
    it.each<[string, string, NavigationType, boolean]>([
        ["another page", "/how-it-works", "push", true],
        ["another page, replacing", "/how-it-works", "replace", true],
        ["the same page with another query", "/?from=menu", "push", true],
        ["the same page", "/", "push", false],
        ["a fragment on the same page", "/#main", "push", false],
        ["another site", "https://example.org/", "push", false],
        ["an email link", "mailto:someone@example.org", "push", false],
    ])("%s: %s", (_name, url, type, expected) => {
        expect(movesToAnotherPage(url, type, here(), "/")).toBe(expected);
    });

    it("compares back and forward with the page still shown, as the address has already changed", () => {
        window.history.replaceState(null, "", "/privacy");
        expect(movesToAnotherPage("/privacy", "traverse", here(), "/")).toBe(true);
        expect(movesToAnotherPage("/privacy?x=1", "traverse", here(), "/privacy")).toBe(false);
    });
});

describe("PageProgress (FE-121 (2), FE-119)", () => {
    it("renders nothing on the server, so no page's HTML carries a loader (FE-119's amendment)", () => {
        expect(renderToString(<PageProgress />)).toBe("");
    });

    it("waits quietly, with an empty polite status, until a move takes longer than the delay", () => {
        vi.useFakeTimers();
        render(<PageProgress />);
        const status = screen.getByRole("status");
        expect(status).toHaveAttribute("aria-live", "polite");
        expect(status).toBeEmptyDOMElement();

        start("/how-it-works");
        wait(PROGRESS_DELAY_MS - 1);
        expect(bar()).toBeNull();
        expect(status).toBeEmptyDOMElement();

        wait(1);
        expect(bar()).toHaveAttribute("aria-hidden", "true");
        expect(status).toHaveTextContent("Loading the page…");
    });

    it("never shows for a move that finishes within the delay", () => {
        vi.useFakeTimers();
        render(<PageProgress />);
        start("/how-it-works");
        act(() => {
            window.history.pushState(null, "", "/how-it-works");
            vi.advanceTimersByTime(PROGRESS_DELAY_MS * 2);
        });
        expect(bar()).toBeNull();
        expect(screen.getByRole("status")).toBeEmptyDOMElement();
    });

    it("goes away when the address changes, including to a redirect's address", () => {
        vi.useFakeTimers();
        render(<PageProgress />);
        start("/old-address");
        wait(PROGRESS_DELAY_MS);
        expect(bar()).not.toBeNull();

        act(() => {
            window.history.pushState(null, "", "/new-address");
            vi.advanceTimersByTime(100);
        });
        expect(bar()).toBeNull();
        expect(screen.getByRole("status")).toBeEmptyDOMElement();
        expect(vi.getTimerCount()).toBe(0);
    });

    it("shows for a slow back or forward move, and goes when the shown page changes", () => {
        vi.useFakeTimers();
        const { rerender } = render(<PageProgress />);
        // The browser has already changed the address when the router starts a back or forward move.
        window.history.replaceState(null, "", "/privacy");
        start("/privacy", "traverse");
        wait(PROGRESS_DELAY_MS);
        expect(bar()).not.toBeNull();

        path.current = "/privacy";
        rerender(<PageProgress />);
        expect(bar()).toBeNull();
        expect(vi.getTimerCount()).toBe(0);
    });

    it("restarts its timers for a second move during a slow one, leaving nothing behind", () => {
        vi.useFakeTimers();
        render(<PageProgress />);
        start("/privacy");
        wait(PROGRESS_DELAY_MS);
        expect(bar()).not.toBeNull();

        start("/how-it-works");
        // The bar stays up; one delay, one limit and one address check, not two of each.
        expect(bar()).not.toBeNull();
        expect(vi.getTimerCount()).toBe(3);

        act(() => {
            window.history.pushState(null, "", "/how-it-works");
            vi.advanceTimersByTime(100);
        });
        expect(bar()).toBeNull();
        expect(vi.getTimerCount()).toBe(0);
    });

    it("gives up after the limit, so a move that never arrives never leaves the bar behind", () => {
        vi.useFakeTimers();
        render(<PageProgress />);
        start("/privacy");
        wait(PROGRESS_GIVE_UP_MS - 1);
        expect(bar()).not.toBeNull();
        wait(1);
        expect(bar()).toBeNull();
        expect(vi.getTimerCount()).toBe(0);
    });

    it("goes away when the browser shows the page again from its back-forward cache", () => {
        vi.useFakeTimers();
        render(<PageProgress />);
        start("/privacy");
        wait(PROGRESS_DELAY_MS);
        act(() => void window.dispatchEvent(new Event("pageshow")));
        expect(bar()).toBeNull();
    });

    it("ignores moves that stay on the same page", () => {
        vi.useFakeTimers();
        render(<PageProgress />);
        start("/#main");
        start("/");
        expect(vi.getTimerCount()).toBe(0);
        wait(PROGRESS_DELAY_MS * 2);
        expect(bar()).toBeNull();
    });

    it("stops listening when it unmounts", () => {
        vi.useFakeTimers();
        const { unmount } = render(<PageProgress />);
        unmount();
        onRouterTransitionStart("/privacy", "push");
        expect(vi.getTimerCount()).toBe(0);
    });

    it("is a fixed hairline (no layout shift) that stands still under reduced motion", () => {
        expect(css).toMatch(/\.vg-progress\s*\{[^}]*position:\s*fixed/);
        expect(css).toMatch(/\.vg-progress\s*\{[^}]*pointer-events:\s*none/);
        expect(css).toMatch(/\.vg-progress-bar\s*\{[^}]*animation:\s*vg-progress/);
        const reduced = /@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/.exec(css);
        expect(reduced![1]).toMatch(/\.vg-progress-bar[\s\S]*animation:\s*none/);
    });

    it("starts in mint over the chat's forest top bar in the light theme, so the whole bar shows there", () => {
        expect(css).toMatch(
            /body:has\(\.chat-topbar\)[^{]*\.vg-progress-bar\s*\{[^}]*--vg-trace:\s*var\(--color-land-mint\)/,
        );
    });
});
