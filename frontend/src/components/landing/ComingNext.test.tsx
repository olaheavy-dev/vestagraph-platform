import { render, screen } from "@testing-library/react";
import { COMING_NEXT_ALT, ComingNext } from "./ComingNext";

describe("ComingNext", () => {
    it("has the founder's words (W5-2, LW-12)", () => {
        render(<ComingNext />);
        expect(screen.queryByText("COMING NEXT · NOT AVAILABLE YET")).toBeNull();
        expect(screen.getByText("Coming next — not available yet")).toBeInTheDocument();
        expect(
            screen.getByRole("heading", { level: 2, name: "Found a home you like?" }),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                "With an account you’ll be able to build a monthly cost estimate with every assumption shown, compare homes side by side, and keep track of your questions to agents until you decide.",
            ),
        ).toBeInTheDocument();
    });

    it("offers no control (LAND-05)", () => {
        const { container } = render(<ComingNext />);
        expect(container.querySelector("a, button, input, select, textarea")).toBeNull();
    });

    it("floats the viewing notebook on the band, with a name and no box (L-22, #581)", () => {
        render(<ComingNext />);
        const img = screen.getByRole("img", { name: COMING_NEXT_ALT });
        expect(img).toHaveAttribute("src", "/images/viewing-notebook.webp");
        expect(img.closest("div")!.className).not.toMatch(/bg-|rounded|border/);
    });

    it("is a borderless row, not a panel (#581)", () => {
        const { container } = render(<ComingNext />);
        expect(container.querySelector(".surface-panel, .surface-card")).toBeNull();
    });
});
