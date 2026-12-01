import { fireEvent, render, screen } from "@testing-library/react";
import { PLACEHOLDERS } from "@/lib/placeholders";
import { SearchBox } from "./SearchBox";

const assign = vi.fn();
beforeEach(() => {
    assign.mockReset();
    vi.stubGlobal("location", { ...window.location, assign });
});
afterEach(() => vi.unstubAllGlobals());

const BOX = "Postcode, town or city";
const type = (text: string) =>
    fireEvent.change(screen.getByLabelText(BOX), { target: { value: text } });
const search = () => fireEvent.click(screen.getByRole("button", { name: "Search" }));

describe("SearchBox", () => {
    it("shows the persistent label, the placeholder, the button and no example hint (LAND-01)", () => {
        render(<SearchBox />);
        const box = screen.getByLabelText(BOX);
        expect(box).toHaveAttribute("placeholder", "Enter a postcode or town");
        expect(screen.getByRole("button", { name: "Search" })).toBeInTheDocument();
        expect(screen.queryByText(/NB1 4XY/)).toBeNull();
    });

    it("has a form with no action and no method, so no text can be sent (Review Focus 1)", () => {
        const { container } = render(<SearchBox />);
        const form = container.querySelector("form");
        expect(form).not.toBeNull();
        expect(form).not.toHaveAttribute("action");
        expect(form).not.toHaveAttribute("method");
    });

    it("hands a complete postcode to /area in the fragment, normalised and encoded (LAND-03)", () => {
        render(<SearchBox />);
        type(" nb1  4xy ");
        search();
        expect(assign).toHaveBeenCalledExactlyOnceWith("/area#postcode=NB1%204XY");
    });

    it("shows the draft town-search line, politely announced, and does not navigate for other text", () => {
        render(<SearchBox />);
        type("Sheffield");
        search();
        const line = screen.getByText(PLACEHOLDERS.townSearchNotBuilt);
        expect(line).toHaveAttribute("data-placeholder");
        expect(line.closest("[aria-live='polite']")).not.toBeNull();
        expect(assign).not.toHaveBeenCalled();
    });

    it("keeps the polite region present before any search so the line is announced", () => {
        const { container } = render(<SearchBox />);
        expect(container.querySelector("[aria-live='polite']")).not.toBeNull();
    });

    it("clears the draft line when the text changes", () => {
        render(<SearchBox />);
        type("Sheffield");
        search();
        expect(screen.getByText(/not built yet/)).toBeInTheDocument();
        type("Sheffieldx");
        expect(screen.queryByText(/not built yet/)).toBeNull();
    });

    it("links Try a sample to /area#sample (LAND-04)", () => {
        render(<SearchBox />);
        expect(screen.getByRole("link", { name: "Try a sample" })).toHaveAttribute(
            "href",
            "/area#sample",
        );
    });

    it("says England only under the box (LAND-02)", () => {
        render(<SearchBox />);
        expect(screen.getByText(/England only for now/)).toBeInTheDocument();
        // The desktop board continues the line; the phone board has the first sentence only (CSS shows the second).
        expect(
            screen.getByText(/Wales, Scotland and Northern Ireland aren\u2019t covered yet\./),
        ).toBeInTheDocument();
    });
});
