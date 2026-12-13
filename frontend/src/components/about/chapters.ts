import type { IconName } from "@/components/art/Icon";

// The chapters and icons of the About the data source register (approved Option 1 design, docs/reviews/2026-12-12-about-the-data-review.md,
// issue #590). This is a presentation grouping only: the topics' names, dates, sources and limits all come from `about-data.ts`. Counts
// shown on the tabs are the lengths of the filtered lists, never typed (rule 2). A topic with no entry here is shown under "Wider context".

export const CHAPTERS = ["Daily life", "Safety & flood", "Homes & costs", "Wider context"] as const;
export type Chapter = (typeof CHAPTERS)[number];

const CHAPTER_OF: Readonly<Record<string, Chapter>> = {
    "getting-around": "Daily life",
    "everyday-places": "Daily life",
    "places-of-worship": "Daily life",
    schools: "Daily life",
    "family-view": "Daily life",
    "transport-connectivity": "Daily life",
    "green-space": "Daily life",
    "planning-nearby": "Safety & flood",
    flood: "Safety & flood",
    crime: "Safety & flood",
    "air-quality": "Safety & flood",
    radon: "Safety & flood",
    "sold-nearby": "Homes & costs",
    broadband: "Homes & costs",
    "council-tax-by-band": "Homes & costs",
    "housing-affordability": "Homes & costs",
    deprivation: "Wider context",
};

const ICON_OF: Readonly<Record<string, IconName>> = {
    "getting-around": "bus",
    "everyday-places": "shop",
    "places-of-worship": "worship",
    schools: "school",
    "family-view": "park",
    "planning-nearby": "source-planning",
    flood: "source-flood",
    crime: "source-crime",
    "sold-nearby": "source-prices",
    broadband: "source-broadband",
    "air-quality": "info",
    radon: "info",
    "council-tax-by-band": "document",
    "housing-affordability": "source-affordability",
    deprivation: "source-deprivation",
    "transport-connectivity": "source-connectivity",
    "green-space": "source-green-space",
};

export const chapterOf = (key: string): Chapter => CHAPTER_OF[key] ?? "Wider context";
export const iconOf = (key: string): IconName => ICON_OF[key] ?? "document";
