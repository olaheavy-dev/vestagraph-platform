"use client";

import type { CSSProperties } from "react";
import { Link, Tooltip, TooltipTrigger } from "react-aria-components";
import {
    HeroMapArt,
    HERO_PIN_SLOTS,
    HERO_RING_CENTRE,
    HERO_VIEWBOX,
    type HeroVariant,
} from "@/components/art/HeroMapArt";
import type { HeroPlaces } from "@/lib/hero-places";
import { HeroCard } from "./HeroCard";
import { HeroPin } from "./HeroPin";

// The hero map (board LAND-06, LAND-07; founder, 30 Nov 2026, W3-4): the static drawing, then a React overlay of pins at the board's
// positions. Each pin is a link to the sample result with a tooltip that opens on hover and on focus, closes on Escape and stays open
// while the pointer is over it (WCAG 1.4.13). A pin's words and distance come from the generated files; the page loads no map library.
// One set of pins serves both widths: each carries its phone and desktop position as CSS variables, and the phone set is the shorter.

/** The "Postcode centre" pill sits beside the centre marker, as the board draws it (viewBox units from the ring's centre). */
const PILL_OFFSET: Record<HeroVariant, { dx: number; dy: number }> = {
    desktop: { dx: 24, dy: -81 },
    phone: { dx: 19, dy: -65 },
};

const percent = (value: number, of: number) => `${((value / of) * 100).toFixed(2)}%`;

/** The standard pin is 32 units wide on the desktop drawing; a slot's scale (the board's nearer-is-larger) multiplies it. */
const PIN_WIDTH = 32;

export function HeroMap({ places, postcode }: { places: HeroPlaces; postcode: string }) {
    const pill = (variant: HeroVariant) => {
        const { width, height } = HERO_VIEWBOX[variant];
        const centre = HERO_RING_CENTRE[variant];
        const { dx, dy } = PILL_OFFSET[variant];
        return { x: percent(centre.x + dx, width), y: percent(centre.y + dy, height) };
    };
    const pillPhone = pill("phone");
    const pillDesktop = pill("desktop");
    return (
        <div className="relative aspect-[358/400] w-full overflow-hidden rounded-(--border-radius-xl) bg-(--color-bg-tertiary) shadow-(--shadow-md) md:aspect-[560/520] md:max-w-[560px]">
            <div className="md:hidden">
                <HeroMapArt variant="phone" />
            </div>
            <div className="hidden md:block">
                <HeroMapArt variant="desktop" />
            </div>
            {places.pins.map((pin) => {
                const desktop = HERO_PIN_SLOTS.desktop.find((s) => s.recordId === pin.recordId);
                if (desktop === undefined) return null;
                const phone = HERO_PIN_SLOTS.phone.find((s) => s.recordId === pin.recordId);
                const style = {
                    "--dx": `${desktop.x}%`,
                    "--dy": `${desktop.y}%`,
                    "--dw": `${PIN_WIDTH * desktop.scale}px`,
                    "--px": `${(phone ?? desktop).x}%`,
                    "--py": `${(phone ?? desktop).y}%`,
                    "--pw": `${PIN_WIDTH * (phone ?? desktop).scale}px`,
                } as CSSProperties;
                return (
                    <TooltipTrigger key={pin.recordId} delay={0} closeDelay={300}>
                        <Link
                            href="/area#sample"
                            aria-label={`${pin.name}, ${pin.category}, ${pin.display} from the postcode centre`}
                            style={style}
                            className={`absolute top-(--py) left-(--px) block w-(--pw) -translate-x-1/2 -translate-y-full rounded-sm md:top-(--dy) md:left-(--dx) md:w-(--dw) ${phone === undefined ? "max-md:hidden" : ""}`}
                        >
                            <HeroPin category={desktop.category} />
                        </Link>
                        <Tooltip
                            placement="top"
                            offset={6}
                            className="hero-tooltip flex max-w-[16rem] flex-col rounded-lg border border-(--color-divider) bg-(--color-bg-secondary) px-[11px] py-2 text-(--color-text-primary) shadow-(--shadow-md)"
                        >
                            <span className="text-[0.9375rem] font-semibold">{pin.name}</span>
                            <span className="text-xs text-(--color-text-secondary)">
                                {pin.category} · {pin.display} from the postcode centre
                            </span>
                        </Tooltip>
                    </TooltipTrigger>
                );
            })}
            <span
                style={
                    {
                        "--px": pillPhone.x,
                        "--py": pillPhone.y,
                        "--dx": pillDesktop.x,
                        "--dy": pillDesktop.y,
                    } as CSSProperties
                }
                className="pointer-events-none absolute top-(--py) left-(--px) inline-flex min-h-6 items-center rounded-full bg-(--color-accent-primary) px-3 text-xs font-semibold whitespace-nowrap text-(--color-on-accent-primary) md:top-(--dy) md:left-(--dx)"
            >
                Postcode centre
            </span>
            <span className="absolute top-2 left-2 inline-flex min-h-6 items-center rounded-full bg-(--glass-bg) px-2 text-xs font-medium text-(--color-text-secondary) backdrop-blur-[14px] md:top-3 md:left-3">
                Sample area
            </span>
            <div className="absolute inset-x-[10px] bottom-[10px] md:inset-x-auto md:bottom-[22px] md:left-[22px] md:w-[220px]">
                <HeroCard places={places} postcode={postcode} />
            </div>
        </div>
    );
}
