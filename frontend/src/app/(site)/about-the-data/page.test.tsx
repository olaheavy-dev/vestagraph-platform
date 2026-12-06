import { render, screen, within } from "@testing-library/react";
import { aboutTheData } from "@/lib/about-data";
import AboutTheData from "./page";

// ABOUT-01 to ABOUT-09 (docs/specs/pilot/about-the-data.feature): the page's structure. Its rows come from the sample data, not from this test.
describe("About the data page", () => {
    it("page_rendered_hasOneH1TheBoardsIntroAndTheSampleDataLabel", () => {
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
    });

    it("page_rendered_putsEachTopicNameInAnH2SoHeadingsDoNotSkipALevel", () => {
        render(<AboutTheData />);
        const names = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
        expect(names).toEqual(aboutTheData().map((row) => row.name));
        // Valid HTML: a heading inside a summary sits in a div, not a span.
        for (const h2 of document.querySelectorAll("summary h2"))
            expect(h2.parentElement?.tagName).toBe("DIV");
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
        // A record's own "What it can’t tell you" sentence may name a word to deny it (green space: "not … open, safe, clean"), so those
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
