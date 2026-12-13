import { render, screen, within } from "@testing-library/react";
import { heroPlaces, type HeroPlaces } from "@/lib/hero-places";
import { HeroCard } from "./HeroCard";

const none: HeroPlaces = {
    rows: [],
    moreNearby: undefined,
    pins: [],
    incomplete: true,
};

describe("HeroCard", () => {
    it("HeroCard_sampleData_showsEachRowFromTheDataAndNoUppercaseEyebrow", () => {
        const places = heroPlaces();
        render(<HeroCard places={places} />);
        expect(screen.queryByText(/AROUND NB1/)).toBeNull();
        const rows = within(screen.getAllByRole("list")[0]!).getAllByRole("listitem");
        expect(rows).toHaveLength(places.rows.length);
        places.rows.forEach((row, i) => {
            expect(within(rows[i]!).getByText(row.category)).toBeInTheDocument();
            expect(rows[i]!.textContent).toContain(row.display.replace(/\s?m$/, ""));
        });
    });

    it("HeroCard_sampleData_linksTheMoreNearbyCountToTheSampleResult", () => {
        const places = heroPlaces();
        render(<HeroCard places={places} />);
        const link = screen.getByRole("link", { name: `+${places.moreNearby} more nearby` });
        // The link is inline-flex, which drops the space before the arrow, so a gap keeps the two apart.
        expect(link.className).toContain("gap-1");
        expect(link).toHaveAttribute("href", "/area#sample");
    });

    it("HeroCard_noPlaces_saysNotKnownAndDrawsNoCount", () => {
        render(<HeroCard places={none} />);
        expect(screen.getByText("Not known")).toBeInTheDocument();
        expect(screen.queryByText(/more nearby/)).toBeNull();
        expect(document.body.textContent).not.toMatch(/\+0/);
    });

    it("HeroCard_fewerThanFourPlaces_inventsNoRowAndNeverShowsPlusZero", () => {
        const two = { ...heroPlaces(), moreNearby: undefined };
        two.rows = two.rows.slice(0, 2);
        render(<HeroCard places={two} />);
        expect(within(screen.getAllByRole("list")[0]!).getAllByRole("listitem")).toHaveLength(2);
        expect(screen.queryByText(/more nearby/)).toBeNull();
        expect(document.body.textContent).not.toMatch(/\+0/);
    });

    it("HeroCard_aNearbyTopicNotFound_saysNotKnownRightNowInPlaceOfTheCount", () => {
        render(<HeroCard places={{ ...heroPlaces(), incomplete: true }} />);
        expect(screen.getByText("Not known right now")).toBeInTheDocument();
        expect(screen.queryByText(/more nearby/)).toBeNull();
        expect(document.body.textContent).not.toMatch(/\+\d/);
        expect(screen.queryByText(/not known for this area/)).toBeNull();
    });

    it("HeroCard_completeData_hasNoNotKnownLine", () => {
        render(<HeroCard places={heroPlaces()} />);
        expect(screen.queryByText("Not known right now")).toBeNull();
        expect(screen.queryByText(/not known for this area/)).toBeNull();
    });

    it("HeroCard_sampleData_hasNoSourceStamps", () => {
        render(<HeroCard places={heroPlaces()} />);
        for (const name of ["NaPTAN", "OpenStreetMap", "Department for Education"])
            expect(screen.queryByText(name)).toBeNull();
        expect(screen.getAllByRole("link")).toHaveLength(1);
    });

    it("HeroCard_unknownPostcode_isTheNoPlacesCard", () => {
        render(<HeroCard places={heroPlaces("ZZ9 9ZZ")} />);
        expect(screen.getByText("Not known")).toBeInTheDocument();
        expect(screen.queryByText(/more nearby/)).toBeNull();
    });
});
