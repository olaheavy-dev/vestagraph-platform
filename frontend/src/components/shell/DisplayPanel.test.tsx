import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { sampleSchool } from "@/lib/sample-school";
import { DisplayPanel } from "./DisplayPanel";

function press(el: HTMLElement, key: string) {
    fireEvent.keyDown(el, { key });
    fireEvent.keyUp(el, { key });
}

function open() {
    render(<DisplayPanel preview={sampleSchool().distance} />);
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

    it("shows the half-circle icon beside the visible word Display (H-5)", () => {
        render(<DisplayPanel />);
        const button = screen.getByRole("button", { name: "Display: theme and text size" });
        expect(button).toHaveTextContent("Display");
        expect(button.querySelector("svg circle")).not.toBeNull();
        expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    });

    it("shows the hint, the preview from the data and the corrected note (W7-1, D-3, DW-2)", () => {
        open();
        const dialog = screen.getByRole("dialog", { name: "Display" });
        expect(
            within(dialog).getByText("Device follows your phone or computer’s setting."),
        ).toBeInTheDocument();
        expect(
            within(dialog).getByText(
                "For now these choices last until you close or reload the page. Remembering them needs a privacy check first.",
            ),
        ).toBeInTheDocument();
        const preview = within(dialog).getByText(/^Preview:/);
        expect(preview).toHaveTextContent(`Preview: ${sampleSchool().distance}`);
    });

    it("shows 'Not known' when the data has no preview figure (rule 7, never a blank or zero)", () => {
        render(<DisplayPanel />);
        fireEvent.click(screen.getByRole("button", { name: "Display: theme and text size" }));
        expect(screen.getByText(/^Preview:/)).toHaveTextContent("Preview: Not known");
    });

    it("sets the legends at 16 px and 600 (D-2)", () => {
        open();
        for (const name of ["Theme", "Text size"]) {
            const legend = screen.getByText(name, { selector: "span" });
            expect(legend.className).toContain("text-base");
            expect(legend.className).toContain("font-semibold");
        }
    });

    it("sets the hint in the tertiary text colour and the preview at 22 px (board details)", () => {
        open();
        const hint = screen.getByText("Device follows your phone or computer’s setting.");
        expect(hint.className).toContain("text-(--color-text-tertiary)");
        const figure = screen.getByText(`${sampleSchool().distance}`, { selector: "span" });
        expect(figure.className).toContain("text-[1.375rem]");
    });

    it("marks the selected option with data-selected", () => {
        open();
        expect(screen.getByRole("radio", { name: "Device" })).toHaveAttribute("data-selected");
        expect(screen.getByRole("radio", { name: "Light" })).not.toHaveAttribute("data-selected");
    });
});

describe("DisplayPanel below md (D-1, DW-1)", () => {
    beforeEach(() => {
        vi.stubGlobal("matchMedia", (query: string) => ({
            matches: false, // min-width: 48rem does not match: a phone
            media: query,
            addEventListener: () => {},
            removeEventListener: () => {},
        }));
    });
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("opens a bottom sheet with a visible Display heading and a Close button", () => {
        open();
        const dialog = screen.getByRole("dialog", { name: "Display" });
        expect(within(dialog).getByRole("heading", { name: "Display" })).toBeVisible();
        expect(within(dialog).getByRole("button", { name: "Close" })).toBeInTheDocument();
        expect(within(dialog).getByRole("radiogroup", { name: "Theme" })).toBeInTheDocument();
    });

    it("closes with the Close button and returns focus to the Display button", () => {
        const button = open();
        fireEvent.click(screen.getByRole("button", { name: "Close" }));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(button).toHaveFocus();
    });

    it("closes with Escape and returns focus to the Display button", () => {
        const button = open();
        press(screen.getByRole("dialog"), "Escape");
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(button).toHaveFocus();
    });
});

describe("client shell files (bundle size)", () => {
    it("never import sample-school, so its data stays out of every page's browser code", () => {
        const dir = __dirname;
        for (const file of readdirSync(dir)) {
            if (!/\.tsx?$/.test(file) || /\.test\./.test(file)) continue;
            const source = readFileSync(join(dir, file), "utf8");
            if (!/^["']use client["']/.test(source)) continue;
            expect(source, file).not.toMatch(/sample-school/);
        }
    });
});
