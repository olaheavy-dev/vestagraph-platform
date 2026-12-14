import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { DisplayChoicesProvider } from "./DisplayChoices";
import { PhoneMenu } from "./PhoneMenu";

const path = { current: "/" };
vi.mock("next/navigation", () => ({ usePathname: () => path.current }));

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

    it("opens a sheet with the Main nav's three links and the Display choices (W2-3, FE-123)", () => {
        open();
        const dialog = screen.getByRole("dialog", { name: "Menu" });
        expect(
            within(dialog)
                .getAllByRole("link")
                .map((a) => a.textContent),
        ).toEqual(["Check an area", "How it works", "About the data"]);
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

    it("marks the current page's link in the sheet with aria-current=page (FE-123)", () => {
        path.current = "/area";
        open();
        const dialog = screen.getByRole("dialog", { name: "Menu" });
        expect(within(dialog).getByRole("link", { current: "page" })).toHaveTextContent(
            "Check an area",
        );
        path.current = "/";
    });

    it("closes when a link is chosen", () => {
        open();
        fireEvent.click(screen.getByRole("link", { name: "How it works" }));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("moves focus to the main landmark once a chosen link has changed the page", () => {
        path.current = "/";
        const main = document.createElement("main");
        main.id = "main";
        main.tabIndex = -1;
        document.body.append(main);
        const { rerender } = render(
            <DisplayChoicesProvider>
                <PhoneMenu />
            </DisplayChoicesProvider>,
        );
        fireEvent.click(screen.getByRole("button", { name: "Menu" }));
        fireEvent.click(screen.getByRole("link", { name: "How it works" }));
        expect(main).not.toHaveFocus();
        path.current = "/how-it-works";
        act(() => {
            rerender(
                <DisplayChoicesProvider>
                    <PhoneMenu />
                </DisplayChoicesProvider>,
            );
        });
        expect(main).toHaveFocus();
        main.remove();
        path.current = "/";
    });

    it("leaves focus alone after a modifier click, which opens a new tab instead", () => {
        path.current = "/";
        const main = document.createElement("main");
        main.id = "main";
        main.tabIndex = -1;
        document.body.append(main);
        const { rerender } = render(
            <DisplayChoicesProvider>
                <PhoneMenu />
            </DisplayChoicesProvider>,
        );
        fireEvent.click(screen.getByRole("button", { name: "Menu" }));
        fireEvent.click(screen.getByRole("link", { name: "How it works" }), { ctrlKey: true });
        // A later page change made some other way must not pull focus to main.
        path.current = "/about-the-data";
        act(() => {
            rerender(
                <DisplayChoicesProvider>
                    <PhoneMenu />
                </DisplayChoicesProvider>,
            );
        });
        expect(main).not.toHaveFocus();
        main.remove();
        path.current = "/";
    });

    it("leaves focus alone after the current page's own link, which does not change the page", () => {
        path.current = "/how-it-works";
        const main = document.createElement("main");
        main.id = "main";
        main.tabIndex = -1;
        document.body.append(main);
        const { rerender } = render(
            <DisplayChoicesProvider>
                <PhoneMenu />
            </DisplayChoicesProvider>,
        );
        fireEvent.click(screen.getByRole("button", { name: "Menu" }));
        fireEvent.click(screen.getByRole("link", { name: "How it works" }));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        // A later page change made some other way must not pull focus to main.
        path.current = "/about-the-data";
        act(() => {
            rerender(
                <DisplayChoicesProvider>
                    <PhoneMenu />
                </DisplayChoicesProvider>,
            );
        });
        expect(main).not.toHaveFocus();
        main.remove();
        path.current = "/";
    });
});
