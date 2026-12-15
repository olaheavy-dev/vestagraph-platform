/**
 * A place's distance bar (DA-48): a track with a fill whose width is the percent the server or the answer gives (its distance against
 * the farthest held place, worked out by the area package; nothing is worked out here, rule 2). A real 0% keeps a small minimum mark
 * (founder, DA-48 note), so it never looks like a place with no bar. The distance beside it says the same in words, so the bar is hidden
 * from screen readers. It prints with its colours (print-color-adjust: exact): a default print would otherwise drop background fills.
 * Used by the Places ledger (a category fill on the linen track) and the chat's Nearby widget (a neutral fill on the widget's divider
 * token, which the chat page loads); each passes its own track and fill classes.
 */
export function DistanceBar({
    percent,
    trackClass,
    fillClass,
    pin,
    className = "",
}: {
    percent: number;
    trackClass: string;
    fillClass: string;
    pin?: string;
    className?: string;
}) {
    return (
        <span
            aria-hidden="true"
            data-distance-bar={percent}
            className={`block h-1 w-full overflow-hidden rounded-full [print-color-adjust:exact] ${trackClass} ${className}`}
        >
            <span
                data-bar-fill=""
                data-pin={pin}
                data-minimum-mark={percent === 0 ? "" : undefined}
                className={`block h-full min-w-1 rounded-full [print-color-adjust:exact] ${fillClass}`}
                style={{ width: `${percent}%` }}
            />
        </span>
    );
}
