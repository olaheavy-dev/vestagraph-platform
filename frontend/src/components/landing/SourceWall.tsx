import Link from "next/link";
import { Container } from "@/components/layout/Container";

// "Data from" (LAND-08): one card per source in the information architecture's landing section 3, name and what it covers, no logo
// (a logo could read as endorsement) and no "can't tell you" line (FE-34). Words, not figures. A source with no "covering" words
// in the information architecture shows its name only, so nothing is invented; the final list follows DA-05.
export const SOURCES: readonly { name: string; covers?: string }[] = [
    { name: "Environment Agency", covers: "Flood risk by postcode" },
    { name: "police.uk" },
    { name: "HM Land Registry" },
    { name: "Department for Education" },
    { name: "Ofsted" },
    { name: "NaPTAN" },
    { name: "OpenStreetMap" },
    { name: "Ofcom" },
    { name: "Planning Data" },
    {
        name: "MHCLG",
        covers: "Neighbourhood deprivation rank, English Indices of Deprivation 2025",
    },
    { name: "Department for Transport", covers: "Transport connectivity" },
    { name: "Natural England", covers: "Access to green space" },
    { name: "Office for National Statistics", covers: "Housing affordability by council" },
];

export function SourceWall() {
    return (
        <section aria-labelledby="data-from" className="px-4 py-12 md:px-8">
            <Container width="landing" className="flex flex-col gap-6">
                <h2 id="data-from" className="type-section">
                    Data from
                </h2>
                <ul className="grid list-none gap-3 p-0 md:grid-cols-2 lg:grid-cols-4">
                    {SOURCES.map(({ name, covers }) => (
                        <li
                            key={name}
                            className="rounded-lg border border-(--color-border-primary) bg-(--color-bg-secondary)"
                        >
                            <Link
                                href="/about-the-data"
                                className="flex min-h-11 flex-col gap-1 p-4 [overflow-wrap:anywhere]"
                            >
                                <span className="text-link font-medium underline underline-offset-4">
                                    {name}
                                </span>
                                {covers && (
                                    <span className="text-(--color-text-secondary)">{covers}</span>
                                )}
                            </Link>
                        </li>
                    ))}
                </ul>
            </Container>
        </section>
    );
}
