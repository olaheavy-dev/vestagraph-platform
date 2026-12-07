import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";

import type { FactContext } from "@/lib/area/topic-detail";
import type { TopicRegistry } from "@/lib/area/types";
import pilotTopics from "@/lib/generated/pilot-topics.json";
import type { SendResult } from "@/lib/report/send-report";

import { ReportProblem } from "./ReportProblem";
import { ReportedFactsProvider } from "./ReportedFacts";

const registry = pilotTopics as unknown as TopicRegistry;

const fact: FactContext = {
    recordId: "NB1-4XY-AREA-STOP-1",
    topicKey: "getting-around",
    recordTopic: "transport-stop",
    status: "recorded",
    source: { name: "NaPTAN", icon: "source-stop" },
    council: { name: "Northbridge Council", code: "E06999001" },
    shown: [],
};

type Send = (
    fact: FactContext,
    reason: "wrong" | "out-of-date" | "missing-something",
    options: { signal: AbortSignal; online: () => boolean },
) => Promise<SendResult>;

function draw(send: Send, over: Partial<FactContext> = {}) {
    return render(
        <ReportedFactsProvider>
            <ReportProblem
                fact={{ ...fact, ...over }}
                factTitle="Stop A"
                registry={registry}
                send={send as never}
            />
        </ReportedFactsProvider>,
    );
}

const link = () => screen.getByRole("button", { name: "Report a problem with Stop A" });

const onlineNow = vi.hoisted(() => ({ value: true }));
vi.mock("@/components/area/useOnline", () => ({ useOnline: () => onlineNow.value }));

describe("ReportProblem", () => {
    it("opens three fixed choices and Cancel, with no text field, and sends nothing (REPORT-12)", () => {
        const send = vi.fn<Send>();
        draw(send);
        expect(link()).toHaveTextContent("Report a problem");
        fireEvent.click(link());
        expect(screen.getByText("What's wrong with this fact?")).toBeInTheDocument();
        for (const name of ["Wrong", "Out of date", "Missing something", "Cancel"]) {
            expect(screen.getByRole("button", { name })).toBeInTheDocument();
        }
        expect(screen.queryByRole("textbox")).toBeNull();
        expect(send).not.toHaveBeenCalled();
    });

    it("closes on Cancel and on Escape, returns focus to the link and sends nothing (REPORT-14)", () => {
        const send = vi.fn<Send>();
        draw(send);
        fireEvent.click(link());
        fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
        expect(screen.queryByText("What's wrong with this fact?")).toBeNull();
        expect(link()).toHaveFocus();
        fireEvent.click(link());
        fireEvent.keyDown(screen.getByRole("button", { name: "Wrong" }), { key: "Escape" });
        expect(screen.queryByText("What's wrong with this fact?")).toBeNull();
        expect(link()).toHaveFocus();
        expect(send).not.toHaveBeenCalled();
    });

    it.each([
        ["Wrong", "wrong"],
        ["Out of date", "out-of-date"],
        ["Missing something", "missing-something"],
    ])("choosing %s sends %s with the fact (REPORT-13)", async (name, reason) => {
        const send = vi.fn<Send>().mockResolvedValue("sent");
        draw(send);
        fireEvent.click(link());
        await act(async () => fireEvent.click(screen.getByRole("button", { name })));
        expect(send).toHaveBeenCalledTimes(1);
        expect(send.mock.calls[0]?.[0]).toMatchObject({ recordId: fact.recordId });
        expect(send.mock.calls[0]?.[1]).toBe(reason);
    });

    it("shows the sending state with the chosen button aria-disabled, busy and still focused, and ignores a second click", async () => {
        let finish: (value: SendResult) => void = () => {};
        const send = vi.fn<Send>(() => new Promise<SendResult>((resolve) => (finish = resolve)));
        draw(send);
        fireEvent.click(link());
        const button = screen.getByRole("button", { name: "Out of date" });
        button.focus();
        fireEvent.click(button);
        const chosen = screen.getByRole("button", { name: "Out of date" });
        expect(chosen).toHaveAttribute("aria-disabled", "true");
        expect(chosen).not.toBeDisabled();
        expect(chosen).toHaveAttribute("aria-busy", "true");
        expect(chosen).toHaveFocus();
        fireEvent.click(chosen);
        fireEvent.click(screen.getByRole("button", { name: "Wrong" }));
        fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
        expect(send).toHaveBeenCalledTimes(1);
        expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
        await act(async () => finish("sent"));
    });

    it("swallows Escape while sending so the send finishes and shows its answer", async () => {
        let finish: (value: SendResult) => void = () => {};
        const send = vi.fn<Send>(() => new Promise<SendResult>((resolve) => (finish = resolve)));
        const outer = vi.fn();
        render(
            <div onKeyDown={outer}>
                <ReportedFactsProvider>
                    <ReportProblem
                        fact={fact}
                        factTitle="Stop A"
                        registry={registry}
                        send={send as never}
                    />
                </ReportedFactsProvider>
            </div>,
        );
        fireEvent.click(link());
        fireEvent.click(screen.getByRole("button", { name: "Wrong" }));
        const proceed = fireEvent.keyDown(screen.getByRole("button", { name: "Wrong" }), {
            key: "Escape",
        });
        expect(proceed).toBe(false);
        expect(outer).not.toHaveBeenCalled();
        expect(screen.getByRole("button", { name: "Wrong" })).toHaveAttribute("aria-busy", "true");
        await act(async () => finish("sent"));
        expect(screen.getByText("Reported")).toBeInTheDocument();
    });

    it("keeps a visible focus ring on Reported, which takes focus after a send", async () => {
        const send = vi.fn<Send>().mockResolvedValue("sent");
        draw(send);
        fireEvent.click(link());
        await act(async () => fireEvent.click(screen.getByRole("button", { name: "Wrong" })));
        const reportedText = screen.getByText("Reported");
        expect(reportedText).toHaveFocus();
        expect(reportedText.className).not.toContain("outline-none");
    });

    it("says thanks in a status, marks the fact Reported, and keeps that after a remount, storing nothing (REPORT-15, REPORT-16)", async () => {
        const send = vi.fn<Send>().mockResolvedValue("sent");
        function Host() {
            const [open, setOpen] = useState(true);
            return (
                <ReportedFactsProvider>
                    <button type="button" onClick={() => setOpen((value) => !value)}>
                        toggle
                    </button>
                    {open ? (
                        <ReportProblem
                            fact={fact}
                            factTitle="Stop A"
                            registry={registry}
                            send={send as never}
                        />
                    ) : null}
                </ReportedFactsProvider>
            );
        }
        const setItem = vi.spyOn(Storage.prototype, "setItem");
        render(<Host />);
        fireEvent.click(link());
        await act(async () => fireEvent.click(screen.getByRole("button", { name: "Wrong" })));
        expect(screen.getByRole("status")).toHaveTextContent(
            "Thanks. We count reports for each fact to see what needs checking. We can't reply.",
        );
        expect(screen.getByText("Reported")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Report a problem/ })).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "toggle" }));
        fireEvent.click(screen.getByRole("button", { name: "toggle" }));
        expect(screen.getByText("Reported")).toBeInTheDocument();
        expect(setItem).not.toHaveBeenCalled();
        expect(document.cookie).toBe("");
        expect(window.localStorage.length).toBe(0);
        expect(window.sessionStorage.length).toBe(0);
        setItem.mockRestore();
    });

    it("moves focus to Reported once it is drawn, with React's own scheduling (REPORT-15)", async () => {
        // Outside act(), so the answer is drawn when React would draw it in a browser, not flushed early by the test.
        const scope = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
        const before = scope.IS_REACT_ACT_ENVIRONMENT;
        scope.IS_REACT_ACT_ENVIRONMENT = false;
        try {
            const send = vi.fn<Send>(
                () => new Promise<SendResult>((resolve) => setTimeout(() => resolve("sent"), 5)),
            );
            draw(send);
            fireEvent.click(link());
            await vi.waitFor(() => screen.getByRole("button", { name: "Wrong" }));
            fireEvent.click(screen.getByRole("button", { name: "Wrong" }));
            await vi.waitFor(() => expect(screen.getByText("Reported")).toHaveFocus());
        } finally {
            scope.IS_REACT_ACT_ENVIRONMENT = before;
        }
    });

    it("says it could not send, does not mark the fact, and lets the link be chosen again (REPORT-17, REPORT-19)", async () => {
        const send = vi.fn<Send>().mockResolvedValue("failed");
        draw(send);
        fireEvent.click(link());
        await act(async () => fireEvent.click(screen.getByRole("button", { name: "Wrong" })));
        expect(screen.getByRole("status")).toHaveTextContent("Couldn't send. Try again.");
        expect(screen.queryByText("Reported")).toBeNull();
        fireEvent.click(link());
        expect(screen.getByText("What's wrong with this fact?")).toBeInTheDocument();
    });

    it("says it is offline and does not mark the fact (REPORT-18)", async () => {
        const send = vi.fn<Send>().mockResolvedValue("offline");
        draw(send);
        fireEvent.click(link());
        await act(async () => fireEvent.click(screen.getByRole("button", { name: "Wrong" })));
        expect(screen.getByRole("status")).toHaveTextContent(
            "You're offline. Try again when you're back online.",
        );
        expect(screen.queryByText("Reported")).toBeNull();
    });

    it("says it could not send when sending throws", async () => {
        const send = vi.fn<Send>().mockRejectedValue(new Error("boom"));
        draw(send);
        fireEvent.click(link());
        await act(async () => fireEvent.click(screen.getByRole("button", { name: "Wrong" })));
        expect(screen.getByRole("status")).toHaveTextContent("Couldn't send. Try again.");
    });

    it("keeps the live region in the page, empty and visually hidden, before any report is sent", () => {
        draw(vi.fn<Send>());
        const status = screen.getByRole("status");
        expect(status).toBeEmptyDOMElement();
        expect(status).toHaveClass("empty:sr-only");
        expect(status).not.toHaveClass("empty:hidden");
    });

    it("passes the state useOnline reports to the send", async () => {
        const send = vi.fn<Send>().mockResolvedValue("offline");
        onlineNow.value = false;
        try {
            draw(send);
            fireEvent.click(link());
            await act(async () => fireEvent.click(screen.getByRole("button", { name: "Wrong" })));
            expect(send.mock.calls[0]?.[2]?.online()).toBe(false);
        } finally {
            onlineNow.value = true;
        }
    });

    it("renders nothing for the Family view, which is never counted", () => {
        const { container } = draw(vi.fn<Send>(), {
            topicKey: "family-view",
            recordTopic: "school",
        });
        expect(container).toBeEmptyDOMElement();
    });

    it("never says verified, checked, fixed or a count (REPORT-15, REPORT-29)", async () => {
        const send = vi.fn<Send>().mockResolvedValue("sent");
        const { container } = draw(send);
        fireEvent.click(link());
        await act(async () => fireEvent.click(screen.getByRole("button", { name: "Wrong" })));
        expect(container.textContent ?? "").not.toMatch(/verified|fixed|changed|\d/i);
        expect(container.textContent ?? "").not.toMatch(/checked/i);
    });
});
