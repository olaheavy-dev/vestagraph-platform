import Link from "next/link";
import { BrandMark } from "@/components/art/BrandMark";
import { sampleSchool } from "@/lib/sample-school";
import { DisplayChoicesProvider } from "./DisplayChoices";
import { DisplayPanel } from "./DisplayPanel";
import { HeaderVariant } from "./HeaderVariant";
import { MAIN_LINKS } from "./nav-links";
import { PhoneMenu } from "./PhoneMenu";

// The glass header (board H-1 to H-6). The brand link is named "Vestagraph home" (founder, 30 Nov 2026) and holds the mark
// and the wordmark. Every page has the "Main" nav from `md` (14 Dec 2026, #609: the landing v2 renders' header is the shared
// one). Below `md` the landing shows a round Menu button (it holds the same links and the Display choices) and inner pages
// keep the Display button (FE-104). Which part shows is decided in globals.css from `data-variant`, which HeaderVariant sets
// from the path.
export function SiteHeader() {
    return (
        <DisplayChoicesProvider preview={sampleSchool().distance}>
            <HeaderVariant>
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
                            {MAIN_LINKS.map(({ href, label }) => (
                                <Link
                                    key={href}
                                    href={href}
                                    className="text-secondary inline-flex min-h-11 items-center text-base"
                                >
                                    {label}
                                </Link>
                            ))}
                        </nav>
                        <div className="display-slot">
                            <DisplayPanel />
                        </div>
                        <div className="menu-slot">
                            <PhoneMenu />
                        </div>
                    </div>
                </div>
            </HeaderVariant>
        </DisplayChoicesProvider>
    );
}
