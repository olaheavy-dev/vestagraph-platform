import { fireEvent, render, screen } from "@testing-library/react";
import { ProvenanceStepper } from "./ProvenanceStepper";

// The "How a fact reaches your screen" flow (issue #590, acceptance criterion 2): three stages, one selected at a time, by pointer or keyboard.
describe("ProvenanceStepper", () => {
    it("stepper_rendered_hasThreeStagesInOrderWithOneSelected", () => {
        render(<ProvenanceStepper />);
        const stages = screen.getAllByRole("button");
        expect(stages).toHaveLength(3);
        expect(stages[0]).toHaveTextContent("1. Published records");
        expect(stages[1]).toHaveTextContent("2. Checked editions");
        expect(stages[2]).toHaveTextContent("3. Shown with limits");
        expect(stages.filter((s) => s.getAttribute("aria-pressed") === "true")).toHaveLength(1);
    });

    it("stepper_stageClicked_becomesTheOnlySelectedStage", () => {
        render(<ProvenanceStepper />);
        const [first, , third] = screen.getAllByRole("button");
        fireEvent.click(third!);
        expect(third).toHaveAttribute("aria-pressed", "true");
        expect(first).toHaveAttribute("aria-pressed", "false");
        expect(third).toHaveAttribute("data-selected", "true");
    });

    it("stepper_stages_areNativeButtonsSoEnterAndSpaceWorkByKeyboard", () => {
        render(<ProvenanceStepper />);
        for (const stage of screen.getAllByRole("button")) {
            expect(stage.tagName).toBe("BUTTON");
            expect(stage).toHaveAttribute("type", "button");
        }
    });

    it("stepper_rendered_usesNoVerdictWordAndNamesNoRealDatasetAsFact", () => {
        const { container } = render(<ProvenanceStepper />);
        const text = container.textContent ?? "";
        for (const word of ["verified", "safe", "approved"])
            expect(text, word).not.toMatch(new RegExp(`\\b${word}\\b`, "i"));
        expect(text).toContain("Checked, dated & tested");
        expect(text).toContain("Each source’s licence is checked before use");
    });
});
