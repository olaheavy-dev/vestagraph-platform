import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { SkipLink } from "./SkipLink";

// The shared shell: skip link, header (with the Display panel), one main landmark and footer.
// The (site) route group's layout and the 404 page both use it.
export function SiteShell({ children }: { children: React.ReactNode }) {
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
