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

// The hero map (board LAND-06, LAND-07; founder, 30 Nov 2026, W3-4): the static drawing, then a React overlay of pins at the board's
// positions. Each pin is a link to the sample result with a tooltip that opens on hover and on focus, closes on Escape and stays open
// while the pointer is over it (WCAG 1.4.13). A pin's words and distance come from the generated files; the page loads no map library.
// Each width has its own layer of pins, at that width's board positions; only the layer in use is shown, so only its pins can be focused.
// The summary card grows with the text size and can cover a pin, so a focused pin rises above it (focus-visible:z-10; neither the
// pin layer nor the card's wrapper makes a stacking context, so the pin and the card compete in the map's own) and is never hidden
// by it (WCAG 2.4.11). Each link is at least 44 by 44 px (the glyph sits at the bottom centre of it).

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
        <div className="@container relative w-full overflow-hidden rounded-(--border-radius-xl) bg-(--color-bg-tertiary) shadow-(--shadow-map-panel) md:mx-auto md:max-w-[560px] xl:mx-0">
            <div className="relative aspect-[358/400] md:aspect-[560/520]">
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
                <span className="absolute top-2 left-2 inline-flex min-h-6 items-center rounded-full bg-(--glass-bg) px-2 text-xs font-medium text-(--color-text-secondary) backdrop-blur-[14px] md:top-3 md:left-3">
                    Sample area
                </span>
            </div>
            {/* On a phone the card lies over the map's foot only while the panel is at least 22rem wide (the board's 390 px at the
                standard text size). A narrower panel, or larger text, makes the card taller than the map can spare, so it sits
                below the map inside the same panel and covers no pin or eyebrow (V-P1). From md up it is always the board's overlay, 22 px from
                the panel's left and bottom edges; the phone rules are scoped with max-md so a container variant cannot override them. */}
            <div className="p-[10px] md:absolute md:bottom-[22px] md:left-[22px] md:w-[220px] md:p-0 max-md:@min-[22rem]:absolute max-md:@min-[22rem]:inset-x-[10px] max-md:@min-[22rem]:bottom-[10px] max-md:@min-[22rem]:p-0">
                <HeroCard places={places} postcode={postcode} />
            </div>
        </div>
    );
}
