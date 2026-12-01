// Exported from the design canvas (project boards, version 1796076865-a869); see docs/assets/README.md, "Design canvas artwork".
// Text-free by rule (AGENTS.md rule 2): words come from the page and every figure from the generated files. Colours are
// the --art-* variables in src/styles/art-palette.css, one set for light and one for dark.

export const ASSISTANT_ART_LABEL =
    "Your assistant app on the left, connected to Vestagraph’s public facts on the right";

/** The assistant panel scene (240 by 132). */
export function AssistantArt({ label = ASSISTANT_ART_LABEL }: { label?: string }) {
    return (
        <svg
            role="img"
            aria-label={label}
            viewBox="0 0 240 132"
            className="block h-auto w-full max-w-65 rounded-2xl"
        >
            <rect width="240" height="132" className="vga-f1" />
            <rect
                x="16"
                y="26"
                width="84"
                height="80"
                rx="10"
                strokeWidth="1.5"
                className="vga-f91 vga-s15"
            />
            <path
                d="M28 44h60M28 58h44M28 72h52"
                strokeWidth="2"
                strokeLinecap="round"
                className="vga-s15"
            />
            <circle cx="32" cy="90" r="4" className="vga-f92" />
            <path
                d="M104 66h32"
                strokeWidth="2"
                strokeDasharray="4 4"
                strokeLinecap="round"
                className="vga-s17"
            />
            <path
                d="M130 60l6 6-6 6"
                fill="none"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="vga-s17"
            />
            <rect
                x="140"
                y="26"
                width="84"
                height="80"
                rx="10"
                strokeWidth="1.5"
                className="vga-f93 vga-s17"
            />
            <path
                d="M152 90V70l12-10 12 10v20M152 90h24"
                fill="none"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="vga-s17"
            />
            <circle cx="204" cy="48" r="8" fill="none" strokeWidth="2" className="vga-s17" />
            <path
                d="M200 48l3 3 5-6"
                fill="none"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="vga-s17"
            />
        </svg>
    );
}
