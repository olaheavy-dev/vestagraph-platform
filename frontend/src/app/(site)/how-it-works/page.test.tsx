import { render, screen, within } from "@testing-library/react";
import HowItWorks from "./page";

// HOW-01 to HOW-12: the page's structure. The words come from public-pages.feature (see the page's comment).
const SECTIONS = [
    "What Vestagraph is",
    "Where the facts come from",
    "What it never does",
    "What “Not known” and the source stamp mean",
    "Explain this",
    "Use in ChatGPT or Claude",
    "Report a problem",
];

describe("How it works page", () => {
    it("page_rendered_hasOneH1AndALineSayingWhatItIsFor", () => {
        render(<HowItWorks />);
        expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
        expect(screen.getByRole("heading", { level: 1, name: "How it works" })).toBeInTheDocument();
        expect(
            screen.getByText(
                "What Vestagraph is, where its facts come from and what it will never do.",
            ),
        ).toBeInTheDocument();
    });

    it("page_rendered_hasSevenSectionsInTheDesignsOrderAndNoOthers", () => {
        render(<HowItWorks />);
        const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
        expect(headings).toEqual(SECTIONS);
        expect(screen.getAllByRole("region")).toHaveLength(7);
    });

    it("page_rendered_linksBackAndToTheOtherPages", () => {
        render(<HowItWorks />);
        const link = (name: string) => screen.getByRole("link", { name });
        expect(link("← Back to Vestagraph")).toHaveAttribute("href", "/");
        expect(link("About the data")).toHaveAttribute("href", "/about-the-data");
        expect(link("Use in ChatGPT or Claude")).toHaveAttribute(
            "href",
            "/use-in-chatgpt-or-claude",
        );
        expect(link("Privacy notice")).toHaveAttribute("href", "/privacy");
    });

    it("page_rendered_marksTheNeverSentencesAndOnlyThose", () => {
        const { container } = render(<HowItWorks />);
        const never = screen.getByRole("region", { name: "What it never does" });
        const marked = Array.from(container.querySelectorAll("[data-never-statement]"));
        expect(marked.length).toBeGreaterThan(0);
        for (const element of marked) expect(never).toContainElement(element as HTMLElement);
        expect(
            within(never).getByText(/never says a place or a home is “safe”/),
        ).toBeInTheDocument();
        expect(within(never).getByText(/never shown as zero/)).toBeInTheDocument();
    });

    it("page_rendered_hasNoImage", () => {
        const { container } = render(<HowItWorks />);
        expect(container.querySelectorAll("img, [role='img']")).toHaveLength(0);
    });

    it("page_rendered_namesTheThreeReasonsAndTheGapLines", () => {
        render(<HowItWorks />);
        const report = screen.getByRole("region", { name: "Report a problem" });
        for (const reason of ["Wrong", "Out of date", "Missing something"])
            expect(report).toHaveTextContent(`“${reason}”`);
        const gaps = screen.getByRole("region", {
            name: "What “Not known” and the source stamp mean",
        });
        expect(gaps).toHaveTextContent("“Not known right now”");
        expect(gaps).toHaveTextContent("“Not yet covered”");
    });
});
