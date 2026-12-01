// Exported from the design canvas (project boards, version 1796076865-a869); see docs/assets/README.md, "Design canvas artwork".
// Text-free by rule (AGENTS.md rule 2): words come from the page and every figure from the generated files. Colours are
// the --art-* variables in src/styles/art-palette.css, one set for light and one for dark.

/** The isometric school pin beside "How to read a result" (140 by 136). Decorative: the card next to it says what it shows. */
export function SchoolPinArt() {
    return (
        <svg aria-hidden="true" viewBox="0 0 140 136" className="block h-auto w-full">
            <polygon points="70,66 138,105 70,134 2,95" className="vga-f94" />
            <polygon
                points="124,92 70,123 70,131 124,100"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f95 vga-s31"
            />
            <polygon
                points="16,92 70,123 70,131 16,100"
                strokeWidth="0.8"
                strokeLinejoin="round"
                className="vga-f5 vga-s31"
            />
            <polygon points="70,61 124,92 70,123 16,92" className="vga-f96" />
            <line
                x1="70"
                y1="60"
                x2="70"
                y2="92"
                strokeWidth="3"
                strokeLinecap="round"
                className="vga-s15"
            />
            <circle cx="70" cy="38" r="30" className="vga-f35" />
            <circle cx="58" cy="26" r="4" fillOpacity="0.3" className="vga-f68" />
            <svg
                x="46"
                y="14"
                width="48"
                height="48"
                viewBox="0 0 24 24"
                fill="none"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="vga-s65"
            >
                <path d="M3 9l9-4 9 4-9 4z" />
                <path d="M7 11v5c3 2 7 2 10 0v-5" />
            </svg>
        </svg>
    );
}
