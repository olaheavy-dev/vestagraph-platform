import { render, screen, within } from "@testing-library/react";
import { SiteHeader } from "./SiteHeader";

const path = vi.hoisted(() => ({ current: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => path.current }));

describe("SiteHeader", () => {
    afterEach(() => {
        path.current = "/";
    });

    it("names the brand link Vestagraph home, with the mark hidden from screen readers (H-1)", () => {
        render(<SiteHeader />);
        const link = screen.getByRole("link", { name: "Vestagraph home" });
        expect(link).toHaveAttribute("href", "/");
        expect(screen.getByRole("banner")).toContainElement(link);
        expect(link.querySelector(".brand-mark")).toHaveAttribute("aria-hidden", "true");
        // The Lit doorway mark (T2) fills the box the header sizes.
        const mark = link.querySelector(".brand-mark [data-brand-mark]");
        expect(mark).toHaveAttribute("width", "100%");
    });

    it("holds the Display button, named Display: theme and text size", () => {
        render(<SiteHeader />);
        const button = screen.getByRole("button", { name: "Display: theme and text size" });
        expect(button).toHaveTextContent("Display");
    });

    it("is the same header on every page, with no landing or inner variant (FE-123)", () => {
        const { unmount } = render(<SiteHeader />);
        expect(screen.getByRole("banner")).not.toHaveAttribute("data-variant");
        unmount();
        path.current = "/how-it-works";
        render(<SiteHeader />);
        expect(screen.getByRole("banner")).not.toHaveAttribute("data-variant");
    });

    it("has a Main nav with Check an area, How it works and About the data, and a Menu button (H-3, H-4, FE-123)", () => {
        render(<SiteHeader />);
        const nav = screen.getByRole("navigation", { name: "Main" });
        expect(
            within(nav)
                .getAllByRole("link")
                .map((a) => [a.textContent, a.getAttribute("href")]),
        ).toEqual([
            ["Check an area", "/area"],
            ["How it works", "/how-it-works"],
            ["About the data", "/about-the-data"],
        ]);
        // On the landing no link is the current page.
        expect(within(nav).queryByRole("link", { current: "page" })).toBeNull();
        expect(screen.getByRole("button", { name: "Menu" })).toBeInTheDocument();
    });

    it("gives an inner page the same Main nav, the Display button and the Menu (#609, FE-123)", () => {
        path.current = "/privacy";
        render(<SiteHeader />);
        const nav = screen.getByRole("navigation", { name: "Main" });
        expect(
            within(nav)
                .getAllByRole("link")
                .map((a) => a.getAttribute("href")),
        ).toEqual(["/area", "/how-it-works", "/about-the-data"]);
        expect(
            screen.getByRole("button", { name: "Display: theme and text size" }),
        ).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Menu" })).toBeInTheDocument();
        // Rule 1: the header links only to pages that exist; no "City Explorer" until it has a page (HOWTO-36).
        expect(screen.queryByRole("link", { name: /City Explorer/ })).toBeNull();
    });

    it.each([
        ["/area", "Check an area"],
        ["/how-it-works", "How it works"],
        ["/about-the-data", "About the data"],
    ])("on %s marks %s as the current page in the Main nav (FE-123)", (pathname, label) => {
        path.current = pathname;
        render(<SiteHeader />);
        const nav = screen.getByRole("navigation", { name: "Main" });
        expect(within(nav).getByRole("link", { current: "page" })).toHaveTextContent(label);
    });
});
