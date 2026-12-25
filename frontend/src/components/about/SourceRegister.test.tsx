import { fireEvent, render, screen, within } from "@testing-library/react";
import { aboutTheData } from "@/lib/about-data";
import { CHAPTERS, chapterOf } from "./chapters";
import { SourceRegister } from "./SourceRegister";

// The filterable Source register (issue #590, acceptance criterion 3). Expected counts are worked out here from the topics' keys and the
// chapter table, not read back from the component.
const rows = aboutTheData();
const inChapter = (chapter: string) => rows.filter((row) => chapterOf(row.key) === chapter);

describe("SourceRegister", () => {
    it("register_rendered_hasAllTabAndOneTabForEachChapterWithItsCount", () => {
        render(<SourceRegister rows={rows} />);
        const tabs = screen.getAllByRole("tab");
        expect(tabs.map((tab) => tab.textContent)).toEqual([
            `All ${rows.length} topics`,
            ...CHAPTERS.map((chapter) => `${chapter} ${inChapter(chapter).length} topics`),
        ]);
        expect(screen.getByRole("tab", { name: `All ${rows.length} topics` })).toHaveAttribute(
            "aria-selected",
            "true",
        );
        // The approved design's counts were 7, 5, 4 and 1 for the sample data's 17 topics; air quality left Safety & flood
        // (DA-52, #648), so 16 topics: 7, 4, 4 and 1; green space left Daily life (DA-58, 24 Dec 2026), so 15: 6, 4, 4 and 1.
        expect(CHAPTERS.map((chapter) => inChapter(chapter).length)).toEqual([6, 4, 4, 1]);
        expect(rows).toHaveLength(15);
    });

    it("register_chapterTabChosen_showsOnlyThatChaptersTopicsInTheDataOrder", () => {
        render(<SourceRegister rows={rows} />);
        fireEvent.click(screen.getByRole("tab", { name: /^Safety & flood/ }));
        const shown = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
        expect(shown).toEqual(inChapter("Safety & flood").map((row) => row.name));
        expect(screen.getByRole("tab", { name: /^Safety & flood/ })).toHaveAttribute(
            "aria-selected",
            "true",
        );
        expect(screen.getByRole("tab", { name: /^All/ })).toHaveAttribute("aria-selected", "false");
        const panel = screen.getByRole("tabpanel");
        expect(panel).toHaveAccessibleName(/Safety & flood/);
    });

    it("register_arrowKeysOnTabs_moveSelectionAndFocusWithHomeAndEnd", () => {
        render(<SourceRegister rows={rows} />);
        const tabs = screen.getAllByRole("tab");
        tabs[0]!.focus();
        fireEvent.keyDown(tabs[0]!, { key: "ArrowRight" });
        expect(tabs[1]).toHaveAttribute("aria-selected", "true");
        expect(tabs[1]).toHaveFocus();
        fireEvent.keyDown(tabs[1]!, { key: "End" });
        expect(tabs.at(-1)).toHaveAttribute("aria-selected", "true");
        fireEvent.keyDown(tabs.at(-1)!, { key: "ArrowRight" });
        expect(tabs[0]).toHaveAttribute("aria-selected", "true");
        fireEvent.keyDown(tabs[0]!, { key: "ArrowLeft" });
        expect(tabs.at(-1)).toHaveAttribute("aria-selected", "true");
        fireEvent.keyDown(tabs.at(-1)!, { key: "Home" });
        expect(tabs[0]).toHaveAttribute("aria-selected", "true");
        // Roving tab stop: only the selected tab is in the tab order.
        expect(tabs.filter((tab) => tab.tabIndex === 0)).toEqual([tabs[0]]);
    });

    it("register_topicCard_showsNameChapterTagDataFromAndEachSourceLabel", () => {
        render(<SourceRegister rows={rows} />);
        const row = rows.find((r) => r.key === "schools")!;
        const card = screen.getByRole("heading", { level: 3, name: row.name }).closest("details")!;
        const summary = card.querySelector("summary") as HTMLElement;
        expect(within(summary).getByText(chapterOf(row.key))).toBeInTheDocument();
        expect(within(summary).getByText(/^Data from /)).toBeInTheDocument();
        for (const source of row.sources)
            expect(within(summary).getByText(source.label)).toBeInTheDocument();
    });

    it("register_openTopic_putsWhatItCantTellYouInAnAmberPanelWithNeverStatements", () => {
        const { container } = render(<SourceRegister rows={rows} />);
        const panels = container.querySelectorAll("[data-caveat-panel]");
        expect(panels).toHaveLength(rows.length);
        const first = panels[0] as HTMLElement;
        expect(within(first).getByRole("heading", { level: 4 })).toHaveTextContent(
            "What it can’t tell you",
        );
        const sentences = first.querySelectorAll("[data-never-statement]");
        expect(sentences.length).toBe(rows[0]!.doesNotEstablish.length);
        expect(container.querySelectorAll("details")).toHaveLength(rows.length);
        for (const details of container.querySelectorAll("details"))
            expect(details).not.toHaveAttribute("open");
    });

    it("register_recordedFacts_showWithTheirFieldNameAndUnrecordedOnesStayPlain", () => {
        const first = rows[0]!;
        const recorded = {
            ...first,
            sources: [
                {
                    ...first.sources[0]!,
                    link: { kind: "recorded" as const, value: "https://example.test/page" },
                    licence: { kind: "recorded" as const, value: "Example licence" },
                },
            ],
        };
        render(<SourceRegister rows={[recorded]} />);
        expect(screen.getByText("Link: https://example.test/page")).toBeInTheDocument();
        expect(screen.getByText("Licence: Example licence")).toBeInTheDocument();
        expect(screen.getByText("Attribution not recorded yet")).toBeInTheDocument();
        expect(screen.queryByText("Link not recorded yet")).toBeNull();
    });
});
