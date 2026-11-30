import Link from "next/link";
import { FOOTER_LINKS } from "./footer-links";

export function SiteFooter() {
    return (
        <footer className="bg-band border-t border-(--color-border-primary)">
            <nav
                aria-label="Footer"
                className="mx-auto flex max-w-(--max-width-page) flex-wrap gap-x-6 gap-y-1 px-4 py-6 sm:px-8"
            >
                {FOOTER_LINKS.map(({ href, label }) => (
                    <Link
                        key={href}
                        href={href}
                        className="text-link inline-flex min-h-11 items-center underline underline-offset-4"
                    >
                        {label}
                    </Link>
                ))}
            </nav>
        </footer>
    );
}
