import { useId } from "react";

// The "Lit doorway" mark, compact form (two ruled lines), from the Logo board of the design canvas (docs/assets/README.md,
// "Design canvas artwork"). The block follows the accent colour and the hearth dot the hearth colour, so light and dark need no
// second file. Without a size it fills the box around it (the header sizes that box: 34, 30 or 26 px). Trade-mark clearance (decision 0009) is a launch blocker (register line FE-93).
export function BrandMark({ size }: { size?: 26 | 30 | 34 }) {
    const id = `vga-bm-${useId().replace(/:/g, "")}`;
    return (
        <svg
            aria-hidden="true"
            width={size ?? "100%"}
            height={size ?? "100%"}
            viewBox="0 0 64 64"
            className="block flex-none"
            data-brand-mark
        >
            <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
                <rect x="6" y="6" width="52" height="52" rx="4" fill="#FFFFFF" />
                <path d="M13 11 H31 V40 H13 Z" fill="#000000" />
                <path d="M13.00 40.00 L19.84 40.00 L46.92 60.02 L34.00 68.00 Z" fill="#000000" />
                <path d="M24.16 40.00 L31.00 40.00 L68.00 47.00 L55.08 54.98 Z" fill="#000000" />
            </mask>
            <rect
                x="6"
                y="6"
                width="52"
                height="52"
                mask={`url(#${id})`}
                style={{ fill: "var(--color-accent-primary)" }}
            />
            <circle cx="22" cy="21" r="5" style={{ fill: "var(--color-hearth)" }} />
        </svg>
    );
}
