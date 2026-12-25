import { Icon } from "@/components/art/Icon";
import type { SourceStamp } from "@/lib/area/sources";

/**
 * A source stamp (FE-33, AREA-26; FE-107): the source's icon and its name, as the record states it. There is no link and no "↗": until the
 * licence register records each real source, the stamp names only the sample's own label, never a real dataset (rule 1).
 *
 * It is text, not a control (FE-107), so it has no 44 px minimum height (FE-127; founder, 16 Dec 2026: "Remove everywhere
 * (Recommended)"): 12 px at 500 on a 16 px line, wrapping between words like a sentence. The 14 px icon and the label's first word stay
 * together (one inline box), so an icon never ends a line alone, and one very long word may break inside it so nothing scrolls sideways. The label is
 * quoted whole (FE-107), so the stamp's text is the record's label word for word.
 */
export function SourceStampLink({ stamp }: { stamp: SourceStamp }) {
    const space = stamp.name.indexOf(" ");
    const first = space === -1 ? stamp.name : stamp.name.slice(0, space);
    const rest = space === -1 ? "" : stamp.name.slice(space);
    return (
        <span data-stamp="" className="text-secondary text-xs font-medium [overflow-wrap:anywhere]">
            {/* One inline box, so the icon and the first word move to a new line together; max-w-full lets that word still
                break inside the box when it is wider than the line, at 320 px with large text (#682). */}
            <span className="inline-block max-w-full">
                <span className="mr-1 inline-block align-[-3px]">
                    <Icon name={stamp.icon} size={14} />
                </span>
                {first}
            </span>
            {rest}
        </span>
    );
}

/**
 * A fact's source stamps as a list. By default the stamps wrap in a row, 12 px apart across and 4 px apart down, so wrapped 16 px stamps
 * never touch (How we got this, the topic details panel). `inline` (FE-127) flows the stamps after the words before them on the same line,
 * as a topic row's level line draws them, 12 px apart; `label` names the list ("Sources for Schools"), so no two lists on the page share a
 * name.
 */
export function StampList({
    stamps,
    inline = false,
    label,
}: {
    stamps: SourceStamp[];
    inline?: boolean;
    label?: string;
}) {
    if (stamps.length === 0) return null;
    return (
        <ul
            role="list"
            aria-label={label}
            className={
                inline
                    ? "relative z-10 m-0 inline list-none p-0"
                    : "m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0"
            }
        >
            {stamps.map((stamp) => (
                <li key={stamp.name} className={inline ? "mr-3 inline last:mr-0" : undefined}>
                    <SourceStampLink stamp={stamp} />
                </li>
            ))}
        </ul>
    );
}

/**
 * A fact's level line with its sources inline (FE-127; founder, 16 Dec 2026: "Approve, inline everywhere (Recommended)"): the area the
 * fact covers ("From the postcode centre"), then each source stamp on the same 12 px line, wrapping like a sentence. Nothing folds. With
 * no level words (Recorded crime's summary already says "within 1 mile"), the stamps are the line on their own. Only the line's text (the
 * level words and the stamps, inline boxes) sits above a topic row's open-the-topic area (`relative z-10`), so the text can be selected
 * without opening the topic, while a click on the line's blank space opens the topic like the rest of the row. With a `label` the stamps
 * are a list of that name (a topic row: "Sources for Schools"); without one (an At a glance card, which always holds one stamp) the stamp
 * follows the level words as plain text, so a screen reader does not announce a list of one inside the card's own list item.
 */
export function LevelLine({
    level,
    stamps,
    label,
}: {
    level: string | null;
    stamps: SourceStamp[];
    label?: string;
}) {
    if (level === null && stamps.length === 0) return null;
    return (
        <div data-level-line="" className="text-secondary text-xs [overflow-wrap:anywhere]">
            {level === null ? null : (
                <p
                    className={`relative z-10 m-0 inline text-xs ${stamps.length === 0 ? "" : "mr-3"}`}
                >
                    {level}
                </p>
            )}
            {label === undefined ? (
                stamps.map((stamp) => (
                    <span key={stamp.name} className="relative z-10 mr-3 last:mr-0">
                        <SourceStampLink stamp={stamp} />
                    </span>
                ))
            ) : (
                <StampList stamps={stamps} inline label={label} />
            )}
        </div>
    );
}
