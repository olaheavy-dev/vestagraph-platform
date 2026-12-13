import type { TopicRowView } from "./view";

// The four chapters of the found result (the approved v3 review, docs/reviews/2026-12-12-area-page-review.md, "4 Atlas Chapters"). They
// only group and order the rows the view already holds: no row is made, dropped or changed here. A topic the list below does not name yet
// (a later registry topic) goes to the last chapter, so it is never lost.

export type ChapterKey = "daily-life" | "safety" | "homes" | "wider";
export type Chapter = {
    key: ChapterKey;
    /** The chapter's heading. */
    title: string;
    /** Its label in the Chapters bar (the review's board shortens only the last one). */
    short: string;
    rows: TopicRowView[];
};

const CHAPTERS: { key: ChapterKey; title: string; short: string; topics: readonly string[] }[] = [
    {
        key: "daily-life",
        title: "Daily life & getting around",
        short: "Daily life & getting around",
        topics: [
            "getting-around",
            "everyday-places",
            "schools",
            "family-view",
            "places-of-worship",
            "green-space",
            "transport-connectivity",
        ],
    },
    {
        key: "safety",
        title: "Safety, flood & environment",
        short: "Safety, flood & environment",
        topics: ["flood", "crime", "planning-nearby", "air-quality", "radon"],
    },
    {
        key: "homes",
        title: "Homes, costs & broadband",
        short: "Homes, costs & broadband",
        topics: ["sold-nearby", "council-tax-by-band", "housing-affordability", "broadband"],
    },
    {
        key: "wider",
        title: "Wider neighbourhood context",
        short: "Wider context",
        topics: ["deprivation"],
    },
];

/** The rows grouped into the chapters, in chapter order; an empty chapter is left out. */
export function chaptersOf(rows: TopicRowView[]): Chapter[] {
    const named = new Set(CHAPTERS.flatMap((chapter) => chapter.topics));
    return CHAPTERS.map((chapter, index) => {
        const own = chapter.topics.flatMap((key) => rows.filter((row) => row.key === key));
        const extra =
            index === CHAPTERS.length - 1 ? rows.filter((row) => !named.has(row.key)) : [];
        return {
            key: chapter.key,
            title: chapter.title,
            short: chapter.short,
            rows: [...own, ...extra],
        };
    }).filter((chapter) => chapter.rows.length > 0);
}
