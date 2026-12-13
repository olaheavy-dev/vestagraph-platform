import type { ReactNode } from "react";
import { ArrowLink } from "./ArrowLink";

/**
 * A landing section's header (board L-7; v2 design review, 12 Dec 2026): the heading, an optional one-sentence description (the uppercase eyebrow is gone), and on the right a link that drops under the heading on
 * phones. `size` picks the board's 40 px section heading or its 28 px sub-section heading. The heading's id is `id`.
 */
export function SectionHeader({
    id,
    description,
    title,
    size = "section",
    link,
}: {
    id: string;
    description?: string;
    title: string;
    size?: "section" | "subsection";
    link?: { href: string; label: ReactNode };
}) {
    return (
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
            <div className="flex min-w-0 flex-col gap-2">
                <h2 id={id} className={size === "section" ? "type-section" : "type-subsection"}>
                    {title}
                </h2>
                {description === undefined ? null : (
                    <p className="m-0 max-w-[40rem] text-(--color-text-secondary)">{description}</p>
                )}
            </div>
            {link === undefined ? null : (
                <ArrowLink href={link.href} small>
                    {link.label}
                </ArrowLink>
            )}
        </div>
    );
}
