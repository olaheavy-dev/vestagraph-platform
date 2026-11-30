import { AreaFragment } from "@/components/AreaFragment";
import { Placeholder } from "@/components/Placeholder";
import { PLACEHOLDERS } from "@/lib/placeholders";

// A draft stub until the page is built (#86).
export default function Area() {
    return (
        <div className="mx-auto flex max-w-(--max-width-page) flex-col items-start gap-4 px-4 py-8 md:px-8 [&>*]:max-w-(--max-width-wide)">
            <h1 className="font-display text-3xl font-semibold">Check an area</h1>
            <AreaFragment />
            <Placeholder text={PLACEHOLDERS.pageNotBuilt} />
        </div>
    );
}
