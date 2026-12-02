import { render, screen, within } from "@testing-library/react";
import { SourceWall, SOURCES } from "./SourceWall";

describe("SourceWall", () => {
    it("draws each source's icon at 22 px (board L-8) and stacks it above the words in a narrow card", () => {
        render(<SourceWall />);
        for (const link of screen.getAllByRole("link", { name: /.+/ }).slice(1)) {
            expect(link.querySelector("[aria-hidden='true'] svg")).toHaveAttribute("width", "22");
            expect(link.className).toContain("@max-[14rem]:flex-col");
        }
    });

    it("has one card per source, each a link to About the data with an icon tile and no logo (LAND-08, L-7, L-8)", () => {
        const { container } = render(<SourceWall />);
        const items = screen.getAllByRole("listitem");
        expect(items).toHaveLength(13);
        expect(SOURCES).toHaveLength(13);
        for (const item of items) {
            const link = within(item).getByRole("link");
            expect(link).toHaveAttribute("href", "/about-the-data");
            // The tile is a decorative line icon in an aria-hidden tile, never a picture or a logo.
            expect(link.querySelector("[aria-hidden='true'] svg")).not.toBeNull();
            expect(link.querySelector("img, picture")).toBeNull();
        }
        expect(container.querySelector("img, picture")).toBeNull();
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

    it("has the eyebrow, the heading, the link and the footnote (LW-3, LW-4)", () => {
        render(<SourceWall />);
        expect(screen.getByText("DATA FROM")).toBeInTheDocument();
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
});
