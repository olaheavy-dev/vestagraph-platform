import { render, screen, within } from "@testing-library/react";
import { FOOTER_LINKS, FOOTER_NOTE } from "./footer-links";
import { SiteFooter } from "./SiteFooter";

const EXPECTED = [
    { href: "/how-it-works", label: "How it works" },
    { href: "/about-the-data", label: "About the data" },
    { href: "/privacy", label: "Privacy notice" },
    { href: "/use-in-chatgpt-or-claude", label: "Use in ChatGPT or Claude" },
];

describe("SiteFooter", () => {
    it("lists the four links in the board's order (FE-98, amending HOWTO-31)", () => {
        expect(FOOTER_LINKS).toEqual(EXPECTED);
    });

    it("renders each link with its label and address, in a labelled footer navigation", () => {
        render(<SiteFooter />);
        const nav = screen.getByRole("navigation", { name: "Footer" });
        const links = within(nav).getAllByRole("link");
        expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual(
            EXPECTED.map(({ label, href }) => [label, href]),
        );
        expect(screen.getByRole("contentinfo")).toContainElement(nav);
    });

    it("shows the early-development line on every page, and no OpenStreetMap, AI-photo or design-frame text", () => {
        render(<SiteFooter />);
        expect(FOOTER_NOTE).toBe(
            "Vestagraph is in early development. Covers England only for now.",
        );
        const footer = screen.getByRole("contentinfo");
        expect(footer).toHaveTextContent(FOOTER_NOTE);
        expect(footer).not.toHaveTextContent(/OpenStreetMap|AI-generated|Design frame/);
    });

    it("is one footer for every page, with no landing or inner variant (#609)", () => {
        render(<SiteFooter />);
        expect(screen.getByRole("contentinfo")).not.toHaveAttribute("data-variant");
    });
});
