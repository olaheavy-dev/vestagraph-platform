import Link from "next/link";
import { HeroPinGlyph, Icon, type PinCategory } from "@/components/art/Icon";
import { HERO_PIN_SLOTS } from "@/components/art/HeroMapArt";
import { heroSources, splitDistance, type HeroPlaces } from "@/lib/hero-places";

// The hero's summary card (board LAND-06, W3-3, W3-4): the nearest place of each kind, read from the generated area result through
// heroPlaces (AGENTS.md rule 2). With no places it says "Not known"; a count of zero is never drawn, and a Nearby topic that is not
// "found" is said out loud so the card never reads as complete (rule 7). The card is glass over the map (--glass-bg).

const CATEGORY_OF = new Map(HERO_PIN_SLOTS.desktop.map((slot) => [slot.recordId, slot.category]));

export function HeroCard({ places, postcode }: { places: HeroPlaces; postcode: string }) {
    const sources = heroSources(places.rows.map((row) => row.recordId));
    return (
        <div className="hero-card flex flex-col gap-2 rounded-(--border-radius-lg) border border-(--color-hairline) bg-(--glass-bg) px-4 py-3 shadow-(--shadow-lg) backdrop-blur-[14px] backdrop-saturate-150">
            <p className="m-0 text-xs font-medium tracking-[0.06em] text-(--color-text-tertiary)">
                AROUND {postcode} · SAMPLE
            </p>
            {places.rows.length === 0 ? (
                <p className="m-0 text-sm text-(--color-text-secondary)">Not known</p>
            ) : (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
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
            {places.moreNearby !== undefined && (
                <Link
                    href="/area#sample"
                    className="text-link inline-flex min-h-6 items-center text-sm font-medium underline underline-offset-3"
                >
                    +{places.moreNearby} more nearby <span aria-hidden="true">→</span>
                </Link>
            )}
            {places.incomplete && places.rows.length > 0 && (
                <p className="m-0 text-xs text-(--color-text-secondary)">
                    Some places are not known for this area.
                </p>
            )}
            {sources.length > 0 && (
                <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0">
                    {sources.map((source) => (
                        <li key={source.name}>
                            <Link
                                href="/about-the-data"
                                className="inline-flex min-h-6 items-center gap-1 text-xs font-medium text-(--color-text-tertiary) no-underline"
                            >
                                <Icon name={source.icon} size={14} />
                                <span>{source.name}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
