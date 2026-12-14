import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { ResultHeader } from "./ResultHeader";

function noClipboard() {
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    Object.defineProperty(navigator, "clipboard", {
        value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
        configurable: true,
    });
}

// The counts are NB1 4XY's and NB7 1RR's in packages/fixtures/generated/area-result.json (glance): 16 found, 0 not known, 16 counted;
// 12 found, 3 not known, 15 counted.
const NB1 = { coverageFound: 16, coverageTotal: 16, notKnown: 0 };
const NB7 = { coverageFound: 12, coverageTotal: 15, notKnown: 3 };

describe("ResultHeader (the v3 Forest Atlas header)", () => {
    afterEach(() => {
        Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
        Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    });

    it("leads with the postcode as the page's one h1, which takes focus, under the clay-hearth underline", () => {
        render(
            <ResultHeader
                postcode="NB1 4XY"
                nation="england"
                placeName="Northbridge"
                sample
                glance={NB1}
            />,
        );
        const heading = screen.getByRole("heading", { level: 1, name: "NB1 4XY" });
        expect(heading).toHaveAttribute("data-state-heading");
        expect(heading.querySelector("[data-hearth]")).not.toBeNull();
        expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
    });

    it("has one navigation row: ← Check another postcode and Back to Vestagraph", () => {
        render(
            <ResultHeader
                postcode="NB1 4XY"
                nation="england"
                placeName="Northbridge"
                sample
                glance={NB1}
            />,
        );
        expect(screen.getByRole("link", { name: "← Check another postcode" })).toHaveAttribute(
            "href",
            "/area",
        );
        expect(screen.getByRole("link", { name: "Back to Vestagraph" })).toHaveAttribute(
            "href",
            "/",
        );
    });

    it("writes a sample's place as '<town>, England' with no middot and no raw (synthetic) tag, beside the Sample data pill", () => {
        render(
            <ResultHeader
                postcode="NB1 4XY"
                nation="england"
                placeName="Northbridge (synthetic)"
                sample
                glance={NB1}
            />,
        );
        expect(screen.getByText("Northbridge, England")).toBeInTheDocument();
        expect(screen.getByText("Sample data: a made-up town")).toBeInTheDocument();
        expect(screen.queryByText(/·|\(synthetic\)/)).toBeNull();
    });

    it("quotes the coverage plaque from the answer: '<found> of <total> topics', one mint segment per found topic and one amber per not known", () => {
        const { container } = render(
            <ResultHeader
                postcode="NB7 1RR"
                nation="england"
                placeName="Northbridge Fells (synthetic)"
                sample
                glance={NB7}
            />,
        );
        const plaque = container.querySelector("[data-coverage-plaque]") as HTMLElement;
        expect(within(plaque).getByText("12 of 15 topics")).toBeInTheDocument();
        expect(within(plaque).getByText("returned facts")).toBeInTheDocument();
        const bar = plaque.querySelector("[data-coverage-bar]") as HTMLElement;
        expect(bar).toHaveAttribute("aria-hidden", "true");
        expect(bar.querySelectorAll('[data-segment="found"]')).toHaveLength(12);
        expect(bar.querySelectorAll('[data-segment="not-known"]')).toHaveLength(3);
        // The bar is never a score: the legend names the two kinds in words.
        expect(within(plaque).getByText("Found")).toBeInTheDocument();
        expect(within(plaque).getByText("Not known")).toBeInTheDocument();
    });

    it("draws no amber segment when nothing is not known (NB1 4XY)", () => {
        const { container } = render(
            <ResultHeader
                postcode="NB1 4XY"
                nation="england"
                placeName="Northbridge"
                sample
                glance={NB1}
            />,
        );
        expect(container.querySelectorAll('[data-segment="found"]')).toHaveLength(16);
        expect(container.querySelectorAll('[data-segment="not-known"]')).toHaveLength(0);
    });

    it("puts the mint Share in the plaque and shows a refused copy under the place line, full width, as an error with an icon", async () => {
        noClipboard();
        const { container } = render(
            <ResultHeader
                postcode="NB1 4XY"
                nation="england"
                placeName="Northbridge"
                sample
                glance={NB1}
            />,
        );
        const share = screen.getByRole("button", { name: "Share" });
        const plaque = container.querySelector("[data-coverage-plaque]") as HTMLElement;
        expect(plaque).toContainElement(share);
        expect(share).toHaveAttribute("data-share-tone", "forest");
        await act(async () => fireEvent.click(share));
        const message = screen.getByText("Couldn't copy. Here's the link to copy yourself");
        const place = screen.getByText("Northbridge, England");
        expect(
            place.compareDocumentPosition(message) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(plaque).not.toContainElement(message);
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
                glance={NB1}
            />,
        );
        expect(screen.getByText("Northbridge (synthetic), England")).toBeInTheDocument();
        expect(screen.queryByText("Sample data: a made-up town")).toBeNull();
    });

    it("shows only 'England' when the council is not known, never a made-up name (AREA-58)", () => {
        render(
            <ResultHeader
                postcode="NB2 2AA"
                nation="england"
                placeName={null}
                sample={false}
                glance={NB1}
            />,
        );
        expect(screen.getByText("England")).toBeInTheDocument();
    });

    describe("the places-held count (DA-48)", () => {
        const header = (placesHeld: number | null) =>
            render(
                <ResultHeader
                    postcode="NB1 4XY"
                    nation="england"
                    placeName="Northbridge"
                    sample
                    glance={NB1}
                    placesHeld={placesHeld}
                />,
            );
        const plaque = () => document.querySelector<HTMLElement>("[data-coverage-plaque]")!;

        it("quotes the answer's count in the plaque", () => {
            header(14);
            expect(within(plaque()).getByText("14 nearby places held")).toHaveAttribute(
                "data-places-held",
            );
        });

        it("says one place in the singular", () => {
            header(1);
            expect(within(plaque()).getByText("1 nearby place held")).toBeInTheDocument();
        });

        it("shows a real 0 (the sources answered and held no place)", () => {
            header(0);
            expect(within(plaque()).getByText("0 nearby places held")).toBeInTheDocument();
        });

        it("hides the count when the place data is missing or failed, never showing 0 (founder: 'Hide the count')", () => {
            header(null);
            expect(plaque().querySelector("[data-places-held]")).toBeNull();
            expect(plaque()).not.toHaveTextContent(/places? held/);
        });

        it("hides the count when no count is given (an older caller)", () => {
            render(
                <ResultHeader
                    postcode="NB1 4XY"
                    nation="england"
                    placeName="Northbridge"
                    sample
                    glance={NB1}
                />,
            );
            expect(plaque().querySelector("[data-places-held]")).toBeNull();
        });
    });
});
