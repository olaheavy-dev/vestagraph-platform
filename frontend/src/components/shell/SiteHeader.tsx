import Link from "next/link";
import { DisplayPanel } from "./DisplayPanel";

export function SiteHeader() {
    return (
        <header className="bg-page border-b border-(--color-border-primary)">
            <div className="mx-auto flex max-w-(--max-width-page) flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2 sm:px-8">
                <Link
                    href="/"
                    className="font-display text-ink inline-flex min-h-11 min-w-0 items-center text-xl font-bold tracking-tight [overflow-wrap:anywhere]"
                >
                    vestagraph
                </Link>
                <DisplayPanel />
            </div>
        </header>
    );
}
