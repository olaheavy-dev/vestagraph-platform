import type { ReactNode } from "react";
import type { PlaceView } from "@/lib/area/view";
import { PinBadge } from "./PinBadge";
import { SourceStampLink } from "./SourceStampLink";

/**
 * The Places ledger (v3 review): "Places near <postcode>" on Quiet Linen/Slate, nearest first, each with its category pin, its name, its
 * kind and a walking time only where one is held on the left (no middots), the engine's distance right-aligned in tabular figures, and its
 * source. There is no map this batch, so there are no numbered pins. `after` (Remember postcodes) sits straight under it. When a topic's
 * detail is open (B3) it takes this column's place.
 */
export function RightColumn({
    postcode,
    places,
    detail,
    after,
}: {
    postcode: string;
    places: PlaceView[];
    detail?: ReactNode;
    after?: ReactNode;
}) {
    // The panel stays in view as the page scrolls (it scrolls inside itself), so opening a lower row does not move the page away from it.
    // (AreaResult moves Remember postcodes under How we got this while a panel is open, so the panel has the whole column to stick in.)
    if (detail) return <div className="sticky top-4">{detail}</div>;
    return (
        <div className="flex flex-col gap-4">
            <aside
                aria-labelledby="places-heading"
                className="atlas-linen flex flex-col gap-2 rounded-(--border-radius-xl) border border-(--atlas-linen-edge) p-4 md:p-5"
            >
                <h2 id="places-heading" className="type-subsection">
                    Places near <span className="whitespace-nowrap">{postcode}</span>
                </h2>
                <p className="text-secondary m-0 text-sm">
                    Nearest first. Distances are straight-line from the postcode centre; a walking
                    time shows only where we hold one.
                </p>
                <ul role="list" className="m-0 flex list-none flex-col p-0">
                    {places.map((place) => (
                        <li
                            key={place.recordId}
                            className="flex items-start gap-3 border-t border-(--atlas-linen-edge) py-2.5"
                        >
                            <PinBadge icon={place.icon} />
                            <div className="flex min-w-0 flex-1 flex-col">
                                <span className="text-sm font-medium">{place.name}</span>
                                <span className="text-secondary text-xs">
                                    {place.kind} — {place.walking}
                                </span>
                                <SourceStampLink stamp={place.stamp} />
                            </div>
                            <span className="flex-none pt-0.5 text-sm font-semibold whitespace-nowrap tabular-nums">
                                {place.display}
                            </span>
                        </li>
                    ))}
                </ul>
            </aside>
            {after}
        </div>
    );
}
