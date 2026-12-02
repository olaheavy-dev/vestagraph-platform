import { render, screen, within } from "@testing-library/react";
import { Questions } from "./Questions";

const QUESTIONS = [
    "Is it free?",
    "Where does the data come from?",
    "Do you keep my search?",
    "Why England only?",
    "Can I save or share the results?",
];

describe("Questions", () => {
    it("answers Do you keep my search? (LAND-19)", () => {
        render(<Questions />);
        expect(screen.getByText("Do you keep my search?")).toBeInTheDocument();
        expect(
            screen.getByText(
                "No. What you type, a postcode or a place name, is only used to show your result. We don’t keep it or link it to you.",
            ),
        ).toBeInTheDocument();
    });

    it("has the board's five questions in order (L-23)", () => {
        const { container } = render(<Questions />);
        const items = [...container.querySelectorAll("details")];
        expect(items).toHaveLength(5);
        expect(items.map((d) => d.querySelector("summary")!.firstChild!.textContent)).toEqual(
            QUESTIONS,
        );
    });

    it("answers each question with the approved words (W4-3)", () => {
        render(<Questions />);
        for (const answer of [
            "Yes. Checking an area is free and needs no account.",
            "From named official and open sources, such as HM Land Registry, the Department for Education, Ofsted, NaPTAN and OpenStreetMap. Each fact shows where it came from and its date, and About the data lists every source.",
            "Several of the sources we use cover England only, so England is where our facts are strongest. Wales, Scotland and Northern Ireland aren’t covered yet.",
            "Not yet. A printable summary and a link to share a result are planned, but they aren’t built yet.",
        ]) {
            expect(screen.getByText(answer)).toBeInTheDocument();
        }
    });

    it("shows a plus or a minus sign for each item and no browser triangle (L-25)", () => {
        const { container } = render(<Questions />);
        for (const summary of container.querySelectorAll("summary")) {
            const sign = summary.querySelector("[aria-hidden='true']")!;
            expect(sign).toHaveTextContent(/[+−]/);
            // The browser's own marker is switched off.
            expect(summary.className).toContain("list-none");
            expect(summary.className).toContain("[&::-webkit-details-marker]:hidden");
        }
    });

    it("opens the first and third items, as the board draws them", () => {
        const { container } = render(<Questions />);
        const open = [...container.querySelectorAll("details")].map((d) => d.open);
        expect(open).toEqual([true, false, true, false, false]);
    });

    it("has the kitchen photo beside the list, labelled illustrative, hidden on phones (L-24)", () => {
        const { container } = render(<Questions />);
        const figure = container.querySelector("figure")!;
        expect(figure.className).toContain("hidden");
        expect(figure.className).toContain("md:block");
        expect(within(figure).getByRole("img")).toHaveAccessibleName(
            "Illustrative photo: a kitchen table by a window with tea, a notebook, house keys and a folded map",
        );
    });
});
