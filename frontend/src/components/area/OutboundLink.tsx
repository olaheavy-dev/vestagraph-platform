import type { ReactNode } from "react";

/** An outbound link: a new tab, and no Referer (AREA-18; decisions 0014 and 0046). Nothing is sent until it is clicked. */
export function OutboundLink({
    href,
    children,
    className = "text-link inline-flex min-h-11 items-center font-medium",
    describedBy,
}: {
    href: string;
    children: ReactNode;
    className?: string;
    describedBy?: string;
}) {
    return (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={className}
            aria-describedby={describedBy}
        >
            {children}
        </a>
    );
}
