import { Icon } from "@/components/art/Icon";
import type { SourceStamp } from "@/lib/area/sources";

/**
 * A source stamp (FE-33, AREA-26): the source's icon, its name and a "↗" mark, a link to the official page. No status word and no
 * date. A source with no recorded official page shows its name as plain text, with no "↗" (rule 1).
 */
export function SourceStampLink({ stamp }: { stamp: SourceStamp }) {
    const body = (
        <>
            <Icon name={stamp.icon} size={16} />
            <span>{stamp.name}</span>
        </>
    );
    if (stamp.url === null) {
        return (
            <span
                data-stamp=""
                className="text-secondary inline-flex min-h-11 items-center gap-1 text-xs font-medium"
            >
                {body}
            </span>
        );
    }
    return (
        <a
            data-stamp=""
            href={stamp.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${stamp.name}, opens the official source`}
            className="text-secondary inline-flex min-h-11 items-center gap-1 text-xs font-medium no-underline hover:underline"
        >
            {body}
            <span aria-hidden="true">↗</span>
        </a>
    );
}

export function StampList({ stamps }: { stamps: SourceStamp[] }) {
    if (stamps.length === 0) return null;
    return (
        <ul role="list" className="m-0 flex list-none flex-wrap gap-x-3 p-0">
            {stamps.map((stamp) => (
                <li key={stamp.name}>
                    <SourceStampLink stamp={stamp} />
                </li>
            ))}
        </ul>
    );
}
