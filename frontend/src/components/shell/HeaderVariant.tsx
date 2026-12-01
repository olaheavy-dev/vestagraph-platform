"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** The landing page has its own header and footer layout (board: Landing); every other page uses the inner one. */
export function useShellVariant(): "landing" | "inner" {
    return usePathname() === "/" ? "landing" : "inner";
}

/**
 * The header element. It reads the path and sets `data-variant="landing" | "inner"`, and globals.css does the rest (the
 * landing's 76 px bar, nav links and phone Menu against the inner pages' Display button). A route group per variant would
 * rename every page file, so this small island does it instead (design, approach 6).
 */
export function HeaderVariant({ children }: { children: ReactNode }) {
    return (
        <header data-variant={useShellVariant()} className="glass-header site-header">
            {children}
        </header>
    );
}

/** The footer element, with the same `data-variant` (the landing's footer sits in the 1152 px container). */
export function FooterVariant({ children }: { children: ReactNode }) {
    return (
        <footer data-variant={useShellVariant()} className="site-footer">
            {children}
        </footer>
    );
}
