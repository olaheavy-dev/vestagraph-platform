import { render, screen } from "@testing-library/react";
import { ComingNext } from "./ComingNext";

describe("ComingNext", () => {
    it("says not available yet and offers no control (LAND-05)", () => {
        const { container } = render(<ComingNext />);
        expect(
            screen.getByRole("heading", { name: "Coming next, with an account" }),
        ).toBeInTheDocument();
        expect(screen.getAllByText("not available yet").length).toBeGreaterThan(0);
        expect(container.querySelector("a, button, input, select, textarea")).toBeNull();
    });
});
