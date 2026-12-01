import type { Metadata } from "next";
import Link from "next/link";
import { SiteShell } from "@/components/shell/SiteShell";

export const metadata: Metadata = { title: "Page not found" };

// The 404 page sits outside the (site) route group, so it uses the same shell itself.
export default function NotFound() {
    return (
        <SiteShell>
            <div className="mx-auto flex max-w-(--max-width-page) flex-col items-start gap-4 px-4 py-8 md:px-8 [&>*]:max-w-(--max-width-wide)">
                <h1 className="font-display text-3xl font-semibold tracking-tight">
                    Page not found
                </h1>
                <p className="text-ink-muted">
                    There is nothing at this address. It may have moved, or the link may be wrong.
                </p>
                <Link
                    href="/"
                    className="text-link inline-flex min-h-11 items-center underline underline-offset-4"
                >
                    Go to the home page
                </Link>
            </div>
        </SiteShell>
    );
}
