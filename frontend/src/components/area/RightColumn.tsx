import type { ReactNode } from "react";
import type { PlaceView } from "@/lib/area/view";
import { SourceStampLink } from "./SourceStampLink";

/**
 * The desktop right column: the places we hold, nearest first, with the distance, a walking time only where one is held, and the
 * source. There is no map this batch, so the numbered pins and "The numbers match the pins" are gone (copy-review item 3). When a
 * topic's detail is open (B3) it takes this column's place.
 */
export function RightColumn({ places, detail }: { places: PlaceView[]; detail?: ReactNode }) {
    if (detail) return <aside>{detail}</aside>;
    return (
        <aside aria-labelledby="places-heading" className="surface-card flex flex-col gap-2 p-4">
            <h2 id="places-heading" className="type-subsection">
                Places near this postcode
            </h2>
            <p className="type-body m-0 text-sm">
                Nearest first. Distances are straight-line from the postcode centre; a walking time
                shows only where we hold one.
            </p>
            <ul role="list" className="m-0 flex list-none flex-col p-0">
                {places.map((place) => (
                    <li
                        key={place.recordId}
                        className="flex flex-col py-2 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-(--color-divider)"
                    >
                        <span className="text-sm font-medium">{place.name}</span>
                        <span className="text-secondary text-xs">
                            {place.kind} · {place.display} · {place.walking}
                        </span>
                        <SourceStampLink stamp={place.stamp} />
                    </li>
                ))}
            </ul>
        </aside>
    );
}
