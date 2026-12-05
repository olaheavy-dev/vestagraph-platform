import type { Metadata } from "next";
import { AreaCheck } from "@/components/area/AreaCheck";
import { InnerPage } from "@/components/layout/InnerPage";
import pilotTopicsJson from "@/lib/generated/pilot-topics.json";
import { sampleSet } from "@/lib/area/samples";
import type { TopicRegistry } from "@/lib/area/types";

// The title never holds the postcode (AREA-03, SHARE-05): it is the same for every check.
export const metadata: Metadata = { title: "Check an area" };

// The topic registry and the sample postcodes are read here, on the server, and passed down as props, so the browser never imports the
// generated data as a value (client-bundle.test.ts). The postcode itself is read in the browser from the address fragment.
const registry = pilotTopicsJson as unknown as TopicRegistry;

export default function Area() {
    return (
        <InnerPage title="Check an area">
            <AreaCheck registry={registry} samples={sampleSet()} />
        </InnerPage>
    );
}
