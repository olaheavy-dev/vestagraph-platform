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
    small = false,
}: {
    href: string;
    children: ReactNode;
    external?: boolean;
    /** The landing's section links are 14 px on the boards (L-7); inner pages use the 17 px size. */
    small?: boolean;
}) {
    const className = small ? "arrow-link text-sm" : "arrow-link";
    if (external) {
        return (
            <a href={href} className={className} target="_blank" rel="noopener noreferrer">
                {children}
                <span className="sr-only">, opens in a new tab</span>{" "}
                <span aria-hidden="true">↗</span>
            </a>
        );
    }
    return (
        <Link href={href} className={className}>
            {children} <span aria-hidden="true">→</span>
        </Link>
    );
}
