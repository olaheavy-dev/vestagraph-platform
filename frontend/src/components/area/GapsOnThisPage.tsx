import type { GapLine } from "@/lib/area/view";

/**
 * "Gaps on this page" (AREA-47): every record the source did not give a fact for, in its own words. A gap never reads as zero, none
 * or a clean result (rule 7).
 */
export function GapsOnThisPage({ gaps }: { gaps: GapLine[] }) {
    return (
        <section id="gaps" aria-labelledby="gaps-heading" className="flex flex-col gap-2">
            <h2 id="gaps-heading" tabIndex={-1} className="type-section outline-none">
                Gaps on this page
            </h2>
            <ul role="list" className="surface-card m-0 list-none overflow-hidden p-0">
                {gaps.map((gap) => (
                    <li
                        key={gap.recordId}
                        className="flex flex-col gap-0.5 px-4 py-3 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-(--color-divider)"
                    >
                        <span className="text-base font-medium">{gap.heading}</span>
                        <span className="text-sm font-medium">{gap.label}</span>
                        {gap.reassurance === null ? null : (
                            <span className="text-secondary text-sm">{gap.reassurance}</span>
                        )}
                    </li>
                ))}
            </ul>
        </section>
    );
}
