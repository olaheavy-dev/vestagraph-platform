import type { components } from "@/lib/api/schema";
import type { PilotTopics } from "@/lib/fixtures/types/pilot-topics";

// The three answers of POST /api/area-check, as the contract types them (frontend/src/lib/api/schema.d.ts).
export type Found = components["schemas"]["Found"];
export type NotFound = components["schemas"]["NotFound"];
export type NotCovered = components["schemas"]["NotCovered"];
export type AreaAnswer = Found | NotFound | NotCovered;
export type AreaRecord = Found["records"][number];
export type TopicRegistry = PilotTopics;

/** The postcodes that are answered from the bundled copies, never from the API (agent's call 2). */
export type SampleSet = { postcodes: readonly string[]; default: string };
