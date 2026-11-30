import { Placeholder } from "@/components/Placeholder";
import { PLACEHOLDERS } from "@/lib/placeholders";

// A draft stub until the page is built (#86).
export default function UseInChatgptOrClaude() {
    return (
        <div className="mx-auto flex max-w-(--max-width-page) flex-col items-start gap-4 px-4 py-8 sm:px-8 [&>*]:max-w-(--max-width-wide)">
            <h1 className="font-display text-3xl font-semibold">Use in ChatGPT or Claude</h1>
            <Placeholder text={PLACEHOLDERS.pageNotBuilt} />
        </div>
    );
}
