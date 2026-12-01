import { render, screen } from "@testing-library/react";
import { HowItWorks } from "./HowItWorks";

describe("HowItWorks", () => {
    it("reads as LAND-18 and links How it works (LAND-26)", () => {
        render(<HowItWorks />);
        expect(screen.getByText("Type a postcode or town")).toBeInTheDocument();
        expect(
            screen.getByText(
                "Any postcode, town or city in England. No account, nothing to install.",
            ),
        ).toBeInTheDocument();
        expect(screen.getByText("See what’s around")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "More on how it works" })).toHaveAttribute(
            "href",
            "/how-it-works",
        );
    });
});
