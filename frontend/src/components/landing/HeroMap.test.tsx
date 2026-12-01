import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { HERO_MAP_LABEL, HERO_PIN_SLOTS } from "@/components/art/HeroMapArt";
import { heroPlaces } from "@/lib/hero-places";
import { HeroMap } from "./HeroMap";

const places = heroPlaces();

function layer(container: HTMLElement, variant: "phone" | "desktop") {
    return container.querySelector(`[data-pins=${variant}]`) as HTMLElement;
}

function pin(container: HTMLElement, name: string, variant: "phone" | "desktop" = "desktop") {
    return within(layer(container, variant)).getByRole("link", { name });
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

    it("HeroMap_default_everyUncoveredPinIsALinkToTheSampleResultNamedByItsName", () => {
        const { container } = render(<HeroMap places={places} postcode="NB1 4XY" />);
        for (const variant of ["desktop", "phone"] as const) {
            const covered = new Set(
                HERO_PIN_SLOTS[variant].filter((s) => s.underCard).map((s) => s.recordId),
            );
            const links = within(layer(container, variant)).queryAllByRole("link");
            const expected = places.pins.filter(
                (p) =>
                    HERO_PIN_SLOTS[variant].some((s) => s.recordId === p.recordId) &&
                    !covered.has(p.recordId),
            );
            expect(links.map((l) => l.getAttribute("aria-label"))).toEqual(
                expected.map((p) => p.name),
            );
            for (const link of links) expect(link).toHaveAttribute("href", "/area#sample");
        }
    });

    it("HeroMap_coveredSlots_areDecorationWithNoLinkAndHiddenFromAssistiveTechnology", () => {
        const { container } = render(<HeroMap places={places} postcode="NB1 4XY" />);
        for (const variant of ["desktop", "phone"] as const) {
            const covered = HERO_PIN_SLOTS[variant].filter((s) => s.underCard);
            const decorations = layer(container, variant).querySelectorAll("[data-decoration]");
            expect(decorations).toHaveLength(covered.length);
            for (const d of decorations) {
                expect(d).toHaveAttribute("aria-hidden", "true");
                expect(d.querySelector("a, button, [tabindex]")).toBeNull();
            }
        }
    });

    it("HeroMap_pinWithoutDistance_saysNotKnownInItsTooltipNotZero", async () => {
        const first = places.pins.find(
            (p) => !HERO_PIN_SLOTS.desktop.find((s) => s.recordId === p.recordId)?.underCard,
        )!;
        const unknown = {
            ...places,
            pins: [{ ...first, display: "Not known", known: false }],
        };
        const { container } = render(<HeroMap places={unknown} postcode="NB1 4XY" />);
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
        const { container } = render(<HeroMap places={places} postcode="NB1 4XY" />);
        const first = places.pins.find(
            (p) => !HERO_PIN_SLOTS.desktop.find((s) => s.recordId === p.recordId)?.underCard,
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
