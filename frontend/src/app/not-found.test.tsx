import { render, screen, within } from "@testing-library/react";
import NotFound from "./not-found";

describe("the 404 page", () => {
    it("sits inside the site shell and keeps its message", () => {
        render(<NotFound />);
        expect(screen.getByRole("banner")).toBeInTheDocument();
        expect(screen.getByRole("main")).toContainElement(
            screen.getByRole("heading", { level: 1, name: "Page not found" }),
        );
        expect(screen.getByRole("contentinfo")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Skip to main content" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Go to the home page" })).toHaveAttribute(
            "href",
            "/",
        );
        expect(
            screen.getByText(
                "There is nothing at this address. It may have moved, or the link may be wrong.",
            ),
        ).toBeInTheDocument();
    });

    it("shows the 404 pill and the street illustration as decoration (#608)", () => {
        render(<NotFound />);
        const main = screen.getByRole("main");
        expect(within(main).getByText("404")).toBeInTheDocument();
        const img = main.querySelector('img[src="/images/not-found-street.webp"]');
        expect(img).not.toBeNull();
        expect(img).toHaveAttribute("alt", "");
        expect(img).toHaveAttribute("width", "960");
        expect(img).toHaveAttribute("height", "679");
    });

    it("offers three ways on under 'Or jump straight to', and no back link (#608)", () => {
        render(<NotFound />);
        const main = screen.getByRole("main");
        const heading = within(main).getByRole("heading", {
            level: 2,
            name: "Or jump straight to",
        });
        const section = heading.closest("section")!;
        const links = within(section).getAllByRole("link");
        expect(links.map((a) => [a.getAttribute("href"), a.closest("h3")?.textContent])).toEqual([
            ["/area", "Check an area"],
            ["/energy-certificate", "Energy certificate"],
            ["/how-it-works", "How it works"],
        ]);
        // The energy card promises only what the page can do while the register is not connected (FE-114).
        expect(links[1]!.closest("li")).toHaveTextContent(
            "Only the sample certificates can be shown while the register is not connected.",
        );
        expect(within(main).queryByRole("link", { name: /Back to Vestagraph/ })).toBeNull();
        // One h1 only.
        expect(within(main).getAllByRole("heading", { level: 1 })).toHaveLength(1);
    });

    it("draws a map pin, a bolt and a speech square on the three cards (FE-121 (1))", () => {
        render(<NotFound />);
        const section = screen
            .getByRole("heading", { level: 2, name: "Or jump straight to" })
            .closest("section")!;
        const icons = within(section)
            .getAllByRole("listitem")
            .map((li) => li.querySelector("svg[data-icon]"));
        expect(icons.map((svg) => svg?.getAttribute("data-icon"))).toEqual([
            "source-map",
            "bolt",
            "speech-square",
        ]);
        for (const svg of icons) expect(svg).toHaveAttribute("aria-hidden", "true");
    });
});
