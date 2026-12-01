import { render, screen } from "@testing-library/react";
import { PLACEHOLDERS } from "@/lib/placeholders";
import { Placeholder } from "./Placeholder";

// PR-2 and PR-3 (board parity): the box carries its label inside it, and the SE-07 text stays byte-for-byte.
describe("Placeholder", () => {
    it("keeps the exact text from PLACEHOLDERS, marked data-placeholder, apart from its label (PR-3)", () => {
        render(<Placeholder text={PLACEHOLDERS.legalToWrite} label="Placeholder · Lawful basis" />);
        const text = screen.getByText(PLACEHOLDERS.legalToWrite);
        expect(text.textContent).toBe(PLACEHOLDERS.legalToWrite);
        expect(text).toHaveAttribute("data-placeholder");
        expect(text).not.toHaveAttribute("data-draft");
    });

    it("puts the label inside the same box as the text, in the mono font (PR-2)", () => {
        render(<Placeholder text="Draft words" label="Placeholder · Contact" />);
        const label = screen.getByText("Placeholder · Contact");
        const text = screen.getByText("Draft words");
        const box = label.closest("[data-placeholder-box]");
        expect(box).not.toBeNull();
        expect(box).toContainElement(text);
        expect(label.className).toContain("font-mono");
        expect(text.className).toContain("font-mono");
        expect(box!.className).toContain("placeholder-box");
    });

    it("marks the one draft-wording line, and no other box", () => {
        render(
            <>
                <Placeholder text="Draft line" label="Draft" draft />
                <Placeholder text="Legal part" label="Placeholder · Lawful basis" />
            </>,
        );
        expect(screen.getByText("Draft line")).toHaveAttribute("data-draft");
        expect(screen.getByText("Legal part")).not.toHaveAttribute("data-draft");
        expect(screen.getByText("Draft")).toBeInTheDocument();
    });

    it("falls back to the plain label when none is given", () => {
        render(<Placeholder text="Some text" />);
        expect(screen.getByText("Placeholder")).toBeInTheDocument();
    });
});
