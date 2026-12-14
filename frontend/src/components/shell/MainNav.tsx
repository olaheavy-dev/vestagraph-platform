"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MouseEvent } from "react";
import { MAIN_LINKS } from "./nav-links";

/**
 * True when `href` is the page the user is on (FE-123, founder, 14 Dec 2026: "Yes, bold plus aria-current"). `usePathname()`
 * has no `#` part, so `/area#…` counts as `/area`. The match is exact: no Main nav page has pages under it, and a 404 under
 * one (such as `/area/typo`) is not that page. The landing (`/`) is never a Main nav link, so it never marks one.
 */
export function isCurrentPage(pathname: string | null, href: string): boolean {
    if (pathname === null) return false;
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
    return path === href;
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
    /** Called on each click, with whether the link is the current page's (choosing it does not move to another page). */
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
                        onClick={(event) => {
                            onLinkClick?.(event, current);
                            // The current page's link from a fragment (Check an area's result, `/area#postcode=…`) loads the page
                            // afresh, as the result's own "← Check another postcode" link does: the form opens and focus starts at
                            // the top of the new page. A client-side move would change only the address, not the shown result.
                            if (
                                current &&
                                window.location.hash !== "" &&
                                event.button === 0 &&
                                !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
                            ) {
                                event.preventDefault();
                                window.location.assign(href);
                            }
                        }}
                        className={`${className} aria-[current=page]:font-bold`}
                    >
                        <span className="nav-label" data-label={label}>
                            {label}
                        </span>
                    </Link>
                );
            })}
        </>
    );
}
