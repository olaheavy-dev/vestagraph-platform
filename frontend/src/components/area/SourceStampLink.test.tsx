import { render, screen, within } from "@testing-library/react";
import { LevelLine, SourceStampLink, StampList } from "./SourceStampLink";

// The stamp is text, not a control (FE-107), and sits on its fact's level line (FE-127; founder, 16 Dec 2026: "Approve, inline
// everywhere (Recommended)", "Remove everywhere (Recommended)" for the 44 px minimum, "Keep verbatim (Recommended)" for the labels).
const naptan = {
    name: "Synthetic sample, shaped like the NaPTAN stop data",
    icon: "source-stop",
} as const;
const bods = {
    name: "Synthetic sample, shaped like the Bus Open Data Service timetable data",
    icon: "source-stop",
} as const;

describe("SourceStampLink (FE-107, FE-127)", () => {
    it("test_render_anyLabel_quotesTheLabelVerbatimWithNoMinimumHeightAndNoControl", () => {
        render(<SourceStampLink stamp={naptan} />);
        const stamp = document.querySelector("[data-stamp]") as HTMLElement;
        expect(stamp.textContent).toBe("Synthetic sample, shaped like the NaPTAN stop data");
        expect(stamp.className).not.toMatch(/min-h-/);
        expect(stamp.tagName).toBe("SPAN");
        expect(stamp.querySelector("a, button, [tabindex]")).toBeNull();
        // One 14 px icon, hidden from screen readers.
        const icons = stamp.querySelectorAll("svg");
        expect(icons).toHaveLength(1);
        expect(icons[0]).toHaveAttribute("aria-hidden", "true");
        expect(icons[0]).toHaveAttribute("width", "14");
    });

    it("test_render_anyLabel_keepsTheIconWithTheFirstWord", () => {
        render(<SourceStampLink stamp={naptan} />);
        const stamp = document.querySelector("[data-stamp]") as HTMLElement;
        const together = stamp.firstElementChild as HTMLElement;
        // One inline box (#682): the icon and the word wrap together, and the word may still break inside it on a narrow line.
        expect(together.className).toContain("inline-block");
        expect(together.className).toContain("max-w-full");
        expect(together.querySelector("svg")).not.toBeNull();
        expect(together.textContent).toBe("Synthetic");
    });

    it("test_render_oneWordLabel_quotesItWhole", () => {
        render(<SourceStampLink stamp={{ name: "Sample", icon: "document" }} />);
        expect(document.querySelector("[data-stamp]")!.textContent).toBe("Sample");
    });
});

describe("StampList inline and LevelLine (FE-127)", () => {
    it("test_render_stacked_wrapsWithARowGapSoStampsDoNotTouch", () => {
        render(<StampList stamps={[naptan, bods]} />);
        const list = screen.getByRole("list");
        expect(list.className).toContain("flex-wrap");
        expect(list.className).toContain("gap-y-1");
    });

    it("test_render_inlineWithLabel_isAListNamedForTheTopicWithEveryStamp", () => {
        render(<StampList stamps={[naptan, bods]} inline label="Sources for Getting around" />);
        const list = screen.getByRole("list", { name: "Sources for Getting around" });
        expect(within(list).getAllByRole("listitem")).toHaveLength(2);
        expect(list.className).toContain("inline");
    });

    it("test_render_levelAndStamps_putsTheAreaWordsFirstThenTheSourcesOnOneLine", () => {
        render(
            <LevelLine
                level="From the postcode centre"
                stamps={[naptan, bods]}
                label="Sources for Getting around"
            />,
        );
        const line = document.querySelector("[data-level-line]") as HTMLElement;
        expect(line.firstElementChild?.tagName).toBe("P");
        expect(line.firstElementChild).toHaveTextContent("From the postcode centre");
        expect(line.firstElementChild?.className).toContain("text-xs");
        expect(line.querySelectorAll("[data-stamp]")).toHaveLength(2);
        expect(line.querySelector("details")).toBeNull();
        // Only the text is raised above a row's open-the-topic area, never the full-width line (its blank space opens the topic).
        expect(line.className).not.toContain("z-10");
        expect(line.firstElementChild?.className).toContain("z-10");
        expect(line.querySelector("ul")?.className).toContain("z-10");
    });

    it("test_render_noLevel_showsTheStampsAsALineOfTheirOwn", () => {
        render(<LevelLine level={null} stamps={[naptan]} label="Sources for Recorded crime" />);
        const line = document.querySelector("[data-level-line]") as HTMLElement;
        expect(line.querySelector("p")).toBeNull();
        expect(screen.getByRole("list", { name: "Sources for Recorded crime" })).toBeVisible();
    });

    it("test_render_noLabel_showsTheStampAsTextWithNoList", () => {
        render(<LevelLine level="From the postcode centre" stamps={[naptan]} />);
        expect(screen.queryByRole("list")).toBeNull();
        expect(document.querySelectorAll("[data-stamp]")).toHaveLength(1);
    });

    it("test_render_noLevelAndNoStamps_drawsNothing", () => {
        const { container } = render(
            <LevelLine level={null} stamps={[]} label="Sources for Flood" />,
        );
        expect(container).toBeEmptyDOMElement();
    });
});
