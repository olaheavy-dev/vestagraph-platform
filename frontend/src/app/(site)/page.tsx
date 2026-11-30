import { SearchBox } from "@/components/landing/SearchBox";

// A stub until the rest of the landing page arrives (later tasks of #86): the search box is the first control.
export default function Home() {
    return (
        <div className="mx-auto flex max-w-(--max-width-wide) flex-col items-start gap-6 px-4 py-8 sm:px-8">
            <h1 className="font-display text-3xl font-semibold">Vestagraph</h1>
            <SearchBox />
        </div>
    );
}
