"use client";

import type { CSSProperties, ReactNode } from "react";
import { Link, Tooltip, TooltipTrigger } from "react-aria-components";
import {
    HERO_PIN_SLOTS,
    HERO_RING_CENTRE,
    HERO_VIEWBOX,
    type HeroVariant,
} from "@/components/art/hero-map-slots";
import type { HeroPin as HeroPinWords, HeroPlaces } from "@/lib/hero-places";
import { HeroCard } from "./HeroCard";
import { HeroPin } from "./HeroPin";

// The hero's sample sheet (board LAND-06, LAND-07; founder, 30 Nov 2026, W3-4; v2 design review, 12 Dec 2026): a header ("Sample area" and the
// postcode), the static drawing with a React overlay of pins at the board's positions, and the distance list outside the drawing. Each pin is a link to the sample result with a tooltip that opens on hover and on focus, closes on Escape and stays open
// while the pointer is over it (WCAG 1.4.13). A pin's words and distance come from the generated files; the page loads no map library.
// Each width has its own layer of pins, at that width's board positions; only the layer in use is shown, so only its pins can be focused.
// The list no longer lies over the map, so no pin is covered by it (WCAG 2.4.11). Each link is at least 44 by 44 px (the glyph sits at
// the bottom centre of it).

/**
 * The "Postcode centre" pill sits beside the centre marker, as the board draws it (viewBox units from the ring's centre). It may
 * wrap onto two lines rather than run past the panel's edge when the text is large on a narrow phone.
 */
const PILL_OFFSET: Record<HeroVariant, { dx: number; dy: number }> = {
    desktop: { dx: 24, dy: -81 },
    phone: { dx: 19, dy: -65 },
};

const percent = (value: number, of: number) => `${((value / of) * 100).toFixed(2)}%`;

function PinLayer({ variant, places }: { variant: HeroVariant; places: HeroPlaces }) {
    const slots = HERO_PIN_SLOTS[variant];
    return (
        <div
            data-pins={variant}
            className={`pointer-events-none absolute inset-0 ${variant === "phone" ? "md:hidden" : "max-md:hidden"}`}
        >
            {places.pins.map((pin) => {
                const slot = slots.find((s) => s.recordId === pin.recordId);
                if (slot === undefined) return null;
                // The link is at least 44 px wide, centred on the glyph. Near the map's left or right edge a centred box would be
                // cut by the panel's edge, so there it reaches inwards instead, and the glyph stays on its map point.
                const half = (PIN_WIDTH * slot.scale) / 2;
                const shiftX =
                    slot.x > EDGE_PERCENT_RIGHT
                        ? `calc(-100% + ${half}px)`
                        : slot.x < EDGE_PERCENT_LEFT
                          ? `-${half}px`
                          : "-50%";
                const place = {
                    left: `${slot.x}%`,
                    top: `${slot.y}%`,
                    transform: `translate(${shiftX}, -100%)`,
                } as CSSProperties;
                const align =
                    slot.x > EDGE_PERCENT_RIGHT
                        ? "justify-end"
                        : slot.x < EDGE_PERCENT_LEFT
                          ? "justify-start"
                          : "justify-center";
                const glyph = (
                    <div style={{ width: PIN_WIDTH * slot.scale }}>
                        <HeroPin category={slot.category} />
                    </div>
                );
                return (
                    <TooltipTrigger key={pin.recordId} delay={0} closeDelay={300}>
                        <Link
                            href="/area#sample"
                            aria-label={pin.name}
                            style={place}
                            className={`pointer-events-auto absolute flex min-h-11 min-w-11 items-end ${align} rounded-sm focus-visible:z-10`}
                        >
                            {glyph}
                        </Link>
                        <PinTooltip pin={pin} />
                    </TooltipTrigger>
                );
            })}
        </div>
    );
}

function PinTooltip({ pin }: { pin: HeroPinWords }) {
    return (
        <Tooltip
            placement="top"
            offset={6}
            className="hero-tooltip flex max-w-[16rem] flex-col rounded-lg border border-(--color-divider) bg-(--color-bg-secondary) px-[11px] py-2 text-(--color-text-primary) shadow-(--shadow-md)"
        >
            <span className="text-[0.9375rem] font-semibold">{pin.name}</span>
            <span className="text-xs text-(--color-text-secondary)">
                {pin.category} ·{" "}
                {pin.known ? `${pin.display} from the postcode centre` : pin.display}
            </span>
        </Tooltip>
    );
}

/** The standard pin is 32 units wide on the desktop drawing; a slot's scale (the board's nearer-is-larger) multiplies it. */
const PIN_WIDTH = 32;
/** Slots this close to the panel's edges (per cent of its width) get a tap area that reaches inwards. */
const EDGE_PERCENT_LEFT = 12;
const EDGE_PERCENT_RIGHT = 88;

/**
 * `art` is the drawing for each width, rendered by the server page (Hero) and passed in, so the large art is never part of the
 * browser's code: only this pin overlay is (decision FE-92 follow-up, final fix wave A, C-P3-2).
 */
export function HeroMap({
    places,
    postcode,
    art,
}: {
    places: HeroPlaces;
    postcode: string;
    art: { phone: ReactNode; desktop: ReactNode };
}) {
    const pill = (variant: HeroVariant) => {
        const { width, height } = HERO_VIEWBOX[variant];
        const centre = HERO_RING_CENTRE[variant];
        const { dx, dy } = PILL_OFFSET[variant];
        return { x: percent(centre.x + dx, width), y: percent(centre.y + dy, height) };
    };
    const pillPhone = pill("phone");
    const pillDesktop = pill("desktop");
    return (
        <div className="land-sheet @container w-full md:mx-auto xl:mx-0">
            <div className="flex items-center justify-between gap-3 border-b border-(--color-divider) px-5 py-3">
                <p className="m-0 text-base font-semibold">Sample area</p>
                <p className="m-0 font-mono text-sm tracking-[0.06em] text-(--color-text-secondary)">
                    {postcode}
                </p>
            </div>
            <div className="md:grid md:grid-cols-[minmax(0,1fr)_17rem] xl:block">
                {/* The drawings keep a margin at their foot where the old summary card lay; the list is outside now, so the box shows the
                    top 78% (phone) or 88% (desktop) of the drawing. The pins and the pill are placed in per cent of the whole drawing,
                    so they sit inside the inner box, which keeps the drawing's own shape and is cut by this one. */}
                <div
                    data-map
                    className="relative aspect-[358/312] overflow-hidden bg-(--color-bg-tertiary) md:aspect-[560/458]"
                >
                    <div className="absolute inset-x-0 top-0 aspect-[358/400] md:aspect-[560/520]">
                        <div className="md:hidden">{art.phone}</div>
                        <div className="hidden md:block">{art.desktop}</div>
                        <PinLayer variant="phone" places={places} />
                        <PinLayer variant="desktop" places={places} />
                        <span
                            style={
                                {
                                    "--px": pillPhone.x,
                                    "--py": pillPhone.y,
                                    "--dx": pillDesktop.x,
                                    "--dy": pillDesktop.y,
                                } as CSSProperties
                            }
                            className="pointer-events-none absolute top-(--py) left-(--px) inline-flex min-h-6 max-w-[calc(100%-var(--px)-0.5rem)] items-center rounded-2xl border border-(--color-map-pill-border) bg-(--color-map-pill-bg) px-3 py-0.5 text-xs leading-tight font-semibold text-(--color-map-pill-text) md:top-(--dy) md:left-(--dx) md:max-w-[calc(100%-var(--dx)-0.5rem)]"
                        >
                            Postcode centre
                        </span>
                    </div>
                </div>
                <div className="border-t border-(--color-divider) md:border-t-0 md:border-l xl:border-t xl:border-l-0">
                    <HeroCard places={places} />
                </div>
            </div>
        </div>
    );
}
