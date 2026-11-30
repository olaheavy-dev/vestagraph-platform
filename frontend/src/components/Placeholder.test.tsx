import { render, screen } from "@testing-library/react";
import { Placeholder } from "./Placeholder";

describe("Placeholder", () => {
    it("shows its text in the placeholder style, not the finished-text style (SE-07)", () => {
        render(<Placeholder text="Draft words" />);
        const el = screen.getByText("Draft words");
        expect(el).toHaveAttribute("data-placeholder");
        expect(el.className).toContain("border-dashed");
        expect(el.className).toContain("text-tertiary");
    });
});
