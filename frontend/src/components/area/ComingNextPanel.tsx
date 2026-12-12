/**
 * "Coming next · not available yet" (AREA-11): saving a home, and tracking questions and answers for each home, are described and never
 * offered. No button, link or field.
 */
export function ComingNextPanel() {
    return (
        <section
            aria-labelledby="coming-next-heading"
            className="surface-card flex flex-col gap-1 p-4"
        >
            <h2 id="coming-next-heading" className="type-subsection">
                Coming next · not available yet
            </h2>
            <p className="type-body m-0">
                Saving a home, and tracking questions and answers for each home, are coming next.
                They are not available yet.
            </p>
        </section>
    );
}
