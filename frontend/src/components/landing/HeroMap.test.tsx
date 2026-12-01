import { act, fireEvent, render, screen } from "@testing-library/react";
import { HERO_MAP_LABEL } from "@/components/art/HeroMapArt";
import { heroPlaces } from "@/lib/hero-places";
import { HeroMap } from "./HeroMap";

const places = heroPlaces();

function pin(name: string) {
    return screen.getByRole("link", { name: new RegExp(`^${name}, `) });
}

describe("HeroMap", () => {
    it("HeroMap_default_hasTheBoardsAltTextAndNoOutsideRequestTags", () => {
        const { container } = render(<HeroMap places={places} postcode="NB1 4XY" />);
        const svgs = container.querySelectorAll("svg[role=img]");
        expect(svgs.length).toBeGreaterThan(0);
        for (const svg of svgs) expect(svg).toHaveAttribute("aria-label", HERO_MAP_LABEL);
        expect(container.querySelector("img, iframe, [src*=maplibre]")).toBeNull();
    });

    it("HeroMap_default_labelsThePostcodeCentreAndTheSampleArea", () => {
        render(<HeroMap places={places} postcode="NB1 4XY" />);
        expect(screen.getByText("Postcode centre")).toBeInTheDocument();
        expect(screen.getByText("Sample area")).toBeInTheDocument();
    });

    it("HeroMap_default_everyPinIsALinkToTheSampleResultNamedFromTheData", () => {
        render(<HeroMap places={places} postcode="NB1 4XY" />);
        for (const p of places.pins) {
            const link = pin(p.name);
            expect(link).toHaveAttribute("href", "/area#sample");
            expect(link.getAttribute("aria-label")).toBe(
                `${p.name}, ${p.category}, ${p.display} from the postcode centre`,
            );
        }
    });

    it("HeroMap_pinFocused_showsItsTooltipAndEscapeHidesIt", async () => {
        render(<HeroMap places={places} postcode="NB1 4XY" />);
        const first = places.pins[0]!;
        const link = pin(first.name);
        await act(async () => {
            fireEvent.keyDown(document.body, { key: "Tab" }); // keyboard modality, so focus opens the tooltip
            link.focus();
        });
        const tip = await screen.findByRole("tooltip");
        expect(tip).toHaveTextContent(first.name);
        expect(tip).toHaveTextContent(
            `${first.category} · ${first.display} from the postcode centre`,
        );
        await act(async () => {
            fireEvent.keyDown(link, { key: "Escape" });
            fireEvent.keyUp(link, { key: "Escape" });
        });
        expect(screen.queryByRole("tooltip")).toBeNull();
    });
});
