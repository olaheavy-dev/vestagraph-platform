import type { IconName } from "@/components/art/Icon";
import type { AreaRecord } from "./types";

// The source stamp (FE-33, AREA-26): the source's icon, its name and a "↗" mark linking to the official page, with no status word and no
// date. No data file holds a source's short name, icon or link (the source register DA-05 is group B), so one table maps each record's
// source label to them. A source this table does not know shows its own label, with no link and no icon of its own (rule 1).

export type SourceIcon = Extract<IconName, `source-${string}` | "document">;
export type SourceStamp = { name: string; icon: SourceIcon; url: string | null };

// The prefix the sample data puts in front of what a label is shaped like.
const SAMPLE_PREFIX = "Synthetic sample, shaped like ";

// Keys are the label with that prefix, a leading "the" or "a/an" removed. Each url is the official page named in
// docs/references/data-sources.md (read 5 Dec 2026); null where that file records none.
const SOURCES: { [key: string]: SourceStamp } = {
    "NaPTAN stop data": {
        name: "NaPTAN",
        icon: "source-stop",
        url: "https://beta-naptan.dft.gov.uk/download",
    },
    "Bus Open Data Service timetable data": {
        name: "Bus Open Data Service",
        icon: "source-stop",
        url: "https://www.gov.uk/guidance/find-and-use-bus-open-data",
    },
    "OpenStreetMap extract": {
        name: "OpenStreetMap",
        icon: "source-map",
        url: "https://www.openstreetmap.org/copyright",
    },
    "Get Information about Schools register": {
        name: "Department for Education",
        icon: "source-education",
        url: "https://get-information-schools.service.gov.uk/",
    },
    // Not drawn on a board (copy-review item 10): named for the department that publishes the figures, like the register above.
    "council school admissions statistics": {
        name: "Department for Education",
        icon: "source-education",
        url: null,
    },
    "Ofsted inspection outcomes data": {
        name: "Ofsted",
        icon: "document",
        url: "https://www.gov.uk/government/statistical-data-sets/monthly-management-information-ofsteds-school-inspections-outcomes",
    },
    "Planning Data Platform": {
        name: "Planning Data",
        icon: "source-planning",
        url: "https://www.planning.data.gov.uk/about/",
    },
    "Environment Agency postcodes-in-areas-at-risk download": {
        name: "Environment Agency",
        icon: "source-flood",
        url: "https://www.data.gov.uk/dataset/risk-of-flooding-from-rivers-and-sea-postcodes-in-areas-at-risk2",
    },
    "police.uk crime data": {
        name: "police.uk",
        icon: "source-crime",
        url: "https://data.police.uk/about/",
    },
    "HM Land Registry Price Paid Data": {
        name: "HM Land Registry",
        icon: "source-prices",
        url: "https://www.gov.uk/guidance/about-the-price-paid-data",
    },
    "Ofcom Connected Nations postcode data": {
        name: "Ofcom",
        icon: "source-broadband",
        url: null,
    },
    "Defra modelled background air pollution maps": {
        name: "Defra",
        icon: "source-green-space",
        url: "https://uk-air.defra.gov.uk/about-these-pages",
    },
    "BGS and UKHSA Indicative Atlas of Radon": {
        name: "BGS and UKHSA",
        icon: "source-map",
        url: "https://www.ukradon.org/",
    },
    "council tax levels set by local authorities": {
        name: "MHCLG",
        icon: "source-affordability",
        url: "https://www.gov.uk/government/statistics/council-tax-levels-set-by-local-authorities-in-england-2026-to-2027",
    },
    "English Indices of Deprivation 2025": {
        name: "MHCLG",
        icon: "source-deprivation",
        url: "https://www.gov.uk/government/statistics/english-indices-of-deprivation-2025/english-indices-of-deprivation-2025-statistical-release",
    },
    "ONS house price to workplace-based earnings ratio": {
        name: "Office for National Statistics",
        icon: "source-affordability",
        url: "https://www.ons.gov.uk/peoplepopulationandcommunity/housing/bulletins/housingaffordabilityinenglandandwales/2025",
    },
    "ONS Price Index of Private Rents": {
        name: "Office for National Statistics",
        icon: "source-affordability",
        url: null,
    },
    "published transport connectivity measure": {
        name: "Department for Transport",
        icon: "source-connectivity",
        url: "https://www.gov.uk/government/publications/transport-connectivity-metric",
    },
    "Natural England Accessible Greenspace Standard data": {
        name: "Natural England",
        icon: "source-green-space",
        url: "https://designatedsites.naturalengland.org.uk/GreenInfrastructure/UserGuide/KeyInformationAndCopyright.aspx",
    },
};

function keyOf(label: string): string {
    const rest = label.startsWith(SAMPLE_PREFIX) ? label.slice(SAMPLE_PREFIX.length) : label;
    return rest.replace(/^(the|an?) /, "");
}

/** The stamp for a record's source. */
export function sourceStamp(record: Pick<AreaRecord, "source">): SourceStamp {
    const label = record.source.label;
    return SOURCES[keyOf(label)] ?? { name: label, icon: "document", url: null };
}
