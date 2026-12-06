import Link from "next/link";
import type { RouteOnlyRow } from "@/lib/area/view";
import { OutboundLink } from "./OutboundLink";

/**
 * "Not yet covered here" (TOPIC-12, TOPIC-37, TOPIC-38, TOPIC-41): the topics we only link to. Each says what it is and links to the
 * official place to check. No fact, count, status or colour is shown for the postcode, and the postcode is sent nowhere.
 */
export function NotYetCovered({ rows }: { rows: RouteOnlyRow[] }) {
    return (
        <section
            id="not-yet-covered"
            aria-labelledby="not-yet-covered-heading"
            className="flex flex-col gap-2"
        >
            <h2
                id="not-yet-covered-heading"
                tabIndex={-1}
                data-jump-heading=""
                className="type-section outline-none"
            >
                Not yet covered here
            </h2>
            <p className="type-body m-0">
                We haven&apos;t checked these for this postcode. Each one says what it is and links
                to the official place to check.
            </p>
            <ul role="list" className="surface-card m-0 list-none overflow-hidden p-0">
                {rows.map((row) => (
                    <li
                        key={row.key}
                        className="flex flex-col gap-1 px-4 py-3 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-(--color-divider)"
                    >
                        <h3 className="m-0 text-base font-medium">{row.name}</h3>
                        <p className="m-0 text-sm font-medium">{row.marker}</p>
                        <p className="text-secondary m-0 text-sm">{row.text}</p>
                        {row.vestagraphLink === null ? null : (
                            <Link
                                href={row.vestagraphLink.href}
                                className="text-link inline-flex min-h-11 items-center font-medium"
                            >
                                {row.vestagraphLink.text}
                            </Link>
                        )}
                        {row.officialLink.url === null ? (
                            <p className="m-0 text-sm font-medium">{row.officialLink.text}</p>
                        ) : (
                            <OutboundLink href={row.officialLink.url}>
                                {row.officialLink.text}
                            </OutboundLink>
                        )}
                    </li>
                ))}
            </ul>
        </section>
    );
}
