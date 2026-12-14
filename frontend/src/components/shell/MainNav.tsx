"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MouseEvent } from "react";
import { MAIN_LINKS } from "./nav-links";

/**
 * True when `href` is the page the user is on (FE-123, founder, 14 Dec 2026: "Yes, bold plus aria-current"). The path is
 * compared without its `#` part, so `/area` and `/area#…` both count as Check an area; a page under a link's path (such as a
 * later `/area/…`) counts too. The landing (`/`) is never a Main nav link, so it never marks one.
 */
export function isCurrentPage(pathname: string | null, href: string): boolean {
    if (pathname === null) return false;
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
    return path === href || path.startsWith(`${href}/`);
}

/**
 * The Main nav's links, used by the header's nav (from `md`) and the phone Menu's sheet, so both list the same links in the
 * same order. The current page's link carries `aria-current="page"` and is bold (FE-123); every link stays a link.
 */
export function MainNavLinks({
    className,
    onLinkClick,
}: {
    className: string;
    /** Called on each click, with whether the link is the current page's (choosing it does not change the page). */
    onLinkClick?: (event: MouseEvent<HTMLAnchorElement>, current: boolean) => void;
}) {
    const pathname = usePathname();
    return (
        <>
            {MAIN_LINKS.map(({ href, label }) => {
                const current = isCurrentPage(pathname, href);
                return (
                    <Link
                        key={href}
                        href={href}
                        aria-current={current ? "page" : undefined}
                        onClick={onLinkClick && ((event) => onLinkClick(event, current))}
                        className={`${className} aria-[current=page]:font-bold`}
                    >
                        {label}
                    </Link>
                );
            })}
        </>
    );
}
