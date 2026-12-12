import { act, fireEvent, render, screen } from "@testing-library/react";
import { ResultHeader } from "./ResultHeader";

function noClipboard() {
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    Object.defineProperty(navigator, "clipboard", {
        value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
        configurable: true,
    });
}

describe("ResultHeader", () => {
    afterEach(() => {
        Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
        Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    });

    it("leads with the postcode as the page's one h1, which takes focus", () => {
        render(<ResultHeader postcode="NB1 4XY" nation="england" placeName="Northbridge" sample />);
        const heading = screen.getByRole("heading", { level: 1, name: "NB1 4XY" });
        expect(heading).toHaveAttribute("data-state-heading");
        expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
    });

    it("keeps Share beside the postcode and shows a refused copy after the place line, full width, as an error with an icon", async () => {
        noClipboard();
        render(<ResultHeader postcode="NB1 4XY" nation="england" placeName="Northbridge" sample />);
        const share = screen.getByRole("button", { name: "Share" });
        const row = screen.getByRole("heading", { level: 1 }).parentElement;
        await act(async () => fireEvent.click(share));
        expect(row).toContainElement(screen.getByRole("button", { name: "Share" }));
        const message = screen.getByText("Couldn't copy. Here's the link to copy yourself");
        const place = screen.getByText("Northbridge · England");
        expect(
            place.compareDocumentPosition(message) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(row).not.toContainElement(message);
        const block = message.closest("[data-share-error]") as HTMLElement;
        expect(block.querySelector("svg")).not.toBeNull();
        expect(block.className).toMatch(/status-error/);
        expect(screen.getByLabelText("Link")).toBeInTheDocument();
        expect(screen.getAllByRole("status").some((el) => el.contains(message))).toBe(true);
    });

    it("names the council as '<council>, England' for a real postcode, with no town and no sample label (AREA-58)", () => {
        render(
            <ResultHeader
                postcode="NB2 2AA"
                nation="england"
                placeName="Northbridge (synthetic)"
                sample={false}
            />,
        );
        expect(screen.getByText("Northbridge (synthetic), England")).toBeInTheDocument();
        expect(screen.queryByText("Sample data: a made-up town")).toBeNull();
    });

    it("shows only 'England' when the council is not known, never a made-up name (AREA-58)", () => {
        render(
            <ResultHeader postcode="NB2 2AA" nation="england" placeName={null} sample={false} />,
        );
        expect(screen.getByText("England")).toBeInTheDocument();
    });
});
