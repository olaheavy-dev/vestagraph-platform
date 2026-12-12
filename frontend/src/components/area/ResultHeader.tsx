import { useState } from "react";
import type { Found } from "@/lib/area/types";
import { ShareButton } from "./ShareButton";

const NATION_NAMES: { [nation in Found["nation"]]: string } = { england: "England" };

// A sample's made-up town keeps "Town · England"; a real postcode names its council: "<council>, England" (AREA-58).
function placeLine(placeName: string | null, nationName: string, sample: boolean): string {
    if (placeName === null) return nationName;
    return sample ? `${placeName} · ${nationName}` : `${placeName}, ${nationName}`;
}

/**
 * The header of a found result (its postcode is the page's one h1; the page's own "Check an area" title is hidden while a result shows): the way back to the form, the postcode with Share beside it (SHARE-01), the place line (the answer's
 * nation, and the made-up town of a sample) and, for a sample, the "Sample data: a made-up town" label (LAND-04, FE-46, FE-105). The
 * postcode keeps to one line and takes focus when the result appears. There is no map and no Compare, Set priorities, Ask about this
 * area or Print this batch (FE-105).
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
    // Where a refused copy is drawn: after the place line, full width, while Share stays beside the postcode.
    const [failureSlot, setFailureSlot] = useState<HTMLElement | null>(null);
    return (
        <header className="flex flex-col gap-1">
            <a
                href="/area"
                className="text-link inline-flex min-h-11 items-center self-start font-medium"
            >
                ← Check another postcode
            </a>
            <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                <h1
                    tabIndex={-1}
                    data-state-heading=""
                    className="type-page-title whitespace-nowrap outline-none"
                >
                    {postcode}
                </h1>
                <ShareButton postcode={postcode} failureSlot={failureSlot} />
            </div>
            <p className="type-body">{placeLine(placeName, nationName, sample)}</p>
            <div ref={setFailureSlot} role="status" className="empty:hidden" />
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
