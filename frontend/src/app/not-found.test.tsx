import { render, screen } from "@testing-library/react";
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
        expect(screen.getByText(/There is nothing at this address/)).toBeInTheDocument();
    });
});
