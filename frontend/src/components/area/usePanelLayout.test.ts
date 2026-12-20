import { act, renderHook } from "@testing-library/react";
import { usePanelLayout } from "./usePanelLayout";

// The right column shows from a container of 70 rem, which is a window of 74 rem of the page's own text size (the Display panel's Large
// text is 118.75%, 19 px): a media query in rem would use the browser's 16 px, so the choice is measured here.
function window_(width: number, rootPx: number) {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
    document.documentElement.style.fontSize = `${rootPx}px`;
}

describe("usePanelLayout (P1)", () => {
    afterEach(() => {
        document.documentElement.style.fontSize = "";
        document.documentElement.removeAttribute("data-text-size");
        Object.defineProperty(window, "innerWidth", { configurable: true, value: 1024 });
    });

    it("is a panel when the window is 74 root-sized rem wide or more", () => {
        window_(1440, 16);
        expect(renderHook(() => usePanelLayout()).result.current).toBe(true);
        window_(1184, 16);
        expect(renderHook(() => usePanelLayout()).result.current).toBe(true);
        window_(1183, 16);
        expect(renderHook(() => usePanelLayout()).result.current).toBe(false);
    });

    it("is a sheet at 1280 px with Large text, where the right column is still hidden (74 x 19 px = 1406 px)", () => {
        window_(1280, 19);
        document.documentElement.setAttribute("data-text-size", "large");
        expect(renderHook(() => usePanelLayout()).result.current).toBe(false);
        window_(1406, 19);
        expect(renderHook(() => usePanelLayout()).result.current).toBe(true);
    });

    it("follows a change of the text size or of the window", async () => {
        window_(1280, 16);
        const { result } = renderHook(() => usePanelLayout());
        expect(result.current).toBe(true);
        // The MutationObserver reports the style change in a microtask, so an async act waits for it and for React's update.
        await act(async () => {
            document.documentElement.style.fontSize = "19px";
        });
        expect(result.current).toBe(false);
        act(() => {
            window_(1500, 19);
            window.dispatchEvent(new Event("resize"));
        });
        expect(result.current).toBe(true);
    });
});
