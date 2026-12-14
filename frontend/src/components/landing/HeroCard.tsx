import Link from "next/link";
import { HeroPinGlyph, type PinCategory } from "@/components/art/Icon";
import { HERO_PIN_SLOTS } from "@/components/art/hero-map-slots";
import type { HeroPlaces } from "@/lib/hero-places";
import { splitDistance } from "@/lib/split-distance";

// The sample sheet's distance list (board LAND-06, W3-3, W3-4; v2 design review, 12 Dec 2026): the nearest place of each kind, read from
// the generated area result through heroPlaces (AGENTS.md rule 2). It sits outside the map (below it on a phone and on desktop, beside
// it on a tablet), so every row can be read without hovering or using the map. With no places it says "Not known"; a count of zero is
// never drawn, and when a Nearby topic is not "found" the list says "Not known right now" where the "+N more nearby" line would be,
// with no count (rule 7; founder, 1 Dec 2026, FE-100). The list names no sources: the sources ledger names every one.

const CATEGORY_OF = new Map(HERO_PIN_SLOTS.desktop.map((slot) => [slot.recordId, slot.category]));

export function HeroCard({ places }: { places: HeroPlaces }) {
    return (
        <div className="hero-list flex h-full flex-col gap-2 px-5 py-4 md:justify-between xl:justify-start">
            {places.rows.length === 0 ? (
                <p className="m-0 text-sm text-(--color-text-secondary)">Not known</p>
            ) : (
                <ul
                    role="list"
                    className="m-0 grid list-none grid-cols-1 gap-x-8 p-0 xl:grid-cols-2"
                >
                    {places.rows.map((row) => {
                        const category: PinCategory | undefined = CATEGORY_OF.get(row.recordId);
                        const distance = splitDistance(row.display);
                        return (
                            // flex-wrap: at 320 px and the Larger text size the distance drops under its name rather than
                            // spill past the row (the 1200 px rail's 20 px sides, FE-120, left 8 px less room); gap-y-1 and
                            // py-1 keep the two lines apart, and ml-auto keeps the distance on the right.
                            <li
                                key={row.recordId}
                                className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-(--color-divider) py-1 text-sm"
                            >
                                <span className="inline-flex items-center gap-2 text-(--color-text-primary)">
                                    {category && <HeroPinGlyph category={category} />}
                                    {row.category}
                                </span>
                                <span className="ml-auto font-semibold">
                                    {distance ? (
                                        <>
                                            {distance.value}
                                            <span className="ml-[3px] text-xs font-medium text-(--color-text-secondary)">
                                                {distance.unit}
                                            </span>
                                        </>
                                    ) : (
                                        row.display
                                    )}
                                </span>
                            </li>
                        );
                    })}
                </ul>
            )}
            {places.incomplete && places.rows.length > 0 ? (
                <p className="m-0 text-sm text-(--color-text-secondary)">Not known right now</p>
            ) : (
                places.moreNearby !== undefined && (
                    <Link
                        href="/area#sample"
                        className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-medium underline underline-offset-3"
                    >
                        +{places.moreNearby} more nearby <span aria-hidden="true">→</span>
                    </Link>
                )
            )}
        </div>
    );
}
