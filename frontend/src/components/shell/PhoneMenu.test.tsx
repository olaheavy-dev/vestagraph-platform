import { fireEvent, render, screen, within } from "@testing-library/react";
import { DisplayChoicesProvider } from "./DisplayChoices";
import { PhoneMenu } from "./PhoneMenu";

function press(el: HTMLElement, key: string) {
    fireEvent.keyDown(el, { key });
    fireEvent.keyUp(el, { key });
}

function open() {
    render(
        <DisplayChoicesProvider>
            <PhoneMenu />
        </DisplayChoicesProvider>,
    );
    const button = screen.getByRole("button", { name: "Menu" });
    button.focus();
    fireEvent.click(button);
    return button;
}

describe("PhoneMenu", () => {
    afterEach(() => {
        document.documentElement.removeAttribute("data-theme");
        document.documentElement.removeAttribute("data-text-size");
    });

    it("opens a sheet with the two links and the Display choices (W2-3)", () => {
        open();
        const dialog = screen.getByRole("dialog", { name: "Menu" });
        expect(
            within(dialog)
                .getAllByRole("link")
                .map((a) => a.textContent),
        ).toEqual(["How it works", "About the data"]);
        expect(within(dialog).getByRole("radiogroup", { name: "Theme" })).toBeInTheDocument();
        expect(within(dialog).getByRole("radiogroup", { name: "Text size" })).toBeInTheDocument();
    });

    it("applies a Display choice made inside the sheet", () => {
        open();
        fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
        expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    });

    it("closes with Escape and returns focus to the Menu button", () => {
        const button = open();
        press(screen.getByRole("dialog"), "Escape");
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(button).toHaveFocus();
    });

    it("closes when a link is chosen", () => {
        open();
        fireEvent.click(screen.getByRole("link", { name: "How it works" }));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
});
