import { render, screen, within } from "@testing-library/react";
import { sampleSchool } from "@/lib/sample-school";
import { HowToReadAResult } from "./HowToReadAResult";

describe("HowToReadAResult", () => {
    it("labels the Schools card Sample (LAND-09)", () => {
        render(<HowToReadAResult />);
        const card = screen.getByRole("article", { name: /schools/i });
        expect(within(card).getByText("Sample")).toBeInTheDocument();
    });

    it("callout 4 reads How we got this with the approved sentence (LAND-13)", () => {
        render(<HowToReadAResult />);
        expect(screen.getByText("How we got this")).toBeInTheDocument();
        expect(
            screen.getByText(
                "At the bottom of every result: a short note on how this search was worked out. The full method and what each source can't tell you are on About the data.",
            ),
        ).toBeInTheDocument();
        // Callout 4 is the fourth numbered callout and holds no link of its own.
        const callout = screen.getByText("How we got this").closest("li");
        expect(callout?.querySelector("a")).toBeNull();
    });

    it("shows callouts 1 to 3 as values only, with no label words and no typed link", () => {
        const { container } = render(<HowToReadAResult />);
        expect(screen.queryByText(/^(distance|inspection|source)$/i)).toBeNull();
        expect(screen.queryByRole("link")).toBeNull(); // the sample record carries no citation URL
        const school = sampleSchool();
        expect(container.textContent).toContain(school.distance ?? "missing");
        expect(container.textContent).toContain(school.inspected ?? "missing");
        expect(container.textContent).toContain(school.sourceName ?? "missing");
    });

    it("has no How we got this row inside the sample card (LAND-13)", () => {
        render(<HowToReadAResult />);
        const card = screen.getByRole("article", { name: /schools/i });
        expect(within(card).queryByText(/how we got this/i)).toBeNull();
    });

    it("lets a screen reader hear each sample value once", () => {
        render(<HowToReadAResult />);
        const school = sampleSchool();
        for (const value of [school.distance, school.inspected, school.sourceName]) {
            const matches = screen.getAllByText(value ?? "Not known");
            const heard = matches.filter((el) => el.closest('[aria-hidden="true"]') === null);
            expect(matches).toHaveLength(2);
            expect(heard).toHaveLength(1);
        }
    });
});
