import { render, screen } from "@testing-library/react";
import { StateNotice } from "./StateNotice";

describe("StateNotice", () => {
    it("is one region named by its own heading, with no duplicate label", () => {
        const { container } = render(<StateNotice title="Couldn't load this" cause="Why." />);
        const region = screen.getByRole("region", { name: "Couldn't load this" });
        expect(region).not.toHaveAttribute("aria-label");
        const heading = screen.getByRole("heading", { name: "Couldn't load this" });
        expect(region.getAttribute("aria-labelledby")).toBe(heading.id);
        expect(container.querySelectorAll("[aria-label]")).toHaveLength(0);
    });
});
