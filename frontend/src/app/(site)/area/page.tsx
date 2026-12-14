import type { Metadata } from "next";
import { AreaCheck } from "@/components/area/AreaCheck";
import pilotTopicsJson from "@/lib/generated/pilot-topics.json";
import { sampleSet } from "@/lib/area/samples";
import type { TopicRegistry } from "@/lib/area/types";
// The v3 atlas surfaces of the found result (#585): imported here only, so no other page carries them.
import "@/styles/atlas.css";

// The title never holds the postcode (AREA-03, SHARE-05): it is the same for every check.
export const metadata: Metadata = { title: "Check an area" };

// The topic registry and the sample postcodes are read here, on the server, and passed down as props, so the browser never imports the
// generated data as a value (client-bundle.test.ts). The postcode itself is read in the browser from the address fragment.
const registry = pilotTopicsJson as unknown as TopicRegistry;

// AreaCheck draws the page's frame itself: the form view on the 1200 px rail ("← Back to Vestagraph" and the "Check an area" title,
// FE-122) for the form and every state card, and the full-width Forest Atlas result with its own single heading and navigation row once a postcode is found (#585).
export default function Area() {
    return <AreaCheck registry={registry} samples={sampleSet()} />;
}
