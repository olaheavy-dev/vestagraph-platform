import { GLYPHS, ICON_NAMES, type IconName } from "./icon-glyphs";

export { ICON_NAMES };
export type { IconName };

/** The nine place kinds the hero pins and the Nearby groups use. */
export type PinCategory =
    "bus" | "rail" | "shop" | "school" | "park" | "health" | "pharmacy" | "police" | "worship";

/** One icon from the board's set: 24 point grid, 1.75 stroke in the surrounding text colour. Decorative. */
export function Icon({ name, size = 18 }: { name: IconName; size?: 14 | 16 | 18 | 22 | 24 }) {
    const Glyph = GLYPHS[name];
    return (
        <svg
            aria-hidden="true"
            data-icon={name}
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="block flex-none"
        >
            {Glyph({ tinted: false })}
        </svg>
    );
}

/** A pin chip: the kind's glyph on a white (dark: near-black) disc inside a ring in the kind's colour. Decorative. */
export function HeroPinGlyph({ category }: { category: PinCategory }) {
    const Glyph = GLYPHS[category];
    return (
        <svg
            aria-hidden="true"
            width={24}
            height={24}
            viewBox="-16 -16 32 32"
            className="block flex-none"
        >
            <circle r="14.6" style={{ fill: `var(--art-pin-${category})` }} />
            <circle r="11.7" style={{ fill: "var(--art-pin-disc)" }} />
            <g
                transform="translate(-9.3 -9.3) scale(0.775)"
                fill="none"
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{
                    stroke: `var(--art-pin-${category}-ink)`,
                    color: `var(--art-pin-${category})`,
                }}
            >
                {Glyph({ tinted: true })}
            </g>
        </svg>
    );
}
