import { render, screen, within } from "@testing-library/react";
import { aboutTheData } from "@/lib/about-data";
import AboutTheData from "./page";

// ABOUT-01 to ABOUT-11 (docs/specs/pilot/about-the-data.feature): the page's structure. Its rows come from the sample data, not from this test.
describe("About the data page", () => {
    it("page_rendered_hasOneH1TheIntroAndTheSampleDataLabel", () => {
        render(<AboutTheData />);
        expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
        expect(
            screen.getByRole("heading", { level: 1, name: "About the data" }),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                "Where each fact comes from, the date of the data we hold, how we use it and what it can’t tell you. The same for every postcode. Tap a topic to open it.",
            ),
        ).toBeInTheDocument();
        expect(screen.getByText("Sample data")).toBeInTheDocument();
        expect(
            screen.getByText(
                "The sources and dates below are those of the sample data, a made-up town. They are not a record of the real datasets.",
            ),
        ).toBeInTheDocument();
    });

    it("page_rendered_hasTheHeaderStripTheBannerWithoutCaptionAndTheCheckAnAreaHandoffs", () => {
        const { container } = render(<AboutTheData />);
        expect(screen.getByText(`${aboutTheData().length} topics documented`)).toBeInTheDocument();
        expect(screen.getByText("England-first public & open sources")).toBeInTheDocument();
        expect(screen.getByText("Sample data: a made-up town")).toBeInTheDocument();
        const photo = screen.getByRole("img");
        expect(photo.getAttribute("alt")).toMatch(/^Illustrative photo:/);
        expect(photo.closest("figure")?.querySelector("figcaption")).toBeNull();
        expect(screen.getByRole("link", { name: "← Back to Vestagraph" })).toHaveAttribute(
            "href",
            "/",
        );
        const toArea = screen
            .getAllByRole("link")
            .filter((link) => link.getAttribute("href") === "/area");
        // The breadcrumb row's "Check an area" and the hand-off card's button.
        expect(toArea).toHaveLength(2);
        expect(container.querySelectorAll("h1")).toHaveLength(1);
        // The hand-off card stacks, with a full-width button, until md (390 px visual review); the breadcrumb links are small and underlined.
        const handoff = container.querySelector(".about-handoff") as HTMLElement;
        expect(handoff.className).toContain("md:flex-row");
        expect(handoff.className).not.toContain("sm:flex-row");
        expect(screen.getByRole("link", { name: "← Back to Vestagraph" }).className).toContain(
            "underline",
        );
        // Checking a new postcode is closed until the live switch, so the card offers the sample only (rule 1).
        expect(screen.getByText("Try the synthetic sample on Check an area.")).toBeInTheDocument();
        expect(screen.queryByText(/check an England postcode/i)).toBeNull();
    });

    it("page_rendered_hasTheProvenanceFlowBeforeTheSampleNoticeAndTheRegister", () => {
        render(<AboutTheData />);
        const flow = screen.getByRole("heading", {
            level: 2,
            name: "How a fact reaches your screen",
        });
        const notice = screen.getByText("Sample data");
        const register = screen.getByRole("heading", { level: 2, name: "Source register" });
        const order = (a: Node, b: Node) =>
            Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
        expect(order(flow, notice)).toBe(true);
        expect(order(notice, register)).toBe(true);
        expect(screen.getAllByRole("button", { pressed: true })).toHaveLength(1);
    });

    it("page_rendered_putsEachTopicNameInAnH3UnderTheTwoH2SectionsSoHeadingsDoNotSkipALevel", () => {
        render(<AboutTheData />);
        expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
            "How a fact reaches your screen",
            "Source register",
        ]);
        const names = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
        expect(names).toEqual(aboutTheData().map((row) => row.name));
        // Valid HTML: a heading inside a summary sits in a div, not a span.
        for (const h3 of document.querySelectorAll("summary h3"))
            expect(h3.parentElement?.tagName).toBe("DIV");
    });

    it("page_rendered_hasOneClosedDisclosureForEachTopicWithSampleRecords", () => {
        render(<AboutTheData />);
        const rows = document.querySelectorAll("details");
        expect(rows).toHaveLength(aboutTheData().length);
        for (const row of rows) expect(row).not.toHaveAttribute("open");
        // A worked case: Getting around, from the NB1 4XY transport records.
        expect(screen.getByText("Getting around")).toBeInTheDocument();
        expect(screen.getAllByText("Data from 23 October 2026").length).toBeGreaterThan(0);
        expect(screen.getByText("Data from January 2025 and 23 October 2026")).toBeInTheDocument();
    });

    it("page_rendered_saysWhatIsNotRecordedForEverySource", () => {
        render(<AboutTheData />);
        const sources = aboutTheData().flatMap((row) => row.sources);
        expect(screen.getAllByText("Link not recorded yet")).toHaveLength(sources.length);
        expect(screen.getAllByText("Licence not recorded yet")).toHaveLength(sources.length);
        expect(screen.getAllByText("Attribution not recorded yet")).toHaveLength(sources.length);
        expect(screen.queryByText(/Open Government Licence/)).toBeNull();
    });

    it("page_rendered_showsTheRecordedLabelAndWhatItCannotTell", () => {
        render(<AboutTheData />);
        const row = screen.getByText("Getting around").closest("details") as HTMLElement;
        // The label shows in the closed row (under the date, as on the board) and again in the open row's source list.
        expect(
            within(row).getAllByText("Synthetic sample, shaped like the NaPTAN stop data"),
        ).toHaveLength(2);
        expect(
            within(row.querySelector("summary") as HTMLElement).getByText(
                "Synthetic sample, shaped like the NaPTAN stop data",
            ),
        ).toBeInTheDocument();
        expect(within(row).getByText("What it can’t tell you")).toBeInTheDocument();
        expect(
            within(row).getByText("What it can’t tell you").closest("[data-caveat-panel]"),
        ).not.toBeNull();
        expect(
            within(row).getByText(
                "Stop locations do not establish timetables, frequency, journey times, fares or step-free access.",
            ),
        ).toBeInTheDocument();
        expect(within(row).getByText("Coverage")).toBeInTheDocument();
        expect(within(row).getByText("Method")).toBeInTheDocument();
        // The record's own words, with only the first letter capitalised for display.
        expect(
            within(row).getByText("Straight-line from the postcode centre, synthetic"),
        ).toBeInTheDocument();
        expect(within(row).getByText("Routing over paths, synthetic")).toBeInTheDocument();
    });

    it("page_rendered_showsARecordsOwnLinkAsAnExternalLink", () => {
        render(<AboutTheData />);
        const link = screen.getByRole("link", {
            name: /Get a radon report for an address from UKradon \(paid\)/,
        });
        expect(link).toHaveAttribute("href", "https://www.ukradon.org/services/address_search");
        expect(link).toHaveAttribute("target", "_blank");
    });

    it("page_rendered_hasNoPlaceholderNoStatusWordAndNoVerdictWord", () => {
        const { container } = render(<AboutTheData />);
        expect(container.querySelector("[data-placeholder-box]")).toBeNull();
        // A record's own "What it can’t tell you" sentence may name a word to deny it (green space's "not … open, safe, clean" until DA-58), so those
        // paragraphs carry data-never-statement, as How it works' never-statements do, and are left out of the check (ABOUT-06).
        const clone = container.cloneNode(true) as HTMLElement;
        for (const quoted of clone.querySelectorAll("[data-never-statement]")) quoted.remove();
        const text = clone.textContent ?? "";
        for (const word of ["Cached", "Fallback", "Old", "Unavailable", "Live"])
            expect(text, word).not.toMatch(new RegExp(`\\b${word}\\b`));
        // Whole words (a record's own "Not a safety rating" is quoted as it is; ABOUT-06 names only these three).
        for (const word of ["verified", "safe", "approved"])
            expect(text, word).not.toMatch(new RegExp(`\\b${word}\\b`, "i"));
    });
});
