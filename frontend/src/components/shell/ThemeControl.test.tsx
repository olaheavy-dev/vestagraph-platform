import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeControl } from "./ThemeControl";

function press(el: HTMLElement, key: string) {
    fireEvent.keyDown(el, { key });
    fireEvent.keyUp(el, { key });
}

describe("ThemeControl", () => {
    afterEach(() => document.documentElement.removeAttribute("data-theme"));

    it("is a named group of three choices with System selected", () => {
        render(<ThemeControl />);
        const group = screen.getByRole("radiogroup", { name: "Theme" });
        expect(group).toBeInTheDocument();
        expect(screen.getAllByRole("radio").map((r) => r.textContent)).toEqual([
            "System",
            "Light",
            "Dark",
        ]);
        expect(screen.getByRole("radio", { name: "System" })).toBeChecked();
        expect(document.documentElement).not.toHaveAttribute("data-theme");
    });

    it("applies a choice made by click for this page view only", () => {
        render(<ThemeControl />);
        fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
        expect(document.documentElement).toHaveAttribute("data-theme", "dark");
        fireEvent.click(screen.getByRole("radio", { name: "System" }));
        expect(document.documentElement).not.toHaveAttribute("data-theme");
    });

    it("can be operated from the keyboard", () => {
        render(<ThemeControl />);
        const light = screen.getByRole("radio", { name: "Light" });
        light.focus();
        press(light, " ");
        expect(light).toBeChecked();
        expect(document.documentElement).toHaveAttribute("data-theme", "light");
    });

    it("makes every choice at least 44 px tall and wide", () => {
        render(<ThemeControl />);
        for (const radio of screen.getAllByRole("radio")) {
            expect(radio.className).toContain("min-h-11");
            expect(radio.className).toContain("min-w-11");
        }
    });
});
