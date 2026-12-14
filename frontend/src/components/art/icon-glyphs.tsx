// Exported from the design canvas (project boards, version 1796076865-a869); see docs/assets/README.md, "Design canvas artwork".
// Text-free by rule (AGENTS.md rule 2): words come from the page and every figure from the generated files. Colours are
// the --art-* variables in src/styles/art-palette.css, one set for light and one for dark.

/*! Tabler Icons credit: `source-deprivation` is the same drawing as Tabler's `stack-2` (https://github.com/tabler/tabler-icons).
   @license MIT. Copyright (c) 2020-2026 Paweł Kuna. The full permission notice is in docs/assets/README.md, "Tabler Icons licence"
   and must stay with this drawing. `chevron`, `chevron-right` and `close` are plain shapes that also appear in Tabler, Lucide and Heroicons.
   Everything else is the project's own design (docs/assets/README.md).
   Thirty-icon grid from the board's Craft page: 24 point grid, 1.75 stroke, round caps and joins (the Icon component sets those).
   Glyph geometry only. "tinted" adds the soft fill the pin chips on the boards use. */
import type { ReactNode } from "react";

export const ICON_NAMES = [
    "bus",
    "rail",
    "shop",
    "school",
    "park",
    "health",
    "pharmacy",
    "police",
    "worship",
    "display",
    "chat",
    "menu",
    "close",
    "chevron",
    "chevron-right",
    "external",
    "document",
    "upload",
    "check",
    "info",
    "source-stop",
    "source-map",
    "source-education",
    "source-flood",
    "source-crime",
    "source-prices",
    "source-broadband",
    "source-planning",
    "source-deprivation",
    "source-connectivity",
    "source-green-space",
    "source-affordability",
    "shield",
    "shield-check",
    "house",
    "map-folded",
    "panel",
    "sprout",
    "archive",
    "eye",
    "plug",
    "lock",
    "bolt",
    "speech-square",
] as const;
export type IconName = (typeof ICON_NAMES)[number];

export const GLYPHS: Record<IconName, (props: { tinted: boolean }) => ReactNode> = {
    bus: ({ tinted }: { tinted: boolean }) => (
        <>
            {tinted && (
                <rect
                    x="4.5"
                    y="3.5"
                    width="15"
                    height="16"
                    rx="2.5"
                    fill="currentColor"
                    fillOpacity={0.14}
                    stroke="none"
                />
            )}
            <rect x="4.5" y="3.5" width="15" height="16" rx="2.5" />
            <path d="M6.5 7.5h11M6.5 12h11" />
            <path d="M7 5.6h2.4M10.8 5.6h2.4M14.6 5.6h2.4M7 9.8h2.4M10.8 9.8h2.4M14.6 9.8h2.4" />
            <circle cx="8" cy="20" r="1.6" />
            <circle cx="16" cy="20" r="1.6" />
            <path d="M6.5 16h3M14.5 16h3" />
        </>
    ),
    rail: ({ tinted }: { tinted: boolean }) => (
        <>
            {tinted && (
                <path
                    d="M7 3.5h10a3 3 0 0 1 3 3V15a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6.5a3 3 0 0 1 3-3z"
                    fill="currentColor"
                    fillOpacity={0.14}
                    stroke="none"
                />
            )}
            <path d="M7 3.5h10a3 3 0 0 1 3 3V15a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6.5a3 3 0 0 1 3-3z" />
            <rect x="7" y="6.5" width="10" height="5" rx="1.2" />
            <circle cx="8.5" cy="14.8" r="1" />
            <circle cx="15.5" cy="14.8" r="1" />
            <path d="M8 18l-2.5 3M16 18l2.5 3M6.5 21h11" />
        </>
    ),
    shop: () => (
        <>
            <path d="M2.5 4h2.5l2.4 10.5h10.2l2.4-7.5H6.3" />
            <path d="M7.6 9.5h11.2M8.7 12h9.3M10.6 7v7.5M13.5 7v7.5M16.4 7v7.5" strokeWidth="1.2" />
            <path d="M7.4 14.5l-.8 2.5h11.6" />
            <circle cx="8.5" cy="19.5" r="1.6" />
            <circle cx="16.5" cy="19.5" r="1.6" />
        </>
    ),
    school: ({ tinted }: { tinted: boolean }) => (
        <>
            <path d="M3.5 20.5h17M5 20.5V11l7-5 7 5v9.5" />
            <path d="M12 6V2.5" />
            {tinted && (
                <path d="M12 2.5h3.5l-1 1.4 1 1.4H12" fill="currentColor" fillOpacity={0.3} />
            )}
            <circle cx="12" cy="11" r="1.8" />
            <path d="M10 20.5v-4.5h4v4.5M6.8 14h2M15.2 14h2" />
        </>
    ),
    park: ({ tinted }: { tinted: boolean }) => (
        <>
            <path d="M12 21v-6.5" />
            {tinted && (
                <path
                    d="M12 3c-3.8 0-6.5 2.8-6.5 6.2 0 3.2 2.6 5.3 6.5 5.3s6.5-2.1 6.5-5.3C18.5 5.8 15.8 3 12 3z"
                    fill="currentColor"
                    fillOpacity={0.14}
                    stroke="none"
                />
            )}
            <path d="M12 3c-3.8 0-6.5 2.8-6.5 6.2 0 3.2 2.6 5.3 6.5 5.3s6.5-2.1 6.5-5.3C18.5 5.8 15.8 3 12 3z" />
            <path d="M12 14.5l-2.6-2.6M12 12.4l2.4-2.4M8.5 21h7" />
        </>
    ),
    health: ({ tinted }: { tinted: boolean }) => (
        <>
            <path d="M6 3.5v5.5a4 4 0 0 0 8 0V3.5" />
            <path d="M4.5 3.5h3M12.5 3.5h3" />
            <path d="M10 13v2.5a4.5 4.5 0 0 0 9 0v-3" />
            {tinted && (
                <circle
                    cx="19"
                    cy="10.5"
                    r="2.2"
                    fill="currentColor"
                    fillOpacity={0.14}
                    stroke="none"
                />
            )}
            <circle cx="19" cy="10.5" r="2.2" />
        </>
    ),
    pharmacy: ({ tinted }: { tinted: boolean }) => (
        <>
            {tinted && (
                <path
                    d="M9.2 3.5h5.6v5.7h5.7v5.6h-5.7v5.7H9.2v-5.7H3.5V9.2h5.7z"
                    fill="currentColor"
                    fillOpacity={0.14}
                    stroke="none"
                />
            )}
            <path d="M9.2 3.5h5.6v5.7h5.7v5.6h-5.7v5.7H9.2v-5.7H3.5V9.2h5.7z" />
        </>
    ),
    police: ({ tinted }: { tinted: boolean }) => (
        <>
            {tinted && (
                <path
                    d="M5 18.5c0-5 1.6-11.2 7-13 5.4 1.8 7 8 7 13"
                    fill="currentColor"
                    fillOpacity={0.14}
                    stroke="none"
                />
            )}
            <path d="M5 18.5c0-5 1.6-11.2 7-13 5.4 1.8 7 8 7 13" />
            <path d="M12 5.5V3.2" />
            <circle cx="12" cy="2.7" r=".9" fill="currentColor" />
            <path d="M3.5 18.5h17" />
            <path d="M12 9.5l1.4 1.5-1.4 2.6-1.4-2.6z" fill="currentColor" />
            <path d="M6.4 15.5h11.2" />
        </>
    ),
    worship: ({ tinted }: { tinted: boolean }) => (
        <>
            {tinted && (
                <path
                    d="M5 21V11l7-6 7 6v10"
                    fill="currentColor"
                    fillOpacity={0.14}
                    stroke="none"
                />
            )}
            <path d="M5 21V11l7-6 7 6v10M3.5 21h17" />
            <circle cx="12" cy="13.5" r="2.2" />
        </>
    ),
    display: () => (
        <>
            <circle cx="12" cy="12" r="8" />
            <path d="M12 4v16" />
            <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
        </>
    ),
    chat: () => (
        <>
            <path d="M4 5h16v11H9l-5 4z" />
            <path d="M8 9h8M8 12h5" />
        </>
    ),
    menu: () => (
        <>
            <path d="M4 7h16M4 12h16M4 17h16" />
        </>
    ),
    close: () => (
        <>
            <path d="M6 6l12 12M18 6L6 18" />
        </>
    ),
    chevron: () => (
        <>
            <path d="M6 9l6 6 6-6" />
        </>
    ),
    "chevron-right": () => (
        <>
            <path d="M9 6l6 6-6 6" />
        </>
    ),
    external: () => (
        <>
            <path d="M7.2 16.8L16.8 7.2M9.6 7.2h7.2v7.2" />
        </>
    ),
    upload: () => (
        <>
            <path d="M12 15V4M8 8l4-4 4 4M5 14v5h14v-5" />
        </>
    ),
    check: () => (
        <>
            <path d="M5 12.5l4.5 4.5L19 7.5" />
        </>
    ),
    info: () => (
        <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v6M12 7.5v.01" />
        </>
    ),
    document: () => (
        <>
            <path d="M7 3h7l5 5v13H7z" />
            <path d="M14 3v5h5M10 13h6M10 17h4" />
        </>
    ),
    "source-stop": () => (
        <>
            <rect x="5" y="4" width="14" height="13" rx="3" />
            <path d="M5 11h14M8 20l1.5-3M16 20l-1.5-3" />
        </>
    ),
    "source-map": () => (
        <>
            <path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z" />
            <circle cx="12" cy="10" r="2" />
        </>
    ),
    "source-education": () => (
        <>
            <path d="M3 9l9-4 9 4-9 4z" />
            <path d="M7 11v5c3 2 7 2 10 0v-5" />
        </>
    ),
    "source-flood": () => (
        <>
            <path d="M3 16c2 0 2-1.5 4.5-1.5S9.5 16 12 16s2-1.5 4.5-1.5S19 16 21 16M3 20c2 0 2-1.5 4.5-1.5S9.5 20 12 20s2-1.5 4.5-1.5S19 20 21 20" />
            <path d="M12 3c2 3 3 4.5 3 6a3 3 0 0 1-6 0c0-1.5 1-3 3-6z" />
        </>
    ),
    "source-crime": () => (
        <>
            <rect x="4" y="4" width="16" height="16" rx="3" />
            <path d="M8 16v-3M12 16V8M16 16v-5" />
        </>
    ),
    "source-prices": () => (
        <>
            <path d="M4 4h7l9 9-7 7-9-9z" />
            <circle cx="8.5" cy="8.5" r="1.5" />
        </>
    ),
    "source-broadband": () => (
        <>
            <path d="M3.5 9a12 12 0 0 1 17 0M6.5 12.5a7.5 7.5 0 0 1 11 0M9.5 16a3 3 0 0 1 5 0" />
            <circle cx="12" cy="19" r="1" />
        </>
    ),
    "source-planning": () => (
        <>
            <path d="M4 20h16M6 20V9l6-4 6 4v11" />
            <path d="M10 20v-5h4v5" />
        </>
    ),
    "source-deprivation": () => (
        <>
            <path d="M12 4l8 4-8 4-8-4z" />
            <path d="M4 12l8 4 8-4M4 16l8 4 8-4" />
        </>
    ),
    "source-connectivity": () => (
        <>
            <circle cx="6" cy="18" r="2" />
            <circle cx="18" cy="6" r="2" />
            <path d="M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7" />
        </>
    ),
    "source-green-space": () => (
        <>
            <path d="M12 21v-6.5" />
            <path d="M12 3c-3.8 0-6.5 2.8-6.5 6.2 0 3.2 2.6 5.3 6.5 5.3s6.5-2.1 6.5-5.3C18.5 5.8 15.8 3 12 3z" />
            <path d="M12 14.5l-2.6-2.6M12 12.4l2.4-2.4M8.5 21h7" />
        </>
    ),
    "source-affordability": () => (
        <>
            <circle cx="7" cy="7" r="2.5" />
            <circle cx="17" cy="17" r="2.5" />
            <path d="M18 6L6 18" />
        </>
    ),
    // Batch 5 (FE-121 (1), 14 Dec 2026): twelve icons the approved renders draw, drawn for this set on the same grid. Own geometry.
    shield: () => (
        <>
            <path d="M12 3.2l7 2.6v5.4c0 4.6-3 8.1-7 9.6-4-1.5-7-5-7-9.6V5.8z" />
        </>
    ),
    "shield-check": () => (
        <>
            <path d="M12 3.2l7 2.6v5.4c0 4.6-3 8.1-7 9.6-4-1.5-7-5-7-9.6V5.8z" />
            <path d="M9 12.2l2.2 2.2 3.9-4.3" />
        </>
    ),
    house: () => (
        <>
            <path d="M3.5 11.5L12 4.2l8.5 7.3" />
            <path d="M5.5 10v9a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5v-9" />
            <path d="M10 20.5v-4.8h4v4.8" />
        </>
    ),
    "map-folded": () => (
        <>
            <path d="M3.5 6.5l4.7-2.2 7.6 2.2 4.7-2.2v13.2l-4.7 2.2-7.6-2.2-4.7 2.2z" />
            <path d="M8.2 4.3v13.2M15.8 6.5v13.2" />
        </>
    ),
    panel: () => (
        <>
            <rect x="4" y="4.5" width="16" height="15" rx="2.5" />
            <path d="M4 9.5h16M9.5 9.5v10" />
        </>
    ),
    sprout: () => (
        <>
            <path d="M12 18.3V10.5" />
            <path d="M12 14.5c-3 0-5.4-1.8-6-5 3.2 0 5.5 1.8 6 5z" />
            <path d="M12 10.5c.4-3.6 2.8-6 6.5-6-.2 3.8-2.7 6-6.5 6z" />
            <path d="M7.5 20.5c1.2-1.5 2.7-2.2 4.5-2.2s3.3.7 4.5 2.2z" />
        </>
    ),
    archive: () => (
        <>
            <rect x="3.5" y="4.5" width="17" height="4.5" rx="1.2" />
            <path d="M5 9v9.5a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5V9" />
            <path d="M10 12.8h4" />
        </>
    ),
    eye: () => (
        <>
            <path d="M2.8 12c2.2-4 5.4-6.2 9.2-6.2s7 2.2 9.2 6.2c-2.2 4-5.4 6.2-9.2 6.2S5 16 2.8 12z" />
            <circle cx="12" cy="12" r="2.8" />
        </>
    ),
    plug: () => (
        <>
            <path d="M9 3.5v4M15 3.5v4" />
            <path d="M6.5 7.5h11v3a5.5 5.5 0 0 1-11 0z" />
            <path d="M12 16v4.5" />
        </>
    ),
    lock: () => (
        <>
            <rect x="5" y="10.5" width="14" height="10" rx="2.2" />
            <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
            <path d="M12 14.5v2.2" />
        </>
    ),
    bolt: () => (
        <>
            <path d="M13.2 3L5.5 13.2h6l-1 7.8 8-10.4h-6.1z" />
        </>
    ),
    "speech-square": () => (
        <>
            <path d="M4.5 5.5A1.5 1.5 0 0 1 6 4h12a1.5 1.5 0 0 1 1.5 1.5V15a1.5 1.5 0 0 1-1.5 1.5H9.5l-5 4z" />
        </>
    ),
};
