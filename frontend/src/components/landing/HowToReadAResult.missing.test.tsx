import { render, screen, within } from "@testing-library/react";
import { vi } from "vitest";

// When the data holds nothing, the card says "Not known": never blank, never a favourable value (rule 7).
vi.mock("@/lib/sample-school", () => ({
    QUALITY_LABEL: "Quality of education",
    sampleSchool: () => ({
        name: undefined,
        distance: undefined,
        inspected: undefined,
        sourceName: undefined,
        sourceUrl: undefined,
        quality: undefined,
        inspectionSourceName: undefined,
        postcode: undefined,
    }),
}));

import { HowToReadAResult } from "./HowToReadAResult";

describe("HowToReadAResult with no data", () => {
    it("says Not known for every missing value", () => {
        render(<HowToReadAResult />);
        const card = screen.getByRole("article", { name: /schools/i });
        // name, inspected, distance, quality and source
        expect(within(card).getAllByText("Not known")).toHaveLength(5);
        expect(card.querySelector("[data-well]")).toHaveTextContent(
            /Quality of education\s*Not known/,
        );
        expect(card.querySelector("[data-stamp]")).toHaveTextContent("Not known");
    });
});
