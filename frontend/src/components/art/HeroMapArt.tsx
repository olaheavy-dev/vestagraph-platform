import type { PinCategory } from "./Icon";
import { HeroDesktopBody, HeroPhoneBody } from "./hero-art.generated";

// The hero's 3D sample neighbourhood, exported from the design canvas (project boards, version 1796076865-a869; see
// docs/assets/README.md, "Design canvas artwork"). The drawing has no pins, no labels and no figures (AGENTS.md rule 2): the pins
// are an overlay the page places at HERO_PIN_SLOTS, and their names and distances come from the generated area result.

export const HERO_MAP_LABEL =
    "An illustrated 3D sample neighbourhood around a postcode centre, with a ring and pins for bus stops, a station, a supermarket, a pharmacy, a GP surgery, a school, a park, a police station and places of worship";

/** The drawn ring's radius in metres (FE-42: the landing hero keeps its own 400 m ring). The founder's 800 m applies only to the "+N more nearby" count (FE-97), not to this drawing. */
export const HERO_RING_METRES = 400;

export type HeroVariant = "desktop" | "phone";

export const HERO_VIEWBOX = {
    desktop: { width: 560, height: 520 },
    phone: { width: 358, height: 400 },
} as const;

export type HeroPinSlot = {
    /** The fixture record's ID in postcode-area.json: never a name or a distance. */
    recordId: string;
    /** Where the pin's tip sits, as a percentage of the viewBox's width. */
    x: number;
    /** Where the pin's tip sits, as a percentage of the viewBox's height. */
    y: number;
    category: PinCategory;
    /** The pin's size on the board (nearer pins are larger); 1 is the desktop's standard pin. */
    scale: number;
    /** True when the summary card covers this slot at this width: the page then draws the pin as decoration, with no link (WCAG 2.4.11). */
    underCard?: true;
};

/** The board's pin positions (`underCard`: the summary card covers the slot at that width, measured in the browser by e2e/parity/hero.spec.ts, P1-2): one slot for each place the board drew, keyed by fixture record ID. */
export const HERO_PIN_SLOTS: Record<HeroVariant, readonly HeroPinSlot[]> = {
    desktop: [
        { recordId: "NB1-4XY-AREA-AMENITY-9", x: 81.61, y: 18.5, category: "worship", scale: 1.0 },
        { recordId: "NB1-4XY-AREA-AMENITY-5", x: 35.04, y: 18.35, category: "police", scale: 1.0 },
        {
            recordId: "NB1-4XY-AREA-TRANSPORT-STOP-2",
            x: 27.5,
            y: 26.29,
            category: "rail",
            scale: 1.0,
        },
        { recordId: "NB1-4XY-AREA-AMENITY-1", x: 40.47, y: 37.71, category: "shop", scale: 1.133 },
        { recordId: "NB1-4XY-AREA-AMENITY-2", x: 72.29, y: 47.12, category: "park", scale: 1.0 },
        {
            recordId: "NB1-4XY-AREA-TRANSPORT-STOP-1",
            x: 51.93,
            y: 49.42,
            category: "bus",
            scale: 1.0,
        },
        {
            recordId: "NB1-4XY-AREA-TRANSPORT-STOP-3",
            x: 63.16,
            y: 49.17,
            category: "bus",
            scale: 1.0,
        },
        { recordId: "NB1-4XY-AREA-AMENITY-8", x: 89.75, y: 46.27, category: "worship", scale: 1.0 },
        { recordId: "NB1-4XY-AREA-SCHOOL-1", x: 28.55, y: 46.38, category: "school", scale: 1.0 },
        {
            recordId: "NB1-4XY-AREA-AMENITY-3",
            x: 43.07,
            y: 53.12,
            category: "pharmacy",
            scale: 1.0,
            underCard: true,
        },
        {
            recordId: "NB1-4XY-AREA-AMENITY-7",
            x: 35.32,
            y: 61.33,
            category: "worship",
            scale: 1.0,
            underCard: true,
        },
        { recordId: "NB1-4XY-AREA-AMENITY-4", x: 66.55, y: 62.37, category: "health", scale: 1.0 },
    ],
    phone: [
        { recordId: "NB1-4XY-AREA-AMENITY-5", x: 74.94, y: 14.22, category: "police", scale: 0.74 },
        {
            recordId: "NB1-4XY-AREA-TRANSPORT-STOP-2",
            x: 19.36,
            y: 17.25,
            category: "rail",
            scale: 0.74,
        },
        { recordId: "NB1-4XY-AREA-AMENITY-1", x: 34.18, y: 28.08, category: "shop", scale: 0.839 },
        { recordId: "NB1-4XY-AREA-AMENITY-2", x: 70.47, y: 37.0, category: "park", scale: 0.74 },
        {
            recordId: "NB1-4XY-AREA-TRANSPORT-STOP-1",
            x: 47.23,
            y: 39.2,
            category: "bus",
            scale: 0.74,
        },
        {
            recordId: "NB1-4XY-AREA-TRANSPORT-STOP-3",
            x: 60.08,
            y: 38.95,
            category: "bus",
            scale: 0.74,
        },
        {
            recordId: "NB1-4XY-AREA-AMENITY-8",
            x: 90.42,
            y: 36.23,
            category: "worship",
            scale: 0.74,
        },
        { recordId: "NB1-4XY-AREA-SCHOOL-1", x: 20.59, y: 36.33, category: "school", scale: 0.74 },
        {
            recordId: "NB1-4XY-AREA-AMENITY-3",
            x: 37.15,
            y: 42.7,
            category: "pharmacy",
            scale: 0.74,
            underCard: true,
        },
        {
            recordId: "NB1-4XY-AREA-AMENITY-7",
            x: 28.3,
            y: 50.48,
            category: "worship",
            scale: 0.74,
            underCard: true,
        },
        {
            recordId: "NB1-4XY-AREA-AMENITY-4",
            x: 63.94,
            y: 51.48,
            category: "health",
            scale: 0.74,
            underCard: true,
        },
    ],
};

/** The ring's centre (the postcode centre) in viewBox units. */
export const HERO_RING_CENTRE: Record<HeroVariant, { x: number; y: number }> = {
    desktop: { x: 270, y: 245 },
    phone: { x: 154, y: 148 },
};

/** The ring's two radii in viewBox units (the drawing is an isometric ellipse): across, then down. */
export const HERO_RING_RADIUS: Record<HeroVariant, { rx: number; ry: number }> = {
    desktop: { rx: 98, ry: 56.6 },
    phone: { rx: 71.5, ry: 41.3 },
};

/** The map drawing. `label` defaults to the board's text; the page may pass its own. */
export function HeroMapArt({
    variant,
    label = HERO_MAP_LABEL,
}: {
    variant: HeroVariant;
    label?: string;
}) {
    const { width, height } = HERO_VIEWBOX[variant];
    return (
        <svg
            role="img"
            aria-label={label}
            viewBox={`0 0 ${width} ${height}`}
            className="block h-auto w-full"
        >
            {variant === "desktop" ? <HeroDesktopBody /> : <HeroPhoneBody />}
        </svg>
    );
}
