import { SiteFooter } from "@/components/shell/SiteFooter";
import { SiteHeader } from "@/components/shell/SiteHeader";
import { SkipLink } from "@/components/shell/SkipLink";

// The shared shell: every page of the site sits inside this route group.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            <SkipLink />
            <div className="flex min-h-dvh flex-col">
                <SiteHeader />
                <main id="main" tabIndex={-1} className="flex-1 outline-none">
                    {children}
                </main>
                <SiteFooter />
            </div>
        </>
    );
}
