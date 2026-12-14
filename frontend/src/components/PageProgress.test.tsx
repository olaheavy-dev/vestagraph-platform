import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";

import {
    PageProgress,
    PROGRESS_DELAY_MS,
    PROGRESS_GIVE_UP_MS,
    startsNavigation,
} from "./PageProgress";

const css = readFileSync(join(__dirname, "../styles/loader.css"), "utf8");
const here = () => new URL(window.location.href);

function link(href: string, attributes: Record<string, string> = {}) {
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.textContent = "A link";
    for (const [name, value] of Object.entries(attributes)) anchor.setAttribute(name, value);
    document.body.append(anchor);
    return anchor;
}

function click(target: Element, init: MouseEventInit = {}) {
    const event = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init });
    target.dispatchEvent(event);
    return event;
}

// jsdom cannot follow a link, so the test stops every click after PageProgress (a capture listener) has seen it.
const stop = (event: Event) => event.preventDefault();

beforeEach(() => {
    window.history.replaceState(null, "", "/");
    document.addEventListener("click", stop);
});

afterEach(() => {
    document.removeEventListener("click", stop);
    document.body.innerHTML = "";
    vi.useRealTimers();
});

describe("startsNavigation (FE-121 (2))", () => {
    it("starts for a plain left click on a link to another page of this site", () => {
        const anchor = link("/how-it-works");
        expect(startsNavigation(new MouseEvent("click", { button: 0 }), anchor, here())).toBe(true);
    });

    it("starts when only the query differs", () => {
        const anchor = link("/?from=menu");
        expect(startsNavigation(new MouseEvent("click", { button: 0 }), anchor, here())).toBe(true);
    });

    it.each([
        ["the same page", "/", {}, {}],
        ["a fragment on the same page", "/#main", {}, {}],
        ["another site", "https://example.org/", {}, {}],
        ["a new tab", "/privacy", { target: "_blank" }, {}],
        ["a download", "/privacy", { download: "" }, {}],
        ["a middle click", "/privacy", {}, { button: 1 }],
        ["a Ctrl click", "/privacy", {}, { ctrlKey: true }],
        ["a Cmd click", "/privacy", {}, { metaKey: true }],
        ["a Shift click", "/privacy", {}, { shiftKey: true }],
        ["an Alt click", "/privacy", {}, { altKey: true }],
    ])("does not start for %s", (_name, href, attributes, init) => {
        const anchor = link(href, attributes);
        expect(
            startsNavigation(new MouseEvent("click", { button: 0, ...init }), anchor, here()),
        ).toBe(false);
    });

    it("does not start for a click something else already cancelled", () => {
        const anchor = link("/privacy");
        const event = new MouseEvent("click", { button: 0, cancelable: true });
        event.preventDefault();
        expect(startsNavigation(event, anchor, here())).toBe(false);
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

        act(() => void click(link("/how-it-works")));
        act(() => vi.advanceTimersByTime(PROGRESS_DELAY_MS - 1));
        expect(document.querySelector(".vg-progress")).toBeNull();
        expect(status).toBeEmptyDOMElement();

        act(() => vi.advanceTimersByTime(1));
        expect(document.querySelector(".vg-progress")).toHaveAttribute("aria-hidden", "true");
        expect(status).toHaveTextContent("Loading the page…");
    });

    it("never shows for a move that finishes within the delay", () => {
        vi.useFakeTimers();
        render(<PageProgress />);
        act(() => void click(link("/how-it-works")));
        act(() => {
            window.history.pushState(null, "", "/how-it-works");
            vi.advanceTimersByTime(PROGRESS_DELAY_MS * 2);
        });
        expect(document.querySelector(".vg-progress")).toBeNull();
        expect(screen.getByRole("status")).toBeEmptyDOMElement();
    });

    it("goes away when the address changes, including to a redirect's address", () => {
        vi.useFakeTimers();
        render(<PageProgress />);
        act(() => void click(link("/old-address")));
        act(() => vi.advanceTimersByTime(PROGRESS_DELAY_MS));
        expect(document.querySelector(".vg-progress")).not.toBeNull();

        act(() => {
            window.history.pushState(null, "", "/new-address");
            vi.advanceTimersByTime(100);
        });
        expect(document.querySelector(".vg-progress")).toBeNull();
        expect(screen.getByRole("status")).toBeEmptyDOMElement();
    });

    it("gives up after the limit, so a cancelled move never leaves the bar behind", () => {
        vi.useFakeTimers();
        render(<PageProgress />);
        act(() => void click(link("/privacy")));
        act(() => vi.advanceTimersByTime(PROGRESS_GIVE_UP_MS - 1));
        expect(document.querySelector(".vg-progress")).not.toBeNull();
        act(() => vi.advanceTimersByTime(1));
        expect(document.querySelector(".vg-progress")).toBeNull();
    });

    it("goes away when the browser shows the page again from its back-forward cache", () => {
        vi.useFakeTimers();
        render(<PageProgress />);
        act(() => void click(link("/privacy")));
        act(() => vi.advanceTimersByTime(PROGRESS_DELAY_MS));
        act(() => void window.dispatchEvent(new Event("pageshow")));
        expect(document.querySelector(".vg-progress")).toBeNull();
    });

    it("ignores clicks that do not move to another page", () => {
        vi.useFakeTimers();
        render(<PageProgress />);
        act(() => void click(link("/#main")));
        act(() => void click(link("/privacy", { target: "_blank" })));
        act(() => vi.advanceTimersByTime(PROGRESS_DELAY_MS * 2));
        expect(document.querySelector(".vg-progress")).toBeNull();
    });

    it("stops listening when it unmounts", () => {
        vi.useFakeTimers();
        const { unmount } = render(<PageProgress />);
        unmount();
        expect(() => {
            click(link("/privacy"));
            vi.advanceTimersByTime(PROGRESS_GIVE_UP_MS);
        }).not.toThrow();
    });

    it("is a fixed hairline (no layout shift) that stands still under reduced motion", () => {
        expect(css).toMatch(/\.vg-progress\s*\{[^}]*position:\s*fixed/);
        expect(css).toMatch(/\.vg-progress\s*\{[^}]*pointer-events:\s*none/);
        expect(css).toMatch(/\.vg-progress-bar\s*\{[^}]*animation:\s*vg-progress/);
        const reduced = /@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/.exec(css);
        expect(reduced![1]).toMatch(/\.vg-progress-bar[\s\S]*animation:\s*none/);
    });
});
