import { render, screen } from "@testing-library/react";
import { ComingNext } from "./ComingNext";

describe("ComingNext", () => {
    it("has the founder's words (W5-2, LW-12)", () => {
        render(<ComingNext />);
        expect(screen.getByText("COMING NEXT · NOT AVAILABLE YET")).toBeInTheDocument();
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

    it("shows the scene with its name (L-22)", () => {
        render(<ComingNext />);
        expect(
            screen.getByRole("img", { name: /model street with one lit home/i }),
        ).toBeInTheDocument();
    });

    it("is a light-edged panel, as drawn (W5-3, L-21)", () => {
        const { container } = render(<ComingNext />);
        expect(container.querySelector("section .surface-panel")).not.toBeNull();
    });
});
