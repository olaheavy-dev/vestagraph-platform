import { fireEvent, render, screen, within } from "@testing-library/react";
import { DisplayPanel } from "./DisplayPanel";

function press(el: HTMLElement, key: string) {
    fireEvent.keyDown(el, { key });
    fireEvent.keyUp(el, { key });
}

function open() {
    render(<DisplayPanel />);
    const button = screen.getByRole("button", { name: "Display: theme and text size" });
    button.focus(); // a real click focuses the button; fireEvent does not
    fireEvent.click(button);
    return button;
}

describe("DisplayPanel", () => {
    afterEach(() => {
        document.documentElement.removeAttribute("data-theme");
        document.documentElement.removeAttribute("data-text-size");
    });

    it("shows only the Display button until it is chosen", () => {
        render(<DisplayPanel />);
        expect(
            screen.getByRole("button", { name: "Display: theme and text size" }),
        ).toBeInTheDocument();
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("opens a panel with Theme (Device, Light, Dark) and Text size (Standard, Large, Larger)", () => {
        open();
        const dialog = screen.getByRole("dialog", { name: "Display" });
        const theme = within(dialog).getByRole("radiogroup", { name: "Theme" });
        expect(
            within(theme)
                .getAllByRole("radio")
                .map((r) => r.textContent),
        ).toEqual(["Device", "Light", "Dark"]);
        const size = within(dialog).getByRole("radiogroup", { name: "Text size" });
        expect(
            within(size)
                .getAllByRole("radio")
                .map((r) => r.textContent),
        ).toEqual(["Standard", "Large", "Larger"]);
        expect(within(theme).getByRole("radio", { name: "Device" })).toBeChecked();
        expect(within(size).getByRole("radio", { name: "Standard" })).toBeChecked();
    });

    it("applies choices by click and keeps them shown when the panel is reopened", () => {
        const button = open();
        fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
        fireEvent.click(screen.getByRole("radio", { name: "Larger" }));
        expect(document.documentElement).toHaveAttribute("data-theme", "dark");
        expect(document.documentElement).toHaveAttribute("data-text-size", "larger");
        press(screen.getByRole("dialog"), "Escape");
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        button.focus();
        fireEvent.click(button);
        expect(screen.getByRole("radio", { name: "Dark" })).toBeChecked();
        fireEvent.click(screen.getByRole("radio", { name: "Device" }));
        fireEvent.click(screen.getByRole("radio", { name: "Standard" }));
        expect(document.documentElement).not.toHaveAttribute("data-theme");
        expect(document.documentElement).not.toHaveAttribute("data-text-size");
    });

    it("operates by keyboard: Space chooses an option", () => {
        open();
        const light = screen.getByRole("radio", { name: "Light" });
        light.focus();
        press(light, " ");
        expect(light).toBeChecked();
        expect(document.documentElement).toHaveAttribute("data-theme", "light");
        const large = screen.getByRole("radio", { name: "Large" });
        large.focus();
        press(large, "Enter");
        expect(document.documentElement).toHaveAttribute("data-text-size", "large");
    });

    it("closes with Escape and returns focus to the Display button", () => {
        const button = open();
        press(screen.getByRole("dialog"), "Escape");
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(button).toHaveFocus();
    });

    it("makes every option at least 44 px tall and wide", () => {
        const button = open();
        expect(button.className).toContain("min-h-11");
        for (const radio of screen.getAllByRole("radio")) {
            expect(radio.className).toContain("min-h-11");
            expect(radio.className).toContain("min-w-11");
        }
    });
});
