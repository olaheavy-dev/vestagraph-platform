import type { ReactNode } from "react";

/**
 * One state of a check that is not a result (AreaStatesPilot): what happened, the cause in plain words, what it does not mean
 * (so a gap is never read as a clean result, rule 7) and, when there is one, the action.
 */
export function StateNotice({
    title,
    cause,
    reassurance,
    action,
}: {
    title: string;
    cause: string;
    reassurance?: string;
    action?: ReactNode;
}) {
    return (
        <section className="surface-card flex flex-col items-start gap-2 p-5" aria-label={title}>
            <h2 className="type-subsection">{title}</h2>
            <p className="type-body">{cause}</p>
            {reassurance === undefined ? null : (
                <p className="type-body text-secondary">{reassurance}</p>
            )}
            {action}
        </section>
    );
}
