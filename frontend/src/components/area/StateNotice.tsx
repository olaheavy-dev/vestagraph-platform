import { useId, type ReactNode } from "react";

/**
 * How a state card looks (v3, #585; the pilot direction's "Errors and missing data": help people tell missing data, a failed request and an
 * unsupported place apart). "gap": nothing is known about the postcode (too new, retired, no location), the 1.5 px dashed linen gap card.
 * "unsupported": the place is outside what we cover (Wales, Scotland, Northern Ireland, a Crown dependency), linen with the slate outline.
 * "failed": a request or a connection failed, linen with the amber rule of a warning. "notice": a note on a result (the border, every
 * source unavailable), linen with a hairline. The words are the same whatever the look.
 */
export type StateTone = "gap" | "unsupported" | "failed" | "notice";

const TONES: { [tone in StateTone]: string } = {
    gap: "atlas-gap",
    unsupported:
        "atlas-linen rounded-(--border-radius-md) border-[1.5px] border-(--color-border-complement)",
    failed: "atlas-linen rounded-(--border-radius-md) border border-(--atlas-linen-edge) border-l-4 border-l-(--color-status-warning)",
    notice: "atlas-linen rounded-(--border-radius-md) border border-(--atlas-linen-edge)",
};

/**
 * One state of a check that is not a result (AreaStatesPilot, B22): what happened, the cause in plain words, what it does not mean
 * (so a gap is never read as a clean result, rule 7) and one action. The region is named by its own heading. The heading takes
 * focus when the state appears (`data-state-heading`, keyboard access), unless `focusTarget` is false.
 */
export function StateNotice({
    title,
    cause,
    reassurance,
    action,
    focusTarget = true,
    tone = "notice",
}: {
    title: string;
    cause?: ReactNode;
    reassurance?: ReactNode;
    action?: ReactNode;
    focusTarget?: boolean;
    tone?: StateTone;
}) {
    const headingId = useId();
    return (
        <section
            aria-labelledby={headingId}
            data-tone={tone}
            className={`${TONES[tone]} flex flex-col items-start gap-2 p-5`}
        >
            <h2
                id={headingId}
                tabIndex={-1}
                data-state-heading={focusTarget ? "" : undefined}
                className="type-subsection font-display"
            >
                {title}
            </h2>
            {cause === undefined ? null : <p className="type-body">{cause}</p>}
            {reassurance === undefined ? null : (
                <p className="type-body text-secondary">{reassurance}</p>
            )}
            {action}
        </section>
    );
}
