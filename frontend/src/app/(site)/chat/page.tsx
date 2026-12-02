import { InnerPage } from "@/components/layout/InnerPage";
import { Placeholder } from "@/components/Placeholder";
import { PLACEHOLDERS } from "@/lib/placeholders";

// A draft stub until the page is built (#86; founder, 30 Nov 2026: "Show, link to draft stubs"). The landing links here.
export default function Page() {
    return (
        <InnerPage title="Ask about an area in the chat">
            <Placeholder text={PLACEHOLDERS.pageNotBuilt} label="Placeholder · Page" />
        </InnerPage>
    );
}
