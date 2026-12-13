import { act, fireEvent, render, screen } from "@testing-library/react";
import { ContentsRail } from "./ContentsRail";

const ITEMS = [
    { id: "one", title: "First" },
    { id: "two", title: "Second" },
];

type Callback = (entries: Partial<IntersectionObserverEntry>[]) => void;

const margins: string[] = [];

describe("ContentsRail", () => {
    let callback: Callback | undefined;
    beforeEach(() => {
        callback = undefined;
        margins.length = 0;
        document.body.innerHTML = "";
        vi.stubGlobal(
            "IntersectionObserver",
            class {
                constructor(cb: Callback, options?: IntersectionObserverInit) {
                    callback = cb;
                    margins.push(options?.rootMargin ?? "");
                }
                observe() {}
                disconnect() {}
            },
        );
    });
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("rail_rendered_listsNumberedLinksWithTheFirstCurrent", () => {
        render(<ContentsRail items={ITEMS} />);
        const links = screen.getAllByRole("link");
        expect(links.map((link) => link.textContent)).toEqual(["01First", "02Second"]);
        expect(links[0]).toHaveAttribute("href", "#one");
        expect(links[0]).toHaveAttribute("aria-current", "location");
        expect(links[1]).not.toHaveAttribute("aria-current");
        expect(screen.getByText("On this page").tagName).toBe("P");
    });

    it("rail_sectionScrollsIntoView_marksThatLinkCurrent", () => {
        const target = document.createElement("section");
        target.id = "two";
        document.body.append(target);
        // jsdom has no layout: a tall page keeps the "bottom of the page" rule out of this test.
        vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(5000);
        render(<ContentsRail items={ITEMS} />);
        act(() => callback?.([{ target, isIntersecting: true }]));
        const links = screen.getAllByRole("link");
        expect(links[1]).toHaveAttribute("aria-current", "location");
        expect(links[0]).not.toHaveAttribute("aria-current");
    });

    it("rail_linkChosen_marksThatLinkCurrentAtOnce", () => {
        render(<ContentsRail items={ITEMS} />);
        fireEvent.click(screen.getAllByRole("link")[1]!);
        expect(screen.getAllByRole("link")[1]).toHaveAttribute("aria-current", "location");
    });

    it("rail_rendered_takesPixelMarginsFromTheWindowHeightAndUpdatesThemOnResize", () => {
        vi.useFakeTimers();
        vi.spyOn(window, "innerHeight", "get").mockReturnValue(1000);
        render(<ContentsRail items={ITEMS} />);
        // The 20% and 65% of the height, in pixels (a percentage would be resolved against the width by the specification).
        expect(margins).toEqual(["-200px 0px -650px 0px"]);
        vi.spyOn(window, "innerHeight", "get").mockReturnValue(500);
        act(() => {
            window.dispatchEvent(new Event("resize"));
            window.dispatchEvent(new Event("resize"));
            vi.advanceTimersByTime(200);
        });
        // Debounced: two resizes make one new observer.
        expect(margins).toEqual(["-200px 0px -650px 0px", "-100px 0px -325px 0px"]);
        vi.useRealTimers();
    });

    it("rail_withoutIntersectionObserver_stillRenders", () => {
        vi.stubGlobal("IntersectionObserver", undefined);
        render(<ContentsRail items={ITEMS} />);
        expect(screen.getAllByRole("link")).toHaveLength(2);
    });
});
