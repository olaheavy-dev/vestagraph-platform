import Link from "next/link";
import type { IconName } from "@/components/art/Icon";
import { Container } from "@/components/layout/Container";
import { IconTile } from "@/components/layout/IconTile";
import { SectionHeader } from "@/components/layout/SectionHeader";

// "Data from" (LAND-08; board L-7 to L-10, founder's answer W4-1, 30 Nov 2026): one card per source in the information
// architecture's landing section 3, with the source's name, what it covers and a line icon, no logo (a logo could read as
// endorsement) and no "can't tell you" line (FE-34). Words, not figures. The final list follows DA-05.
export const SOURCES: readonly { name: string; covers: string; icon: IconName }[] = [
    { name: "Environment Agency", covers: "Flood risk by postcode", icon: "source-flood" },
    { name: "police.uk", covers: "Recorded crime", icon: "source-crime" },
    { name: "HM Land Registry", covers: "Sold prices", icon: "source-prices" },
    { name: "Department for Education", covers: "Schools", icon: "source-education" },
    { name: "Ofsted", covers: "School inspections", icon: "document" },
    { name: "NaPTAN", covers: "Transport stops", icon: "source-stop" },
    {
        name: "OpenStreetMap",
        covers: "Shops, parks, health and places of worship",
        icon: "source-map",
    },
    { name: "Ofcom", covers: "Broadband", icon: "source-broadband" },
    { name: "Planning Data", covers: "Planning applications", icon: "source-planning" },
    {
        name: "MHCLG",
        covers: "Official deprivation measures (English Indices of Deprivation 2025)",
        icon: "source-deprivation",
    },
    {
        name: "Department for Transport",
        covers: "Transport connectivity",
        icon: "source-connectivity",
    },
    { name: "Natural England", covers: "Access to green space", icon: "source-green-space" },
    {
        name: "Office for National Statistics",
        covers: "Housing affordability by council",
        icon: "source-affordability",
    },
];

export function SourceWall() {
    return (
        <section aria-labelledby="data-from" className="pb-14">
            <Container width="landing" className="flex flex-col gap-4">
                <SectionHeader
                    id="data-from"
                    eyebrow="DATA FROM"
                    title="Official and open sources, named on every fact"
                    size="subsection"
                    link={{
                        href: "/about-the-data",
                        label: "About the data: dates, coverage and limits",
                    }}
                />
                <ul
                    role="list"
                    className="grid list-none grid-cols-1 gap-3 p-0 md:grid-cols-2 xl:grid-cols-3"
                >
                    {SOURCES.map(({ name, covers, icon }) => (
                        <li key={name} className="@container flex">
                            <Link
                                href="/about-the-data"
                                className="surface-card flex min-h-11 min-w-0 flex-1 items-center gap-3 px-4 py-3 @max-[14rem]:flex-col @max-[14rem]:items-start"
                            >
                                <IconTile icon={icon} iconSize={22} />
                                <span className="flex min-w-0 flex-col">
                                    {/* A card narrower than 14rem (320 px at Larger text) stacks its icon above its words, so a long name (OpenStreetMap) keeps its letters together. */}
                                    <span className="font-medium break-words">{name}</span>
                                    <span className="text-sm text-(--color-text-secondary)">
                                        {covers}
                                    </span>
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
                <p className="text-xs text-(--color-text-tertiary)">
                    Names only, with no logos, so nothing here suggests an endorsement. These are
                    the planned sources; each one’s licence is checked before use.
                </p>
            </Container>
        </section>
    );
}
