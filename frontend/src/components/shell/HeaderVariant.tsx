"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * "landing" on `/`, "inner" elsewhere. Since 14 Dec 2026 (#609) every page shares the landing's header and footer layout; the
 * variant only decides, below `md`, whether the header shows the landing's Menu or an inner page's Display button (FE-104).
 */
export function useShellVariant(): "landing" | "inner" {
    return usePathname() === "/" ? "landing" : "inner";
}

/**
 * The header element. It reads the path and sets `data-variant="landing" | "inner"`, and globals.css does the rest (on a
 * phone, the landing's Menu against the inner pages' Display button). A route group per variant would rename every page
 * file, so this small island does it instead (design, approach 6).
 */
export function HeaderVariant({ children }: { children: ReactNode }) {
    return (
        <header data-variant={useShellVariant()} className="glass-header site-header">
            {children}
        </header>
    );
}
