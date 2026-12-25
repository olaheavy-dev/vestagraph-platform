import type { ReactNode } from "react";
import { attributionParts, type PlaceView } from "@/lib/area/view";
import { DistanceBar } from "@/components/DistanceBar";
import { OutboundLink } from "./OutboundLink";
import { categoryOf, PinBadge, type PinCategory } from "./PinBadge";
import { SourceStampLink } from "./SourceStampLink";

// The bar fill in each category's map colour (tokens.css), at least 3:1 against the linen panel and the bar's track in both themes.
const FILLS: { [category in PinCategory]: string } = {
    transport: "bg-(--color-map-marker-transport)",
    shops: "bg-(--color-map-marker-shops)",
    health: "bg-(--color-map-marker-health)",
    schools: "bg-(--color-map-marker-schools)",
    parks: "bg-(--color-map-marker-parks)",
    police: "bg-(--color-map-marker-police)",
    worship: "bg-(--color-map-marker-worship)",
};

/**
 * The Places ledger (v3 review): "Places near <postcode>" on Quiet Linen/Slate, nearest first, each with its category pin, its name, its
 * kind and a walking time only where one is held on the left (no middots), the distance bar the answer gives it (DA-48; none where
 * it has none), the engine's distance right-aligned in tabular figures, and its source. There is no map this batch, so there are no
 * numbered pins. `after` (Remember postcodes) sits straight under it. When a topic's detail is open (B3) it takes this column's place.
 */
export function RightColumn({
    postcode,
    places,
    attribution = [],
    stale = [],
    detail,
    after,
}: {
    postcode: string;
    places: PlaceView[];
    /** The places' licence lines, quoted from the answer (DA-49); none for the sample. */
    attribution?: string[];
    /** The stale line of each place topic whose source is past its allowed age, quoted from the answer (DA-54); none otherwise. */
    stale?: string[];
    detail?: ReactNode;
    after?: ReactNode;
}) {
    // The panel stays in view as the page scrolls (it scrolls inside itself), so opening a lower row does not move the page away from it.
    // (AreaResult moves Remember postcodes under How we got this while a panel is open, so the panel has the whole column to stick in.)
    if (detail) return <div className="sticky top-4">{detail}</div>;
    // A place measured another way (a park to its nearest edge, DA-51) says so on its own row, quoted from its record (7D).
    const otherMethod = places.some((place) => place.method !== null);
    return (
        <div className="flex flex-col gap-4">
            <aside
                aria-labelledby="places-heading"
                className="atlas-linen flex flex-col gap-2 rounded-(--border-radius-xl) border border-(--atlas-linen-edge) p-4 md:p-5"
            >
                <h2 id="places-heading" className="type-subsection">
                    Places near <span className="inline-block max-w-full">{postcode}</span>
                </h2>
                <p className="text-secondary m-0 text-sm">
                    {otherMethod
                        ? "Nearest first. Distances are straight-line from the postcode centre unless a place says otherwise; a walking time shows only where we hold one."
                        : "Nearest first. Distances are straight-line from the postcode centre; a walking time shows only where we hold one."}
                    {/* The bars are hidden from screen readers (the distance says it in words), so their caption is too. */}
                    {places.some((place) => place.bar !== null) ? (
                        <span aria-hidden="true"> The bar shows relative distance.</span>
                    ) : null}
                </p>
                <ul role="list" className="m-0 flex list-none flex-col p-0">
                    {places.map((place) => (
                        <li
                            key={place.recordId}
                            data-place={place.recordId}
                            className="flex flex-wrap items-start gap-3 border-t border-(--atlas-linen-edge) py-2.5"
                        >
                            <PinBadge icon={place.icon} />
                            <div className="flex min-w-0 flex-1 basis-32 flex-col">
                                <span className="text-sm font-medium">{place.name}</span>
                                <span className="text-secondary text-xs">
                                    {place.kind} — {place.walking}
                                </span>
                                {place.method === null ? null : (
                                    <span data-place-method="" className="text-secondary text-xs">
                                        Measured {place.method}
                                    </span>
                                )}
                                {place.bar === null ? null : (
                                    <DistanceBar
                                        percent={place.bar}
                                        trackClass="bg-(--atlas-linen-edge)"
                                        fillClass={FILLS[categoryOf(place.icon)]}
                                        pin={categoryOf(place.icon)}
                                        className="mt-1.5"
                                    />
                                )}
                                <SourceStampLink stamp={place.stamp} />
                            </div>
                            <span className="ml-auto pt-0.5 text-right text-sm font-semibold tabular-nums">
                                {place.display}
                            </span>
                        </li>
                    ))}
                </ul>
                {stale.map((line) => (
                    <p key={line} data-places-stale="" className="text-secondary m-0 text-xs">
                        {line}
                    </p>
                ))}
                {attribution.map((line) => (
                    <p key={line} data-places-attribution="" className="text-secondary m-0 text-xs">
                        {attributionParts(line).map((part, index) =>
                            part.url === null ? (
                                part.text
                            ) : (
                                // The credit's own link (the OpenStreetMap copyright page), in a new tab like every outbound link (AREA-18).
                                <OutboundLink
                                    key={`${index}-${part.url}`}
                                    href={part.url}
                                    className="text-link font-medium break-all"
                                >
                                    {part.text}
                                </OutboundLink>
                            ),
                        )}
                    </p>
                ))}
            </aside>
            {after}
        </div>
    );
}
