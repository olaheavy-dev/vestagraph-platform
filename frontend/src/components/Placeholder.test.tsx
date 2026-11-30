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

    it("marks the one draft-wording line, and no other box", () => {
        render(
            <>
                <Placeholder text="Draft line" draft />
                <Placeholder text="Legal part" />
            </>,
        );
        expect(screen.getByText("Draft line")).toHaveAttribute("data-draft");
        expect(screen.getByText("Legal part")).not.toHaveAttribute("data-draft");
    });
});
