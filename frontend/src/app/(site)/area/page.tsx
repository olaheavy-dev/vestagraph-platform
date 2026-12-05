import type { Metadata } from "next";
import { AreaFragment } from "@/components/AreaFragment";
import { Placeholder } from "@/components/Placeholder";
import { PLACEHOLDERS } from "@/lib/placeholders";
import { InnerPage } from "@/components/layout/InnerPage";

export const metadata: Metadata = { title: "Check an area" };

// A draft stub until the page is built (#86).
export default function Area() {
    return (
        <InnerPage title="Check an area">
            <AreaFragment />
            <Placeholder text={PLACEHOLDERS.pageNotBuilt} label="Placeholder · Page" />
        </InnerPage>
    );
}
