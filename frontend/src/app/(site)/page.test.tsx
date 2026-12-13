import { render, screen } from "@testing-library/react";
import Home from "./page";

describe("Home", () => {
    it("has one main heading", () => {
        render(<Home />);
        expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    });

    it("has three deliberate surfaces, not seven stripes: forest hero, paper, showcase, paper (#581)", () => {
        const { container } = render(<Home />);
        const page = container.querySelector("[data-landing]")!;
        expect(page).toHaveClass("landing");
        expect(page.querySelectorAll(".land-hero")).toHaveLength(1);
        expect(page.querySelectorAll("[data-surface=showcase]")).toHaveLength(1);
        expect(page.querySelectorAll("[data-surface=paper]")).toHaveLength(2);
        // No cream band is left on the landing.
        expect(container.querySelector("[data-band], .bg-band")).toBeNull();
    });

    it("keeps the review's section order: evidence before sources, then How it works, showcase, Questions (#581)", () => {
        render(<Home />);
        const names = screen
            .getAllByRole("heading", { level: 2 })
            .map((h) => h.textContent)
            .filter((text) => text !== "Remember postcodes on this device");
        expect(names).toEqual([
            "Every fact comes with its context",
            "Official and open sources, named on every fact",
            "How it works",
            "Use Vestagraph in ChatGPT or Claude",
            "Found a home you like?",
            "Questions",
        ]);
    });

    it("shows no uppercase eyebrow and no middot pill in the page's own text (#581)", () => {
        const { container } = render(<Home />);
        for (const text of [
            "HOW TO READ A RESULT",
            "DATA FROM",
            "IN YOUR OWN ASSISTANT",
            "COMING NEXT · NOT AVAILABLE YET",
        ]) {
            expect(container).not.toHaveTextContent(text);
        }
        expect(container.querySelector(".eyebrow")).toBeNull();
    });

    it("puts the terraced street directly below How it works, as a full-width photo (#581)", () => {
        const { container } = render(<Home />);
        const section = container.querySelector("section[aria-labelledby=how-it-works]")!;
        const street = [...section.querySelectorAll("figure")].at(-1)!;
        expect(street.querySelector("img")).toHaveAttribute(
            "src",
            "/images/01-terraced-street-800.jpg",
        );
    });
});
