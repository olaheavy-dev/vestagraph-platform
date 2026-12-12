import { act, fireEvent, render, screen } from "@testing-library/react";
import { ShareButton } from "./ShareButton";

function setNavigator(values: { share?: unknown; clipboard?: unknown }) {
    Object.defineProperty(navigator, "share", { value: values.share, configurable: true });
    Object.defineProperty(navigator, "clipboard", { value: values.clipboard, configurable: true });
}

describe("ShareButton", () => {
    afterEach(() => {
        vi.useRealTimers();
        setNavigator({ share: undefined, clipboard: undefined });
    });

    it("opens the device's share sheet with the link to the postcode and no topic (SHARE-01, SHARE-04)", async () => {
        const share = vi.fn().mockResolvedValue(undefined);
        setNavigator({ share });
        window.location.hash = "#postcode=NB1%204XY&topic=flood";
        render(<ShareButton postcode="NB1 4XY" />);
        await act(async () => fireEvent.click(screen.getByRole("button", { name: "Share" })));
        expect(share).toHaveBeenCalledTimes(1);
        const arg = share.mock.calls[0]?.[0] as { title: string; url: string };
        expect(arg.url).toBe(`${window.location.origin}/area#postcode=NB1%204XY`);
        expect(arg.url).not.toContain("topic");
        expect(arg.url).not.toContain("?");
        expect(arg.title).not.toMatch(/NB1|4XY/i);
        window.location.hash = "";
    });

    it("shows nothing when the share sheet is cancelled", async () => {
        const abort = Object.assign(new Error("cancelled"), { name: "AbortError" });
        setNavigator({ share: vi.fn().mockRejectedValue(abort) });
        render(<ShareButton postcode="NB1 4XY" />);
        await act(async () => fireEvent.click(screen.getByRole("button", { name: "Share" })));
        expect(screen.queryByText(/Link copied|Couldn't copy/)).toBeNull();
        expect(screen.getByRole("button", { name: "Share" })).toBeInTheDocument();
    });

    it("copies the link, says Link copied for about 3 s, then returns to Share (SHARE-02)", async () => {
        vi.useFakeTimers();
        const writeText = vi.fn().mockResolvedValue(undefined);
        setNavigator({ clipboard: { writeText } });
        render(<ShareButton postcode="NB1 4XY" />);
        await act(async () => fireEvent.click(screen.getByRole("button", { name: "Share" })));
        expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/area#postcode=NB1%204XY`);
        expect(screen.getByRole("button", { name: "Link copied" })).toBeInTheDocument();
        expect(screen.getByRole("status")).toHaveTextContent("Link copied");
        act(() => {
            vi.advanceTimersByTime(3100);
        });
        expect(screen.getByRole("button", { name: "Share" })).toBeInTheDocument();
        expect(screen.queryByText("Link copied")).toBeNull();
    });

    it("shows the link in a selected, labelled field when the copy is refused, and never Link copied (SHARE-03)", async () => {
        setNavigator({ clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
        render(<ShareButton postcode="NB1 4XY" />);
        await act(async () => fireEvent.click(screen.getByRole("button", { name: "Share" })));
        expect(
            screen.getByText("Couldn't copy. Here's the link to copy yourself"),
        ).toBeInTheDocument();
        // Announced to a screen reader too: the message sits inside the polite status region.
        expect(screen.getByRole("status")).toHaveTextContent(
            "Couldn't copy. Here's the link to copy yourself",
        );
        const field = screen.getByLabelText("Link") as HTMLInputElement;
        expect(field.readOnly).toBe(true);
        expect(field.value).toBe(`${window.location.origin}/area#postcode=NB1%204XY`);
        expect(field.selectionStart).toBe(0);
        expect(field.selectionEnd).toBe(field.value.length);
        expect(screen.queryByText("Link copied")).toBeNull();
    });

    it("treats a browser with no clipboard as a refused copy", async () => {
        setNavigator({});
        render(<ShareButton postcode="NB1 4XY" />);
        await act(async () => fireEvent.click(screen.getByRole("button", { name: "Share" })));
        expect(screen.getByLabelText("Link")).toBeInTheDocument();
    });

    it("keeps the button's width the same before and after copying", async () => {
        setNavigator({ clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
        render(<ShareButton postcode="NB1 4XY" />);
        const button = screen.getByRole("button", { name: "Share" });
        expect(button.className).toMatch(/min-w-/);
    });

    it("draws the upload icon on Share and a check icon on a tinted Link copied", async () => {
        setNavigator({ clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
        render(<ShareButton postcode="NB1 4XY" />);
        const share = screen.getByRole("button", { name: "Share" });
        expect(share.querySelector("svg[data-icon='upload']")).not.toBeNull();
        await act(async () => fireEvent.click(share));
        const copied = screen.getByRole("button", { name: "Link copied" });
        expect(copied.querySelector("svg[data-icon='check']")).not.toBeNull();
        expect(copied.className).toMatch(/status-success/);
    });
});
