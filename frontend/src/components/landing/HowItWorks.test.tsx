import { render, screen, within } from "@testing-library/react";
import { STEP_ART_LABELS } from "@/components/art/StepArt";
import { HowItWorks } from "./HowItWorks";

describe("HowItWorks", () => {
    it("reads as LAND-18 and links How it works (LAND-26)", () => {
        render(<HowItWorks />);
        expect(screen.getByRole("heading", { level: 2, name: "How it works" })).toBeInTheDocument();
        expect(screen.getByText("Type a postcode or town")).toBeInTheDocument();
        expect(
            screen.getByText(
                "Any postcode, town or city in England. No account, nothing to install.",
            ),
        ).toBeInTheDocument();
        expect(screen.getByText("See what’s around")).toBeInTheDocument();
        expect(
            screen.getByText(
                "For a postcode: transport, shops, parks, health, schools, places of worship, flood risk and recorded crime. For a town or city: its council’s published figures. Each with its source.",
            ),
        ).toBeInTheDocument();
        const link = screen.getByRole("link", { name: "More on how it works" });
        expect(link).toHaveAttribute("href", "/how-it-works");
        expect(link).toHaveTextContent("More on how it works →");
    });

    it("has three steps, each with its drawing and its number (L-11, L-12)", () => {
        render(<HowItWorks />);
        const steps = screen.getAllByRole("listitem");
        expect(steps).toHaveLength(3);
        for (const [index, step] of steps.entries()) {
            const n = (index + 1) as 1 | 2 | 3;
            expect(within(step).getByRole("img")).toHaveAccessibleName(STEP_ART_LABELS[n]);
            expect(within(step).getByText(String(n), { exact: true })).toBeInTheDocument();
        }
    });

    it("words step 3 as the board and the founder's answer have it (W4-2)", () => {
        render(<HowItWorks />);
        const step = screen.getAllByRole("listitem")[2]!;
        expect(within(step).getByText("Print or save it")).toBeInTheDocument();
        expect(
            within(step).getByText("A tidy summary with a map and every source."),
        ).toBeInTheDocument();
    });
});
