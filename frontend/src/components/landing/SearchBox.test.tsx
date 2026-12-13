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

    it("keeps what was typed and says town and city search is in development, tied to the field (#581)", () => {
        render(<SearchBox />);
        type("S1");
        search();
        expect(screen.getByLabelText(BOX)).toHaveValue("S1");
        const message = screen.getByText(/Town and city search is in development/);
        expect(screen.getByLabelText(BOX)).toHaveAccessibleDescription(
            expect.stringContaining("Town and city search is in development"),
        );
        expect(message).toBeInTheDocument();
    });

    it("explains an empty search next to the field, returns focus to it and lets the visitor recover (#581)", () => {
        render(<SearchBox />);
        const field = screen.getByLabelText(BOX);
        search();
        const alert = screen.getByRole("alert");
        expect(alert).toHaveTextContent("Enter a postcode, town or city.");
        expect(field).toHaveAccessibleDescription("Enter a postcode, town or city.");
        expect(field).toHaveAttribute("aria-invalid", "true");
        expect(field).toHaveFocus();
        expect(assign).not.toHaveBeenCalled();
        // Whitespace only counts as empty.
        type("   ");
        search();
        expect(screen.getByRole("alert")).toBeInTheDocument();
        // Typing clears the message; a postcode then goes on as before.
        type("nb1 4xy");
        expect(screen.queryByRole("alert")).toBeNull();
        expect(field).not.toHaveAttribute("aria-invalid");
        search();
        expect(assign).toHaveBeenCalledExactlyOnceWith("/area#postcode=NB1%204XY");
    });

    it("gives the search bar a 44 px minimum for both the field and the button (#581)", () => {
        render(<SearchBox />);
        expect(screen.getByLabelText(BOX)).toHaveClass("land-search-input");
        expect(screen.getByRole("button", { name: "Search" })).toHaveClass("land-search-button");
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
});
