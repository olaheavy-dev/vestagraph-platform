import { useId, type ReactNode } from "react";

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
}: {
    title: string;
    cause?: ReactNode;
    reassurance?: ReactNode;
    action?: ReactNode;
    focusTarget?: boolean;
}) {
    const headingId = useId();
    return (
        <section
            aria-labelledby={headingId}
            className="surface-card flex flex-col items-start gap-2 p-5"
        >
            <h2
                id={headingId}
                tabIndex={-1}
                data-state-heading={focusTarget ? "" : undefined}
                className="type-subsection outline-none"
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
