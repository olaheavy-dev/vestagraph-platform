/**
 * The header of a found result (B1 version): the postcode, the place line and, for a sample, the "Sample data" label (LAND-04,
 * FE-105), with the way back to the form. B2 adds Share and the desktop place header.
 */
export function ResultHeader({
    postcode,
    placeName,
    sample,
}: {
    postcode: string;
    placeName: string | null;
    sample: boolean;
}) {
    return (
        <header className="flex flex-col gap-1">
            <a
                href="/area"
                className="text-link inline-flex min-h-11 items-center self-start font-medium"
            >
                ← Check another postcode
            </a>
            <h2 className="type-section">{postcode}</h2>
            <p className="type-body">{placeName === null ? "England" : `${placeName} · England`}</p>
            {sample ? (
                <p>
                    <span className="inline-block rounded-full border border-(--color-divider) px-3 py-1 text-sm font-medium">
                        Sample data
                    </span>
                    <span className="sr-only"> a made-up town</span>
                </p>
            ) : null}
        </header>
    );
}
