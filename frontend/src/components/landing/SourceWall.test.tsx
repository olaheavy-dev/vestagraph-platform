import { render, screen, within } from "@testing-library/react";
import { SourceWall, SOURCES } from "./SourceWall";

describe("SourceWall", () => {
    it("is a compact ledger: 13 rows, no card shell, and no link in any row (LAND-08, #581)", () => {
        const { container } = render(<SourceWall />);
        const items = screen.getAllByRole("listitem");
        expect(items).toHaveLength(13);
        expect(SOURCES).toHaveLength(13);
        for (const item of items) {
            // The one link to About the data is the section's, so no row repeats it in the tab order.
            expect(within(item).queryByRole("link")).toBeNull();
            expect(item.className).not.toMatch(/surface-card|rounded/);
            // The tile is a decorative line icon in an aria-hidden tile, never a picture or a logo.
            expect(item.querySelector("[aria-hidden='true'] svg")).not.toBeNull();
            expect(item.querySelector("img, picture")).toBeNull();
        }
        expect(screen.getAllByRole("link")).toHaveLength(1);
        expect(container.querySelector("img, picture")).toBeNull();
        // 3 columns on desktop, 2 on a tablet, 1 on a phone.
        const list = screen.getByRole("list");
        expect(list.className).toContain("grid-cols-1");
        expect(list.className).toContain("md:grid-cols-2");
        expect(list.className).toContain("xl:grid-cols-3");
    });

    it("lists the 13 sources of the information architecture in the board's order", () => {
        expect(SOURCES.map((s) => s.name)).toEqual([
            "Environment Agency",
            "police.uk",
            "HM Land Registry",
            "Department for Education",
            "Ofsted",
            "NaPTAN",
            "OpenStreetMap",
            "Ofcom",
            "Planning Data",
            "MHCLG",
            "Department for Transport",
            "Natural England",
            "Office for National Statistics",
        ]);
    });

    it("says what each source covers, in the founder's words (W4-1, L-10)", () => {
        expect(SOURCES.map((s) => s.covers)).toEqual([
            "Flood risk by postcode",
            "Recorded crime",
            "Sold prices",
            "Schools",
            "School inspections",
            "Transport stops",
            "Shops, parks, health and places of worship",
            "Broadband",
            "Planning applications",
            "Official deprivation measures (English Indices of Deprivation 2025)",
            "Transport connectivity",
            "Access to green space",
            "Housing affordability by council",
        ]);
    });

    it("has no eyebrow, the heading, the one link and the footnote (LW-3, LW-4, #581)", () => {
        render(<SourceWall />);
        expect(screen.queryByText("DATA FROM")).toBeNull();
        expect(
            screen.getByRole("heading", {
                level: 2,
                name: "Official and open sources, named on every fact",
            }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "About the data: dates, coverage and limits" }),
        ).toHaveAttribute("href", "/about-the-data");
        expect(
            screen.getByText(
                "Names only, with no logos, so nothing here suggests an endorsement. These are the planned sources; each one’s licence is checked before use.",
            ),
        ).toBeInTheDocument();
    });

    it("shows no can't-tell-you line on a card and never says rank (LW-4)", () => {
        render(<SourceWall />);
        expect(screen.queryByText(/can.t tell you/i)).toBeNull();
        expect(screen.queryByText(/\brank\b/i)).toBeNull();
    });

    it("draws the icon the approved render shows beside each source (FE-121 (1))", () => {
        render(<SourceWall />);
        const icons = screen
            .getAllByRole("listitem")
            .map((li) => li.querySelector("svg[data-icon]")?.getAttribute("data-icon"));
        expect(icons).toEqual([
            "source-flood",
            "shield",
            "house",
            "source-education",
            "document",
            "source-stop",
            "map-folded",
            "source-broadband",
            "panel",
            "source-deprivation",
            "source-connectivity",
            "sprout",
            "source-affordability",
        ]);
    });
});
