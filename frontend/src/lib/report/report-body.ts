import type { components } from "@/lib/api/schema";
import type { FactContext } from "@/lib/area/topic-detail";
import type { TopicRegistry } from "@/lib/area/types";
import recordSources from "@/lib/generated/record-sources.json";

export type Reason = "wrong" | "out-of-date" | "missing-something";
export type ReportRequest = components["schemas"]["ReportRequest"];

const sources: Readonly<Record<string, string>> = recordSources.sources;

/**
 * Whether a fact can be reported: its topic is counted (the Family view and route-only topics are not) and its record topic has a
 * source key. The API refuses anything else, so a link for one would always fail (Review Focus 3).
 */
export function reportable(fact: FactContext, registry: TopicRegistry): boolean {
    const topic = registry.topics.find((entry) => entry.key === fact.topicKey);
    return topic?.counted === true && fact.recordTopic in sources;
}

/**
 * The report body, exactly the API's six keys (REPORT-20). `recordId` is always null: Vestagraph's own record id holds the postcode,
 * and no record carries the source's own public identifier yet (#349). The topic, source and council are what the page showed.
 */
export function reportBody(fact: FactContext, reason: Reason, altcha: string): ReportRequest {
    return {
        source: sources[fact.recordTopic] as ReportRequest["source"],
        topic: fact.topicKey as ReportRequest["topic"],
        recordId: null,
        council: fact.council?.code ?? null,
        reason,
        altcha,
    };
}
