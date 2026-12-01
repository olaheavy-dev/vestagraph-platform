import { render, screen, within } from "@testing-library/react";
import { PLACEHOLDERS } from "@/lib/placeholders";
import Accessibility from "./page";

// A11Y-01 to A11Y-07: the page's structure and words. The words come from public-pages.feature (see the page's comment).
describe("Accessibility page", () => {
    it("page_rendered_hasOneH1Accessibility", () => {
        render(<Accessibility />);
        expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
        expect(
            screen.getByRole("heading", { level: 1, name: "Accessibility" }),
        ).toBeInTheDocument();
    });

    it("page_rendered_statesTheAimAsWcag22AaAndLinksTheStandard", () => {
        render(<Accessibility />);
        expect(screen.getByText(/aim is to meet WCAG 2\.2 level AA/)).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "W3C" })).toHaveAttribute(
            "href",
            "https://www.w3.org/TR/WCAG22/",
        );
    });

    it("page_rendered_saysNotTestedYet", () => {
        render(<Accessibility />);
        expect(screen.getByText(/has not been tested yet/)).toBeInTheDocument();
    });

    it("page_rendered_showsTheTwoPlaceholdersFromPlaceholdersAsPlaceholders", () => {
        render(<Accessibility />);
        for (const text of [PLACEHOLDERS.testingToComplete, PLACEHOLDERS.contactToAdd]) {
            const box = screen.getByText(text);
            expect(box).toHaveAttribute("data-placeholder");
            expect(box).not.toHaveAttribute("data-draft");
            expect(box.previousElementSibling).toHaveTextContent("Placeholder");
        }
        expect(document.querySelectorAll("[data-placeholder]")).toHaveLength(2);
    });

    it("page_rendered_neverClaimsConformanceOrNamesARouteOrRegulator", () => {
        render(<Accessibility />);
        const text = document.body.textContent ?? "";
        expect(text).not.toMatch(
            /\b(conforms?|complies|complies with|compliant|meets|accessible to everyone|regulator|complaint|complaints|law|legal|enforcement)\b/i,
        );
        expect(text).not.toMatch(/@|\d{5}|https?:\/\/(?!www\.w3\.org)/);
    });

    it("page_rendered_linksBackToTheLandingPage", () => {
        render(<Accessibility />);
        expect(screen.getByRole("link", { name: "← Back to Vestagraph" })).toHaveAttribute(
            "href",
            "/",
        );
    });

    it("page_rendered_hasSectionsAsRegions", () => {
        render(<Accessibility />);
        const regions = screen.getAllByRole("region");
        expect(regions.length).toBeGreaterThan(0);
        for (const region of regions) within(region).getByRole("heading", { level: 2 });
    });
});
