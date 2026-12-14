import { act, fireEvent, render, screen } from "@testing-library/react";
import { ShowMore } from "./ShowMore";

function draw() {
    render(
        <ShowMore about="sources for Schools">
            <ul role="list">
                <li>Synthetic sample, shaped like GIAS</li>
            </ul>
        </ShowMore>,
    );
    const details = document.querySelector<HTMLDetailsElement>("details[data-show-more]")!;
    const summary = details.querySelector("summary")!;
    return { details, summary };
}

describe("ShowMore (FE-122: the long lists fold, nothing removed)", () => {
    it("is closed at first, with its content still in the page", () => {
        const { details } = draw();
        expect(details.open).toBe(false);
        expect(screen.getByText("Synthetic sample, shaped like GIAS")).toBeInTheDocument();
    });

    it("says Show more with what it holds, and points at its content", () => {
        const { summary } = draw();
        expect(summary).toHaveAccessibleName("Show more: sources for Schools");
        const content = document.getElementById(summary.getAttribute("aria-controls")!);
        expect(content).toContainElement(screen.getByText("Synthetic sample, shaped like GIAS"));
    });

    it("opens and closes, and says Show less while open", () => {
        const { details, summary } = draw();
        act(() => {
            details.open = true;
            details.dispatchEvent(new Event("toggle"));
        });
        expect(summary).toHaveAccessibleName("Show less: sources for Schools");
        act(() => {
            details.open = false;
            details.dispatchEvent(new Event("toggle"));
        });
        expect(summary).toHaveAccessibleName("Show more: sources for Schools");
        // The summary is the control: a click on it opens the fold (the browser's own behaviour; keyboard in the browser tests).
        fireEvent.click(summary);
        expect(details.open).toBe(true);
    });

    it("opens a closed fold for printing and closes it again afterwards, leaving an open one open", () => {
        const { details } = draw();
        act(() => {
            window.dispatchEvent(new Event("beforeprint"));
        });
        expect(details.open).toBe(true);
        act(() => {
            window.dispatchEvent(new Event("afterprint"));
        });
        expect(details.open).toBe(false);
        details.open = true;
        act(() => {
            window.dispatchEvent(new Event("beforeprint"));
            window.dispatchEvent(new Event("afterprint"));
        });
        expect(details.open).toBe(true);
    });
});
