import { render, screen } from "@testing-library/react";
import { SourceWall, SOURCES } from "./SourceWall";

describe("SourceWall", () => {
    it("has one card per source, each linking About the data, with no image (LAND-08)", () => {
        const { container } = render(<SourceWall />);
        const items = screen.getAllByRole("listitem");
        expect(items).toHaveLength(SOURCES.length);
        for (const item of items) {
            expect(item.querySelector("a")).toHaveAttribute("href", "/about-the-data");
        }
        expect(container.querySelector("img, svg")).toBeNull();
    });

    it("lists the 13 sources of the information architecture", () => {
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

    it("shows no can't-tell-you line on a card", () => {
        render(<SourceWall />);
        expect(screen.queryByText(/can.t tell you/i)).toBeNull();
    });
});
