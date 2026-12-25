import type { CheckThisRow as CheckThisItem } from "@/lib/area/view";
import { OutboundLink } from "./OutboundLink";

/**
 * A "Check this" row (TOPIC-35, TOPIC-36, TOPIC-39): what we have not checked and where to check it. It shows no result, status,
 * tick or colour for the postcode.
 */
export function CheckThisRow({ item }: { item: CheckThisItem }) {
    return (
        // The slate "Check this" callout of the v3 review: the slate complement's tint and outline, never a status colour.
        <div className="flex flex-col gap-1 rounded-(--border-radius-md) border border-dashed border-(--color-border-complement) bg-(--color-bg-tint-illustration) p-3 px-[min(0.75rem,8%)]">
            <p className="m-0 flex flex-wrap items-center gap-2 text-sm font-medium">
                <span className="rounded-full border border-(--color-border-complement) px-2 py-0.5 text-xs text-(--color-accent-complement)">
                    Check this
                </span>
                <span>{item.title}</span>
            </p>
            <p className="text-secondary m-0 text-sm">{item.text}</p>
            <OutboundLink href={item.link.url}>{item.link.text}</OutboundLink>
        </div>
    );
}
