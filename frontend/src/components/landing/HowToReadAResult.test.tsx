import { render, screen, within } from "@testing-library/react";
import { stripSyntheticSuffix } from "@/lib/hero-places";
import { sampleSchool } from "@/lib/sample-school";
import { HowToReadAResult } from "./HowToReadAResult";

// The callouts' words are the founder's answer W5-1 (30 Nov 2026, "Use the board's"); curly apostrophes throughout (LW-11).
const CALLOUTS = [
    ["Straight-line distance", "From the postcode centre, not a walking route."],
    ["When it was inspected", "The date shows how old the judgement is. No made-up overall score."],
    [
        "Where it came from",
        "Every fact names its source, so you can check it yourself; dates are on About the data.",
    ],
    [
        "How we got this",
        "At the bottom of every result: a short note on how this search was worked out. The full method and what each source can’t tell you are on About the data.",
    ],
] as const;

describe("HowToReadAResult", () => {
    it("has the heading and a plain sentence in place of the uppercase eyebrow (LW-6, #581)", () => {
        render(<HowToReadAResult />);
        expect(screen.queryByText("HOW TO READ A RESULT")).toBeNull();
        expect(
            screen.getByText(
                "Every figure names the public record behind it, and a distance where it has one; dates are on About the data.",
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("heading", { level: 2, name: "Every fact comes with its context" }),
        ).toBeInTheDocument();
    });

    it("labels the Schools card Sample and names the area from the data (LAND-09, LW-7)", () => {
        render(<HowToReadAResult />);
        const card = screen.getByRole("article", { name: /schools/i });
        expect(within(card).getByText("Sample")).toBeInTheDocument();
        expect(within(card).getByText(/^Around NB1 4XY · sample$/)).toBeInTheDocument();
    });

    it("shows the school row, the quality well and the source stamp from the data (L-17, LW-8 to LW-10)", () => {
        render(<HowToReadAResult />);
        const school = sampleSchool();
        const card = screen.getByRole("article", { name: /schools/i });
        // The name is shown without the data's "(synthetic)" tag (R29); the stamp's own words say "Synthetic sample".
        expect(school.name).toMatch(/\(synthetic\)/);
        const name = card.querySelector("[data-school-name]");
        expect(name).toHaveTextContent(stripSyntheticSuffix(school.name!));
        expect(name?.textContent).not.toMatch(/synthetic/i);
        expect(sampleSchool().name).toMatch(/\(synthetic\)/);
        expect(within(card).getByText(school.inspected!)).toBeInTheDocument();
        expect(within(card).getByText(school.distance!)).toBeInTheDocument();
        const well = card.querySelector("[data-well]");
        expect(well).not.toBeNull();
        expect(well).toHaveTextContent(school.quality!.label);
        expect(well).toHaveTextContent(school.quality!.value);
        const stamp = card.querySelector("[data-stamp]");
        expect(stamp).toHaveTextContent(school.inspectionSourceName!);
        // The sample record carries no citation URL, so the stamp is not a link (FE-33).
        expect(within(card).queryByRole("link")).toBeNull();
    });

    it("has four numbered callouts with the founder's words (LW-9, LW-11)", () => {
        render(<HowToReadAResult />);
        const list = screen.getByRole("list", { name: "Every fact comes with its context" });
        const items = within(list).getAllByRole("listitem");
        expect(items).toHaveLength(4);
        CALLOUTS.forEach(([title, text], index) => {
            expect(items[index]).toHaveTextContent(title);
            expect(items[index]).toHaveTextContent(text);
            expect(items[index]?.textContent).toContain(String(index + 1));
        });
        // Callout 2 says there is no overall score: only that sentence is marked as a statement of what we never do (rule 4).
        const never = items[1]?.querySelectorAll("[data-never-statement]");
        expect(never).toHaveLength(1);
        expect(never?.[0]?.textContent).toBe("No made-up overall score.");
        for (const other of [0, 2, 3]) {
            expect(items[other]?.querySelector("[data-never-statement]")).toBeNull();
        }
        // Callout 4 holds no link of its own (LAND-13).
        expect(items[3]?.querySelector("a")).toBeNull();
    });

    it("lists the callouts as a list for every screen reader", () => {
        const { container } = render(<HowToReadAResult />);
        expect(container.querySelector("ol")).toHaveAttribute("role", "list");
    });

    it("has no How we got this row inside the sample card (LAND-13)", () => {
        render(<HowToReadAResult />);
        const card = screen.getByRole("article", { name: /schools/i });
        expect(within(card).queryByText(/how we got this/i)).toBeNull();
    });

    it("lets a screen reader hear each sample value once", () => {
        const { container } = render(<HowToReadAResult />);
        const school = sampleSchool();
        for (const value of [school.distance, school.inspected, school.inspectionSourceName]) {
            expect(screen.getAllByText(value!)).toHaveLength(1);
        }
        // The numbered markers inside the card and the leader lines are decoration.
        for (const marker of container.querySelectorAll("[data-marker]")) {
            expect(marker).toHaveAttribute("aria-hidden", "true");
        }
        expect(container.querySelector("svg[data-leaders]")).toHaveAttribute("aria-hidden", "true");
    });

    it("draws the isometric school pin as decoration (L-20)", () => {
        const { container } = render(<HowToReadAResult />);
        expect(container.querySelector("[data-school-pin] svg")).toHaveAttribute(
            "aria-hidden",
            "true",
        );
    });
});
