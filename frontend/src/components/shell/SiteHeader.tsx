import Link from "next/link";
import { BrandMarkSlot } from "./BrandMarkSlot";
import { DisplayChoicesProvider } from "./DisplayChoices";
import { DisplayPanel } from "./DisplayPanel";
import { HeaderVariant } from "./HeaderVariant";
import { MAIN_LINKS } from "./nav-links";
import { PhoneMenu } from "./PhoneMenu";

// The glass header (board H-1 to H-6). The brand link is named "Vestagraph home" (founder, 30 Nov 2026) and holds the mark
// and the wordmark. The landing adds a "Main" nav from `md` and a round Menu button below it (the Menu holds the same links
// and the Display choices); inner pages keep the Display button. Which part shows is decided in globals.css from
// `data-variant`, which HeaderVariant sets from the path.
export function SiteHeader() {
    return (
        <DisplayChoicesProvider>
            <HeaderVariant>
                <div className="shell-bar">
                    <Link
                        href="/"
                        aria-label="Vestagraph home"
                        className="brand-link inline-flex min-h-11 min-w-0 items-center gap-2"
                    >
                        <span aria-hidden="true" className="brand-mark flex-none">
                            {/* MERGE STEP (Task 2): replace the slot with BrandMark from components/art. */}
                            <BrandMarkSlot />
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
