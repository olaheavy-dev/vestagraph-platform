import type { IconName } from "@/components/art/Icon";
import type { AreaRecord } from "./types";

// The source stamp (FE-33, AREA-26): the source's icon and its name. Founder, 6 Dec 2026 (FE-107, "Sample label, no link"): until the
// licence register (DA-05, group B) records each real source, a stamp shows the record's own source label verbatim ("Synthetic sample,
// shaped like the NaPTAN stop data") and no official link, so made-up figures are never presented as coming from a real dataset (rule 1).
// The icon is decoration chosen by the record's topic; it makes no claim.

export type SourceIcon = Extract<IconName, `source-${string}` | "document">;
export type SourceStamp = { name: string; icon: SourceIcon };

const ICONS: { [topic: string]: SourceIcon } = {
    "transport-stop": "source-stop",
    "bus-departures": "source-stop",
    amenity: "source-map",
    school: "source-education",
    "school-demand": "source-education",
    "school-inspection": "document",
    planning: "source-planning",
    "flood-risk-postcode": "source-flood",
    crime: "source-crime",
    "sold-price": "source-prices",
    "broadband-coverage": "source-broadband",
    "air-quality": "source-green-space",
    radon: "source-map",
    "council-tax": "source-affordability",
    affordability: "source-affordability",
    "council-rent": "source-affordability",
    "deprivation-rank": "source-deprivation",
    "transport-connectivity": "source-connectivity",
    "green-space": "source-green-space",
};

/** The stamp for a record's source: its own label, and an icon for its topic. */
export function sourceStamp(record: Pick<AreaRecord, "source" | "topic">): SourceStamp {
    return { name: record.source.label, icon: ICONS[record.topic] ?? "document" };
}
