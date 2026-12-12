import { Icon } from "@/components/art/Icon";
import type { SourceStamp } from "@/lib/area/sources";

/**
 * A source stamp (FE-33, AREA-26; FE-107): the source's icon and its name, as the record states it. There is no link and no "↗": until the
 * licence register records each real source, the stamp names only the sample's own label, never a real dataset (rule 1).
 */
export function SourceStampLink({ stamp }: { stamp: SourceStamp }) {
    return (
        <span
            data-stamp=""
            className="text-secondary inline-flex min-h-11 items-center gap-1 text-xs font-medium"
        >
            <Icon name={stamp.icon} size={16} />
            <span>{stamp.name}</span>
        </span>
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
