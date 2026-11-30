import { render, screen } from "@testing-library/react";
import { SiteHeader } from "./SiteHeader";

describe("SiteHeader", () => {
    it("shows the wordmark in lower case as a link to the home page", () => {
        render(<SiteHeader />);
        const link = screen.getByRole("link", { name: "vestagraph" });
        expect(link).toHaveAttribute("href", "/");
        expect(screen.getByRole("banner")).toContainElement(link);
    });

    it("holds the theme and text size controls", () => {
        render(<SiteHeader />);
        expect(screen.getByRole("radiogroup", { name: "Theme" })).toBeInTheDocument();
        expect(screen.getByRole("radiogroup", { name: "Text size" })).toBeInTheDocument();
    });
});
