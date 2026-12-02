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

    it("page_rendered_putsThePageLinksOnTheirOwnLinesAsArrowLinks", () => {
        render(<HowItWorks />);
        // HW-5 and W6-1: the three links stand alone after their sentences, not inside them.
        for (const [name, section] of [
            ["About the data", "Where the facts come from"],
            ["Use in ChatGPT or Claude", "Use in ChatGPT or Claude"],
            ["Privacy notice", "Report a problem"],
        ] as const) {
            const region = screen.getByRole("region", { name: section });
            const link = within(region).getByRole("link", { name });
            expect(link.className).toContain("arrow-link");
            expect(link.parentElement).toBe(region);
            expect(link).toHaveTextContent(`${name} →`);
        }
    });

    it("page_rendered_usesTheBoardsSentencesWhereALinkMovedAndTheApprovedOnesElsewhere", () => {
        render(<HowItWorks />);
        // W6-1 (a): HWW-2, 4 and 5 are the board's; HWW-1 and 3 stay as approved in copy review 4.
        const facts = screen.getByRole("region", { name: "Where the facts come from" });
        expect(facts).toHaveTextContent(
            "The facts come from named official and open sources. Each fact shows its source and date.",
        );
        expect(facts).not.toHaveTextContent("See About the data");
        const assistant = screen.getByRole("region", { name: "Use in ChatGPT or Claude" });
        expect(assistant).toHaveTextContent(
            "You can connect your own ChatGPT or Claude to Vestagraph’s public area and council facts.",
        );
        expect(assistant).not.toHaveTextContent("Read how at");
        const report = screen.getByRole("region", { name: "Report a problem" });
        expect(report).toHaveTextContent(
            "We only count reports for each fact, to see what needs checking. What is kept is in the Privacy notice.",
        );
        expect(
            screen.getByText(/You do not need an account to check an area\./),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/It never scores or ranks places\. It never gives a verdict/),
        ).toBeInTheDocument();
    });

    it("page_rendered_splitsTheNotYetCoveredParagraphIntoThree", () => {
        render(<HowItWorks />);
        // HW-6: the same words as approved, in the board's separate paragraphs (look only).
        const region = screen.getByRole("region", {
            name: "What “Not known” and the source stamp mean",
        });
        const paragraphs = Array.from(region.querySelectorAll("p")).map((p) => p.textContent);
        expect(paragraphs).toEqual([
            "“Not known right now” means we hold no figure for that fact and have not guessed one.",
            "“Not yet covered” means we do not cover that place or that topic yet.",
            "Wales, Scotland and Northern Ireland are not covered yet. A topic can also be not covered for a place in England.",
            "The source stamp on a fact shows where the fact came from, with a link to the source.",
        ]);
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
