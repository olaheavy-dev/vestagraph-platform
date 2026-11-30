import { render, screen } from "@testing-library/react";
import SiteLayout from "./layout";

describe("SiteLayout", () => {
    it("wraps every page in a skip link, header, one main landmark with id main, and footer", () => {
        render(
            <SiteLayout>
                <h1>Page</h1>
            </SiteLayout>,
        );
        expect(screen.getByRole("banner")).toBeInTheDocument();
        const main = screen.getByRole("main");
        expect(main).toHaveAttribute("id", "main");
        expect(main).toContainElement(screen.getByRole("heading", { name: "Page" }));
        expect(screen.getByRole("contentinfo")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Skip to main content" })).toHaveAttribute(
            "href",
            "#main",
        );
    });
});
