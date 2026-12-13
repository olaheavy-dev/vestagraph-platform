import type { IconName } from "@/components/art/Icon";
import { Container } from "@/components/layout/Container";
import { IconTile } from "@/components/layout/IconTile";
import { SectionHeader } from "@/components/layout/SectionHeader";

// The sources ledger (LAND-08; board L-7 to L-10, founder's answer W4-1, 30 Nov 2026; v2 design review, 12 Dec 2026): one row per source in the information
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
        <section aria-labelledby="data-from" className="py-6 md:py-12">
            <Container width="landing" className="flex flex-col gap-4 md:gap-6">
                <SectionHeader
                    id="data-from"
                    title="Official and open sources, named on every fact"
                    link={{
                        href: "/about-the-data",
                        label: "About the data: dates, coverage and limits",
                    }}
                />
                {/* A compact editorial ledger, not 13 cards: the rows are plain text with an icon, divided by hairlines, and the one
                    link above says where the dates, coverage and limits are (v2 design review: "Show all source names, coverage lines
                    and the caveat in a compact list with one clearly labelled link"). 3 columns on desktop, 2 on a tablet, 1 on a phone. */}
                <ul
                    role="list"
                    className="land-ledger m-0 grid list-none grid-cols-1 gap-x-10 border-t border-(--color-hairline) p-0 md:grid-cols-2 xl:grid-cols-3"
                >
                    {SOURCES.map(({ name, covers, icon }) => (
                        <li key={name} className="flex items-start gap-3 py-3">
                            <IconTile icon={icon} iconSize={18} />
                            <span className="flex min-w-0 flex-col">
                                <span className="font-medium break-words">{name}</span>
                                <span className="text-sm text-(--color-text-secondary)">
                                    {covers}
                                </span>
                            </span>
                        </li>
                    ))}
                </ul>
                <p className="m-0 max-w-[44rem] text-xs text-(--color-text-secondary)">
                    Names only, with no logos, so nothing here suggests an endorsement. These are
                    the planned sources; each one’s licence is checked before use.
                </p>
            </Container>
        </section>
    );
}
