import { render, screen, within } from "@testing-library/react";
import { FOOTER_LINKS } from "./footer-links";
import { SiteFooter } from "./SiteFooter";

const EXPECTED = [
    { href: "/how-it-works", label: "How it works" },
    { href: "/about-the-data", label: "About the data" },
    { href: "/use-in-chatgpt-or-claude", label: "Use in ChatGPT or Claude" },
    { href: "/privacy", label: "Privacy notice" },
    { href: "/accessibility", label: "Accessibility" },
];

describe("SiteFooter", () => {
    it("lists the five links in the agreed order (HOWTO-31, LAND-25)", () => {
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
});
