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

    it("page_rendered_hasTheBoardsIntroAndHeadings", () => {
        render(<Accessibility />);
        // AC-1 and W6-3 (a): the intro and the "Where we are" heading are the board's.
        expect(
            screen.getByText("What we aim for, where we are, and how to tell us about a problem."),
        ).toBeInTheDocument();
        const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
        expect(headings).toEqual([
            "Our aim",
            "Where we are",
            "Test results and known issues",
            "Report an accessibility problem",
        ]);
    });

    it("page_rendered_statesTheAimAsWcag22AaAndLinksTheStandardOnItsOwnLine", () => {
        render(<Accessibility />);
        expect(
            screen.getByText(
                "The aim for Vestagraph is to meet WCAG 2.2 level AA, the Web Content Accessibility Guidelines.",
            ),
        ).toBeInTheDocument();
        // AC-3: a stand-alone external arrow link, named for a screen reader as opening in a new tab.
        const link = screen.getByRole("link", { name: /^W3C: WCAG 2\.2 \(opens w3\.org\)/ });
        expect(link).toHaveAttribute("href", "https://www.w3.org/TR/WCAG22/");
        expect(link).toHaveAttribute("target", "_blank");
        expect(link.className).toContain("arrow-link");
        expect(link).toHaveTextContent("↗");
        expect(link.parentElement).toBe(screen.getByRole("region", { name: "Our aim" }));
    });

    it("page_rendered_saysNotTestedYet", () => {
        render(<Accessibility />);
        expect(screen.getByText(/has not been tested yet/)).toBeInTheDocument();
    });

    it("page_rendered_showsTheTwoPlaceholdersFromPlaceholdersInTheBoxWithTheirLabels", () => {
        render(<Accessibility />);
        const wanted = [
            [PLACEHOLDERS.testingToComplete, "Placeholder · Test results and known issues"],
            [PLACEHOLDERS.contactToAdd, "Placeholder · Contact"],
        ] as const;
        for (const [text, label] of wanted) {
            const box = screen.getByText(text);
            expect(box).toHaveAttribute("data-placeholder");
            expect(box).not.toHaveAttribute("data-draft");
            // PR-2: the label is inside the same box as the text.
            expect(box.closest("[data-placeholder-box]")).toHaveTextContent(label);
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
