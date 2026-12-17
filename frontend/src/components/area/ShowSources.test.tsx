import { act, fireEvent, render, screen } from "@testing-library/react";
import { ShowSources, StampGroup } from "./ShowSources";

function draw() {
    render(
        <ShowSources subject="for Schools">
            <ul role="list">
                <li>Synthetic sample, shaped like GIAS</li>
            </ul>
        </ShowSources>,
    );
    const details = document.querySelector<HTMLDetailsElement>("details[data-sources-fold]")!;
    const summary = details.querySelector("summary")!;
    return { details, summary };
}

describe("ShowSources (FE-122: the long lists fold behind Show sources, nothing removed)", () => {
    it("is closed at first, with its content still in the page", () => {
        const { details } = draw();
        expect(details.open).toBe(false);
        expect(screen.getByText("Synthetic sample, shaped like GIAS")).toBeInTheDocument();
    });

    it("says Show sources with what they belong to, and points at its content", () => {
        const { summary } = draw();
        expect(summary).toHaveAccessibleName("Show sources for Schools");
        const content = document.getElementById(summary.getAttribute("aria-controls")!);
        expect(content).toContainElement(screen.getByText("Synthetic sample, shaped like GIAS"));
    });

    it("opens and closes, and says Hide sources while open", () => {
        const { details, summary } = draw();
        act(() => {
            details.open = true;
            details.dispatchEvent(new Event("toggle"));
        });
        expect(summary).toHaveAccessibleName("Hide sources for Schools");
        act(() => {
            details.open = false;
            details.dispatchEvent(new Event("toggle"));
        });
        expect(summary).toHaveAccessibleName("Show sources for Schools");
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

describe("StampGroup (FE-122: two or more stamps fold, one stays in view)", () => {
    const stamp = (name: string) => ({ name, icon: "document" }) as const;

    it("draws nothing for no stamp", () => {
        const { container } = render(<StampGroup stamps={[]} subject="for Flood" />);
        expect(container).toBeEmptyDOMElement();
    });

    it("leaves a single stamp in view, with no fold", () => {
        render(
            <StampGroup
                stamps={[stamp("Synthetic sample, shaped like NaPTAN")]}
                subject="for Getting around"
            />,
        );
        expect(document.querySelector("[data-stamp]")).toHaveTextContent(
            "Synthetic sample, shaped like NaPTAN",
        );
        expect(document.querySelector("details")).toBeNull();
    });

    it("folds two or more stamps behind Show sources, closed, with every stamp inside", () => {
        render(
            <StampGroup
                stamps={[
                    stamp("Synthetic sample, shaped like GIAS"),
                    stamp("Synthetic sample, shaped like Ofsted"),
                ]}
                subject="for Schools"
            />,
        );
        const details = document.querySelector<HTMLDetailsElement>("details[data-sources-fold]")!;
        expect(details.open).toBe(false);
        expect(details.querySelectorAll("[data-stamp]")).toHaveLength(2);
        expect(details.querySelector("summary")).toHaveAccessibleName("Show sources for Schools");
    });
});
