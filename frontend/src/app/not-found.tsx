import type { Metadata } from "next";
import Link from "next/link";
import { InnerPage } from "@/components/layout/InnerPage";
import { SiteShell } from "@/components/shell/SiteShell";

export const metadata: Metadata = { title: "Page not found" };

// The 404 page sits outside the (site) route group, so it uses the same shell itself.
export default function NotFound() {
    return (
        <SiteShell>
            <InnerPage
                title="Page not found"
                intro="There is nothing at this address. It may have moved, or the link may be wrong."
                back={false}
            >
                <Link href="/" className="arrow-link">
                    Go to the home page
                </Link>
            </InnerPage>
        </SiteShell>
    );
}
