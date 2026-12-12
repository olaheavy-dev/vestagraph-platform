import { fireEvent, render, screen, within } from "@testing-library/react";
import pilotTopics from "@/lib/generated/pilot-topics.json";
import { sampleAnswer } from "@/lib/area/sample-answers";
import { topicDetail } from "@/lib/area/topic-detail";
import type { Found, TopicRegistry } from "@/lib/area/types";
import { resultView } from "@/lib/area/view";
import { TopicPanel } from "./TopicPanel";
import { TopicSheet } from "./TopicSheet";

const registry = pilotTopics as unknown as TopicRegistry;
const detail = (() => {
    const answer = sampleAnswer("NB1 4XY") as Found;
    const view = resultView(answer, registry, { sample: true, placeName: null });
    return topicDetail("flood", answer, view, registry);
})();

describe("TopicSheet (a phone's bottom sheet, TOPIC-02, TOPIC-15)", () => {
    it("opens as a modal dialog named for the topic, with a Close control", () => {
        render(
            <>
                <button type="button">Behind the sheet</button>
                <TopicSheet detail={detail} onClose={() => {}} />
            </>,
        );
        const dialog = screen.getByRole("dialog", { name: "Flood" });
        // Modal: the page behind it is hidden from assistive technology while it is open.
        expect(screen.queryByRole("button", { name: "Behind the sheet" })).toBeNull();
        expect(
            within(dialog).getByRole("heading", { level: 2, name: "Flood" }),
        ).toBeInTheDocument();
        expect(within(dialog).getByRole("button", { name: "Close" })).toBeInTheDocument();
        expect(
            within(dialog).getByRole("heading", { name: "What to do next" }),
        ).toBeInTheDocument();
    });

    it("opens with focus on its title, as the panel does, and the dialog stays named (P3-5)", () => {
        render(<TopicSheet detail={detail} onClose={() => {}} />);
        expect(screen.getByRole("heading", { level: 2, name: "Flood" })).toHaveFocus();
        expect(screen.getByRole("dialog", { name: "Flood" })).toBeInTheDocument();
    });

    it("is no wider than 40 rem and sits in the middle on a wide window (P2-2)", () => {
        render(<TopicSheet detail={detail} onClose={() => {}} />);
        const sheet = screen.getByRole("dialog").parentElement as HTMLElement;
        expect(sheet.className).toContain("max-w-[40rem]");
    });

    it("closes with the Close control", () => {
        const onClose = vi.fn();
        render(<TopicSheet detail={detail} onClose={onClose} />);
        fireEvent.click(screen.getByRole("button", { name: "Close" }));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("closes with Escape", () => {
        const onClose = vi.fn();
        render(<TopicSheet detail={detail} onClose={onClose} />);
        fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("holds focus inside while it is open", () => {
        render(
            <>
                <button type="button">Behind the sheet</button>
                <TopicSheet detail={detail} onClose={() => {}} />
            </>,
        );
        expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(true);
    });

    it("draws what renderFactAction returns inside the sheet", () => {
        render(
            <TopicSheet
                detail={detail}
                onClose={() => {}}
                renderFactAction={(fact) => <span>report {fact.recordId}</span>}
            />,
        );
        expect(
            within(screen.getByRole("dialog")).getByText(
                "report NB1-4XY-AREA-FLOOD-RISK-POSTCODE-1",
            ),
        ).toBeInTheDocument();
    });
});

describe("TopicPanel (a desktop panel in place of the right column, TOPIC-03, TOPIC-15)", () => {
    it("moves focus to its heading when it opens", () => {
        render(<TopicPanel detail={detail} onClose={() => {}} />);
        expect(screen.getByRole("heading", { level: 2, name: "Flood" })).toHaveFocus();
    });

    it("is a region named for the topic, not a modal dialog", () => {
        render(<TopicPanel detail={detail} onClose={() => {}} />);
        expect(screen.getByRole("complementary", { name: "Flood" })).toBeInTheDocument();
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("closes with Escape, wherever focus is on the page, and with Close", () => {
        const onClose = vi.fn();
        render(
            <>
                <button type="button">A row</button>
                <TopicPanel detail={detail} onClose={onClose} />
            </>,
        );
        screen.getByRole("button", { name: "A row" }).focus();
        fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
        expect(onClose).toHaveBeenCalledTimes(1);
        fireEvent.click(screen.getByRole("button", { name: "Close" }));
        expect(onClose).toHaveBeenCalledTimes(2);
    });

    it("stops listening for Escape once it has closed", () => {
        const onClose = vi.fn();
        const { unmount } = render(<TopicPanel detail={detail} onClose={onClose} />);
        unmount();
        fireEvent.keyDown(document.body, { key: "Escape" });
        expect(onClose).not.toHaveBeenCalled();
    });

    it("moves focus to the new heading when another topic replaces it", () => {
        const answer = sampleAnswer("NB1 4XY") as Found;
        const view = resultView(answer, registry, { sample: true, placeName: null });
        const { rerender } = render(<TopicPanel detail={detail} onClose={() => {}} />);
        rerender(
            <TopicPanel detail={topicDetail("crime", answer, view, registry)} onClose={() => {}} />,
        );
        expect(screen.getByRole("heading", { level: 2, name: "Recorded crime" })).toHaveFocus();
    });
});
