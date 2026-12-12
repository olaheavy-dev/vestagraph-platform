import { everySourceFailed } from "./support/every-source-failed";
import { sampleAnswer } from "../src/lib/area/sample-answers";
import type { Found, TopicRegistry } from "../src/lib/area/types";
import { resultView } from "../src/lib/area/view";
import pilotTopicsJson from "../src/lib/generated/pilot-topics.json";

const base = (): Found => {
    const answer = sampleAnswer("NB7 1RR");
    if (answer?.state !== "found") throw new Error("NB7 1RR is not found");
    return answer;
};

describe("everySourceFailed", () => {
    it("makes every record source-failed with no value", () => {
        const made = everySourceFailed(base(), "NB2 2AA");
        expect(made.records.length).toBe(base().records.length);
        for (const record of made.records) {
            expect(record.status).toBe("source-failed");
            expect("value" in record).toBe(false);
            expect(record.postcode).toBe("NB2 2AA");
        }
    });

    it("makes every counted topic not-known and the counts match", () => {
        const made = everySourceFailed(base(), "NB2 2AA");
        expect(made.result.topics.length).toBeGreaterThan(0);
        expect(made.result.topics.every((topic) => topic.outcome === "not-known")).toBe(true);
        expect(made.result.glance.found).toBe(0);
        expect(made.result.glance.coverageFound).toBe(0);
        expect(made.result.glance.notKnown).toBe(made.result.topics.length);
        expect(made.postcode).toBe("NB2 2AA");
    });

    it("does not change the answer it is given", () => {
        const before = JSON.stringify(base());
        const given = base();
        everySourceFailed(given, "NB2 2AA");
        expect(JSON.stringify(given)).toBe(before);
    });

    it("reads as every source unavailable, with every counted row Not known right now (AREA-31)", () => {
        const registry = pilotTopicsJson as unknown as TopicRegistry;
        const view = resultView(everySourceFailed(base(), "NB2 2AA"), registry, {
            sample: false,
            placeName: null,
        });
        expect(view.everySourceUnavailable).toBe(true);
        for (const row of view.topics.filter((topic) => topic.outcome !== "uncounted")) {
            expect(row.lines.join(" "), row.key).toContain("Not known right now");
        }
    });
});
