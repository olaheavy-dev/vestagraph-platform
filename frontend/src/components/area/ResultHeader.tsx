import type { Found } from "@/lib/area/types";

const NATION_NAMES: { [nation in Found["nation"]]: string } = { england: "England" };

/**
 * The header of a found result (B1 version): the postcode, the place line (the answer's nation, and the made-up town of a sample) and,
 * for a sample, the "Sample data: a made-up town" label (LAND-04, FE-46, FE-105), with the way back to the form. The postcode keeps
 * to one line and takes focus when the result appears. B2 adds Share and the desktop place header.
 */
export function ResultHeader({
    postcode,
    nation,
    placeName,
    sample,
}: {
    postcode: string;
    nation: Found["nation"];
    placeName: string | null;
    sample: boolean;
}) {
    const nationName = NATION_NAMES[nation];
    return (
        <header className="flex flex-col gap-1">
            <a
                href="/area"
                className="text-link inline-flex min-h-11 items-center self-start font-medium"
            >
                ← Check another postcode
            </a>
            <h2
                tabIndex={-1}
                data-state-heading=""
                className="type-section whitespace-nowrap outline-none"
            >
                {postcode}
            </h2>
            <p className="type-body">
                {placeName === null ? nationName : `${placeName} · ${nationName}`}
            </p>
            {sample ? (
                <p>
                    <span className="inline-block rounded-full border border-(--color-divider) px-3 py-1 text-sm font-medium">
                        Sample data: a made-up town
                    </span>
                </p>
            ) : null}
        </header>
    );
}
