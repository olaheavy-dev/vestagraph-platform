import pilotTopicsJson from "@/lib/generated/pilot-topics.json";
import { chaptersOf } from "./chapters";
import { sampleAnswer } from "./sample-answers";
import type { Found, TopicRegistry } from "./types";
import { resultView, type TopicRowView } from "./view";

const registry = pilotTopicsJson as unknown as TopicRegistry;
const nb1 = () => {
    const answer = sampleAnswer("NB1 4XY") as Found;
    return resultView(answer, registry, { sample: true, placeName: null });
};

// The expected grouping is the review's own (docs/reviews/2026-12-12-area-page-review.md and its after-desktop render), not the code's.
describe("chaptersOf", () => {
    it("groups the 17 shown topics into the review's four chapters, in its order", () => {
        const chapters = chaptersOf(nb1().topics);
        expect(
            chapters.map((chapter) => [chapter.title, chapter.rows.map((row) => row.key)]),
        ).toEqual([
            [
                "Daily life & getting around",
                [
                    "getting-around",
                    "everyday-places",
                    "schools",
                    "family-view",
                    "places-of-worship",
                    "green-space",
                    "transport-connectivity",
                ],
            ],
            [
                "Safety, flood & environment",
                ["flood", "crime", "planning-nearby", "air-quality", "radon"],
            ],
            [
                "Homes, costs & broadband",
                ["sold-nearby", "council-tax-by-band", "housing-affordability", "broadband"],
            ],
            ["Wider neighbourhood context", ["deprivation"]],
        ]);
    });

    it("keeps every row once: none is dropped or repeated", () => {
        const rows = nb1().topics;
        const grouped = chaptersOf(rows).flatMap((chapter) => chapter.rows);
        expect(grouped).toHaveLength(rows.length);
        expect(new Set(grouped.map((row) => row.key))).toEqual(new Set(rows.map((row) => row.key)));
    });

    it("puts a topic no chapter names in the last chapter, and leaves out an empty chapter", () => {
        const rows = nb1().topics;
        const later = { ...rows[0]!, key: "a-later-topic", name: "A later topic" } as TopicRowView;
        const chapters = chaptersOf([...rows.filter((row) => row.key !== "deprivation"), later]);
        expect(chapters.at(-1)?.rows.map((row) => row.key)).toEqual(["a-later-topic"]);
        expect(chaptersOf([later]).map((chapter) => chapter.key)).toEqual(["wider"]);
    });
});
