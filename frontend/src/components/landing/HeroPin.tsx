import { GLYPHS } from "@/components/art/icon-glyphs";
import type { PinCategory } from "@/components/art/Icon";

// One pin of the hero map, the board's teardrop: a ring in the kind's colour, a disc and the kind's glyph, tip at the bottom centre
// (the viewBox runs from -16 to 16 across and -50 to 2 down, so the tip is at 0,0). Decorative: the link around it carries the words.
export function HeroPin({ category }: { category: PinCategory }) {
    const Glyph = GLYPHS[category];
    return (
        <svg
            aria-hidden="true"
            viewBox="-16 -50 32 52"
            className="block h-auto w-full drop-shadow-[0_2px_2px_rgba(24,41,35,0.3)]"
        >
            <path
                d="M0 0 C -5.25 -13.5, -15 -20.5, -15 -34 a15 15 0 1 1 30 0 C 15 -20.5, 5.25 -13.5, 0 0 z"
                strokeWidth={1.6}
                style={{ fill: `var(--art-pin-${category})`, stroke: "var(--art-pin-edge)" }}
            />
            <circle cy="-34" r="11.7" style={{ fill: "var(--art-pin-disc)" }} />
            <g
                transform="translate(-9.3 -43.3) scale(0.775)"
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
