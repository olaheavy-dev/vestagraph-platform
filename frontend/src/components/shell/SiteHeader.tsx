import Link from "next/link";
import { TextSizeControl } from "./TextSizeControl";
import { ThemeControl } from "./ThemeControl";

export function SiteHeader() {
    return (
        <header className="bg-page border-b border-(--color-border-primary)">
            <div className="mx-auto flex max-w-(--max-width-page) flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2 sm:px-8">
                <Link
                    href="/"
                    className="font-display text-ink inline-flex min-h-11 items-center text-xl font-bold tracking-tight"
                >
                    vestagraph
                </Link>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <TextSizeControl />
                    <ThemeControl />
                </div>
            </div>
        </header>
    );
}
