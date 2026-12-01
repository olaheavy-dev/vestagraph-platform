import { render, screen } from "@testing-library/react";
import { SiteHeader } from "./SiteHeader";

describe("SiteHeader", () => {
    it("shows the wordmark in lower case as a link to the home page", () => {
        render(<SiteHeader />);
        const link = screen.getByRole("link", { name: "vestagraph" });
        expect(link).toHaveAttribute("href", "/");
        expect(screen.getByRole("banner")).toContainElement(link);
    });

    it("holds the Display button", () => {
        render(<SiteHeader />);
        expect(screen.getByRole("button", { name: "Display" })).toBeInTheDocument();
    });
});
