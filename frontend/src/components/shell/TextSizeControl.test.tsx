import { fireEvent, render, screen } from "@testing-library/react";
import { TextSizeControl } from "./TextSizeControl";

function press(el: HTMLElement, key: string) {
    fireEvent.keyDown(el, { key });
    fireEvent.keyUp(el, { key });
}

describe("TextSizeControl", () => {
    afterEach(() => document.documentElement.removeAttribute("data-text-size"));

    it("is a named group of three choices with the default selected", () => {
        render(<TextSizeControl />);
        expect(screen.getByRole("radiogroup", { name: "Text size" })).toBeInTheDocument();
        expect(screen.getByRole("radio", { name: "Default text size" })).toBeChecked();
        expect(screen.getByRole("radio", { name: "Large text size" })).not.toBeChecked();
        expect(screen.getByRole("radio", { name: "Largest text size" })).not.toBeChecked();
        expect(document.documentElement).not.toHaveAttribute("data-text-size");
    });

    it("applies a choice by click, and returns to the default", () => {
        render(<TextSizeControl />);
        fireEvent.click(screen.getByRole("radio", { name: "Largest text size" }));
        expect(document.documentElement).toHaveAttribute("data-text-size", "largest");
        fireEvent.click(screen.getByRole("radio", { name: "Default text size" }));
        expect(document.documentElement).not.toHaveAttribute("data-text-size");
    });

    it("can be operated from the keyboard", () => {
        render(<TextSizeControl />);
        const large = screen.getByRole("radio", { name: "Large text size" });
        large.focus();
        press(large, "Enter");
        expect(large).toBeChecked();
        expect(document.documentElement).toHaveAttribute("data-text-size", "large");
    });

    it("makes every choice at least 44 px tall and wide", () => {
        render(<TextSizeControl />);
        for (const radio of screen.getAllByRole("radio")) {
            expect(radio.className).toContain("min-h-11");
            expect(radio.className).toContain("min-w-11");
        }
    });
});
