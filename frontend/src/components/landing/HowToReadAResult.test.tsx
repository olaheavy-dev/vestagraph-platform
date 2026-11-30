import { render, screen, within } from "@testing-library/react";
import { HowToReadAResult } from "./HowToReadAResult";

describe("HowToReadAResult", () => {
    it("labels the Schools card Sample (LAND-09)", () => {
        render(<HowToReadAResult />);
        const card = screen.getByRole("article", { name: /schools/i });
        expect(within(card).getByText("Sample")).toBeInTheDocument();
    });

    it("callout 4 reads How we got this with the approved sentence (LAND-13)", () => {
        render(<HowToReadAResult />);
        expect(screen.getByText("How we got this")).toBeInTheDocument();
        expect(
            screen.getByText(
                "At the bottom of every result: a short note on how this search was worked out. The full method and what each source can't tell you are on About the data.",
            ),
        ).toBeInTheDocument();
        expect(screen.getByRole("link", { name: /about the data/i })).toHaveAttribute(
            "href",
            "/about-the-data",
        );
    });

    it("has no How we got this row inside the sample card (LAND-13)", () => {
        render(<HowToReadAResult />);
        const card = screen.getByRole("article", { name: /schools/i });
        expect(within(card).queryByText(/how we got this/i)).toBeNull();
    });
});
