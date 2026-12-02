import { HeroDesktopBody, HeroPhoneBody } from "./hero-art.generated";
import { HERO_MAP_LABEL, HERO_VIEWBOX, type HeroVariant } from "./hero-map-slots";

// The drawing only (server code). Its numbers and words are in hero-map-slots.ts, re-exported here for the callers that want both.
export * from "./hero-map-slots";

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
