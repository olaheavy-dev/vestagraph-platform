import Link from "next/link";
import { HeroPinGlyph, type PinCategory } from "@/components/art/Icon";
import { HERO_PIN_SLOTS } from "@/components/art/hero-map-slots";
import type { HeroPlaces } from "@/lib/hero-places";
import { splitDistance } from "@/lib/split-distance";

// The hero's summary card (board LAND-06, W3-3, W3-4): the nearest place of each kind, read from the generated area result through
// heroPlaces (AGENTS.md rule 2). With no places it says "Not known"; a count of zero is never drawn, and when a Nearby topic is not
// "found" the card says "Not known right now" where the "+N more nearby" line would be, with no count (rule 7; founder, 1 Dec 2026, FE-100).
// The card names no sources: the "Data from" section names every one. The card is glass over the map (--glass-bg).

const CATEGORY_OF = new Map(HERO_PIN_SLOTS.desktop.map((slot) => [slot.recordId, slot.category]));

export function HeroCard({ places, postcode }: { places: HeroPlaces; postcode: string }) {
    return (
        <div className="hero-card flex flex-col gap-2 rounded-(--border-radius-lg) border border-(--color-hairline) bg-(--glass-bg) px-4 py-3 shadow-(--shadow-lg) backdrop-blur-[14px] backdrop-saturate-150">
            <p className="m-0 text-xs font-medium tracking-[0.06em] text-(--color-text-tertiary)">
                AROUND {postcode} · SAMPLE
            </p>
            {places.rows.length === 0 ? (
                <p className="m-0 text-sm text-(--color-text-secondary)">Not known</p>
            ) : (
                <ul role="list" className="m-0 flex list-none flex-col gap-2 p-0">
                    {places.rows.map((row) => {
                        const category: PinCategory | undefined = CATEGORY_OF.get(row.recordId);
                        const distance = splitDistance(row.display);
                        return (
                            <li
                                key={row.recordId}
                                className="flex items-center justify-between gap-2 text-sm"
                            >
                                <span className="inline-flex items-center text-(--color-text-secondary)">
                                    {category && <HeroPinGlyph category={category} />}
                                    {row.category}
                                </span>
                                <span className="font-semibold">
                                    {distance ? (
                                        <>
                                            {distance.value}
                                            <span className="ml-[3px] text-xs font-medium text-(--color-text-tertiary)">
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
                        className="text-link inline-flex min-h-11 items-center gap-1 text-sm font-medium underline underline-offset-3"
                    >
                        +{places.moreNearby} more nearby <span aria-hidden="true">→</span>
                    </Link>
                )
            )}
        </div>
    );
}
