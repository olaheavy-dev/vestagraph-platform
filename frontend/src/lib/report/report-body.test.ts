import pilotTopics from "@/lib/generated/pilot-topics.json";
import type { FactContext } from "@/lib/area/topic-detail";
import type { TopicRegistry } from "@/lib/area/types";

import { reportBody, reportable } from "./report-body";

const registry = pilotTopics as unknown as TopicRegistry;

const fact = (over: Partial<FactContext> = {}): FactContext => ({
    recordId: "NB1-4XY-AREA-STOP-1",
    topicKey: "getting-around",
    recordTopic: "transport-stop",
    status: "recorded",
    source: { name: "NaPTAN", icon: "source-stop" },
    council: { name: "Northbridge Council", code: "E06999001" },
    shown: ["Stop A"],
    ...over,
});

describe("reportBody", () => {
    it("holds exactly the six keys for a stop fact, with the source key and council code (REPORT-20)", () => {
        const body = reportBody(fact(), "out-of-date", "PROOF");
        expect(body).toEqual({
            source: "naptan",
            topic: "getting-around",
            recordId: null,
            council: "E06999001",
            reason: "out-of-date",
            altcha: "PROOF",
        });
        expect(Object.keys(body).sort()).toEqual(
            ["altcha", "council", "reason", "recordId", "source", "topic"].sort(),
        );
    });

    it("sends a null council where our data holds none (REPORT-11)", () => {
        const body = reportBody(
            fact({
                topicKey: "sold-nearby",
                recordTopic: "sold-price",
                status: "no-record-in-source",
                council: null,
            }),
            "missing-something",
            "PROOF",
        );
        expect(body.council).toBeNull();
        expect(body.source).toBe("hm-land-registry");
        expect(body.recordId).toBeNull();
    });

    it("never carries Vestagraph's own record id, which holds the postcode", () => {
        expect(JSON.stringify(reportBody(fact(), "wrong", "PROOF"))).not.toContain("NB1");
    });
});

describe("reportable", () => {
    it("is true for a counted topic with a known source", () => {
        expect(reportable(fact(), registry)).toBe(true);
    });

    it("is false for the Family view, which is never counted", () => {
        expect(reportable(fact({ topicKey: "family-view", recordTopic: "school" }), registry)).toBe(
            false,
        );
    });

    it("is false for a topic that is not in the registry", () => {
        expect(reportable(fact({ topicKey: "nope" }), registry)).toBe(false);
    });
});
