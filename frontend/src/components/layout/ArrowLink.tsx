import Link from "next/link";
import type { ReactNode } from "react";

/**
 * A stand-alone link on its own line (board HW-5, PR-6, AC-3): at least 44 px tall, 17/500, underline offset 3, ending in
 * "→" or, for a link to another site, "↗" (which opens in a new tab and says so for a screen reader).
 */
export function ArrowLink({
    href,
    children,
    external = false,
}: {
    href: string;
    children: ReactNode;
    external?: boolean;
}) {
    if (external) {
        return (
            <a href={href} className="arrow-link" target="_blank" rel="noopener noreferrer">
                {children}
                <span className="sr-only">, opens in a new tab</span>{" "}
                <span aria-hidden="true">↗</span>
            </a>
        );
    }
    return (
        <Link href={href} className="arrow-link">
            {children} <span aria-hidden="true">→</span>
        </Link>
    );
}
