import Link from "next/link";
import { BrandMark } from "@/components/art/BrandMark";
import { sampleSchool } from "@/lib/sample-school";
import { DisplayChoicesProvider } from "./DisplayChoices";
import { DisplayPanel } from "./DisplayPanel";
import { MainNavLinks } from "./MainNav";
import { PhoneMenu } from "./PhoneMenu";

// The glass header (board H-1 to H-6). The brand link is named "Vestagraph home" (founder, 30 Nov 2026) and holds the mark
// and the wordmark. Every page has the "Main" nav from `md` (14 Dec 2026, #609: the landing v2 renders' header is the shared
// one): Check an area, How it works and About the data, the current page's link bold with `aria-current="page"` (FE-123).
// Below `md` every page shows the Display button (FE-104) and, beside it, the round Menu button, whose sheet holds the same
// links (FE-123, founder, 14 Dec 2026: "Yes, on every page"). globals.css decides which part shows at each width. The
// `<header>` element no longer depends on the path (the landing/inner `data-variant` was removed); only the nav links read it,
// to mark the current page.
export function SiteHeader() {
    return (
        <DisplayChoicesProvider preview={sampleSchool().distance}>
            <header className="glass-header site-header">
                <div className="shell-bar">
                    <Link
                        href="/"
                        aria-label="Vestagraph home"
                        className="brand-link inline-flex min-h-11 items-center gap-2"
                    >
                        <span aria-hidden="true" className="brand-mark flex-none">
                            <BrandMark />
                        </span>
                        <span className="wordmark">vestagraph</span>
                    </Link>
                    <div className="header-actions">
                        <nav aria-label="Main" className="landing-nav">
                            <MainNavLinks className="text-secondary inline-flex min-h-11 items-center text-base" />
                        </nav>
                        <div className="display-slot">
                            <DisplayPanel />
                        </div>
                        <div className="menu-slot">
                            <PhoneMenu />
                        </div>
                    </div>
                </div>
            </header>
        </DisplayChoicesProvider>
    );
}
