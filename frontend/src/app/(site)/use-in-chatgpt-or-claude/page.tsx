import type { Metadata } from "next";
import { Placeholder } from "@/components/Placeholder";
import { PLACEHOLDERS } from "@/lib/placeholders";
import { InnerPage } from "@/components/layout/InnerPage";

export const metadata: Metadata = { title: "Use in ChatGPT or Claude" };

// A draft stub until the page is built (#86).
export default function UseInChatgptOrClaude() {
    return (
        <InnerPage title="Use in ChatGPT or Claude">
            <Placeholder text={PLACEHOLDERS.pageNotBuilt} label="Placeholder · Page" />
        </InnerPage>
    );
}
