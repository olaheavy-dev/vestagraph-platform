import { Placeholder } from "@/components/Placeholder";
import { PLACEHOLDERS } from "@/lib/placeholders";
import { InnerPage } from "@/components/layout/InnerPage";

// A draft stub until the page is built (#86).
export default function AboutTheData() {
    return (
        <InnerPage title="About the data">
            <Placeholder text={PLACEHOLDERS.pageNotBuilt} label="Placeholder · Page" />
        </InnerPage>
    );
}
