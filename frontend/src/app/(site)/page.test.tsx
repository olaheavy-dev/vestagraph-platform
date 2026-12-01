import { render, screen } from "@testing-library/react";
import Home from "./page";

describe("Home", () => {
    it("has one main heading", () => {
        render(<Home />);
        expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    });

    it("lays the bands in the board's order: page, cream, page, page, cream (L-26)", () => {
        const { container } = render(<Home />);
        const bands = [...container.querySelectorAll("[data-band]")];
        expect(bands.map((b) => b.getAttribute("data-band"))).toEqual([
            "page",
            "cream",
            "page",
            "page",
            "cream",
        ]);
        // Data from sits in the first band under the hero; How it works and the photo in the first cream band;
        // Coming next and Questions in the last.
        const headings = (band: Element) =>
            [...band.querySelectorAll("h1, h2")].map((h) => h.textContent);
        expect(headings(bands[0]!)).toContain("Official and open sources, named on every fact");
        expect(headings(bands[1]!)).toContain("How it works");
        expect(bands[1]!.querySelector("figure img")).not.toBeNull();
        expect(headings(bands[4]!)).toContain("Questions");
    });
});
