import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { HeroMapArt, HERO_MAP_LABEL, HERO_PIN_SLOTS } from "@/components/art/HeroMapArt";
import { heroPlaces } from "@/lib/hero-places";
import { HeroMap } from "./HeroMap";

const places = heroPlaces();
const art = {
    phone: <HeroMapArt variant="phone" />,
    desktop: <HeroMapArt variant="desktop" />,
};

function layer(container: HTMLElement, variant: "phone" | "desktop") {
    return container.querySelector(`[data-pins=${variant}]`) as HTMLElement;
}

function pin(container: HTMLElement, name: string, variant: "phone" | "desktop" = "desktop") {
    return within(layer(container, variant)).getByRole("link", { name });
}

describe("HeroMap", () => {
    it("HeroMap_default_hasTheBoardsAltTextAndNoOutsideRequestTags", () => {
        const { container } = render(<HeroMap places={places} postcode="NB1 4XY" art={art} />);
        const svgs = container.querySelectorAll("svg[role=img]");
        expect(svgs.length).toBeGreaterThan(0);
        for (const svg of svgs) expect(svg).toHaveAttribute("aria-label", HERO_MAP_LABEL);
        expect(container.querySelector("img, iframe, [src*=maplibre]")).toBeNull();
    });

    it("HeroMap_default_labelsThePostcodeCentreAndTheSampleAreaWithItsPostcode", () => {
        render(<HeroMap places={places} postcode="NB1 4XY" art={art} />);
        expect(screen.getByText("Postcode centre")).toBeInTheDocument();
        expect(screen.getByText("Sample area")).toBeInTheDocument();
        expect(screen.getByText("NB1 4XY")).toBeInTheDocument();
    });

    it("HeroMap_default_putsTheDistanceListOutsideTheMapAndShowsEveryRow", () => {
        const { container } = render(<HeroMap places={places} postcode="NB1 4XY" art={art} />);
        const list = container.querySelector(".hero-list")!;
        expect(list).not.toBeNull();
        // Outside the drawing: the list is not inside the box that holds the art and the pin layers.
        const artBox = container.querySelector("[data-pins=desktop]")!.parentElement!;
        expect(artBox.contains(list)).toBe(false);
        expect(within(list as HTMLElement).getAllByRole("listitem")).toHaveLength(
            places.rows.length,
        );
        // Every pin has a link, so no row needs a pin to be read and no pin needs the list to be reached.
        expect(within(layer(container, "desktop")).getAllByRole("link").length).toBeGreaterThan(8);
    });

    it("HeroMap_default_everyPinWithARecordIsALinkToTheSampleResultNamedByItsNameAndRisesWhenFocused", () => {
        const { container } = render(<HeroMap places={places} postcode="NB1 4XY" art={art} />);
        for (const variant of ["desktop", "phone"] as const) {
            const links = within(layer(container, variant)).queryAllByRole("link");
            const expected = places.pins.filter((p) =>
                HERO_PIN_SLOTS[variant].some((s) => s.recordId === p.recordId),
            );
            expect(links.map((l) => l.getAttribute("aria-label"))).toEqual(
                expected.map((p) => p.name),
            );
            expect(layer(container, variant).querySelector("[data-decoration]")).toBeNull();
            for (const link of links) {
                expect(link).toHaveAttribute("href", "/area#sample");
                expect(link.className).toContain("focus-visible:z-10");
            }
        }
    });

    it("HeroMap_pinWithoutDistance_saysNotKnownInItsTooltipNotZero", async () => {
        const first = places.pins.find((p) =>
            HERO_PIN_SLOTS.desktop.some((s) => s.recordId === p.recordId),
        )!;
        const unknown = {
            ...places,
            pins: [{ ...first, display: "Not known", known: false }],
        };
        const { container } = render(<HeroMap places={unknown} postcode="NB1 4XY" art={art} />);
        const link = pin(container, first.name);
        await act(async () => {
            fireEvent.keyDown(document.body, { key: "Tab" });
            link.focus();
        });
        const tip = await screen.findByRole("tooltip");
        expect(tip).toHaveTextContent(`${first.category} · Not known`);
        expect(tip).not.toHaveTextContent(/from the postcode centre|\b0\b/);
    });

    it("HeroMap_pinFocused_showsItsTooltipAndEscapeHidesIt", async () => {
        const { container } = render(<HeroMap places={places} postcode="NB1 4XY" art={art} />);
        const first = places.pins.find((p) =>
            HERO_PIN_SLOTS.desktop.some((s) => s.recordId === p.recordId),
        )!;
        const link = pin(container, first.name);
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
