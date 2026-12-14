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

    it("sets the landing variant on / and the inner variant elsewhere", () => {
        const { unmount } = render(<SiteHeader />);
        expect(screen.getByRole("banner")).toHaveAttribute("data-variant", "landing");
        unmount();
        path.current = "/how-it-works";
        render(<SiteHeader />);
        expect(screen.getByRole("banner")).toHaveAttribute("data-variant", "inner");
    });

    it("has a Main nav with How it works and About the data, and a Menu button (H-3, H-4)", () => {
        render(<SiteHeader />);
        const nav = screen.getByRole("navigation", { name: "Main" });
        expect(
            within(nav)
                .getAllByRole("link")
                .map((a) => [a.textContent, a.getAttribute("href")]),
        ).toEqual([
            ["How it works", "/how-it-works"],
            ["About the data", "/about-the-data"],
        ]);
        expect(screen.getByRole("button", { name: "Menu" })).toBeInTheDocument();
    });

    it("gives an inner page the same Main nav and the Display button (#609, the landing v2 header on every page)", () => {
        path.current = "/privacy";
        render(<SiteHeader />);
        const nav = screen.getByRole("navigation", { name: "Main" });
        expect(
            within(nav)
                .getAllByRole("link")
                .map((a) => a.getAttribute("href")),
        ).toEqual(["/how-it-works", "/about-the-data"]);
        expect(
            screen.getByRole("button", { name: "Display: theme and text size" }),
        ).toBeInTheDocument();
        // Rule 1: the header links only to pages that exist; no "City Explorer" until it has a page (HOWTO-36 waits).
        expect(screen.queryByRole("link", { name: /City Explorer/ })).toBeNull();
    });
});
