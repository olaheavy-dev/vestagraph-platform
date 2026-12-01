import Link from "next/link";
import { FOOTER_LINKS, FOOTER_NOTE } from "./footer-links";
import { FooterVariant } from "./HeaderVariant";

// The footer sits on the page colour with a hairline on top (board F-3), not in a band. Its links are 14 px secondary text
// with no underline; they are a labelled `nav`, so dropping the underline is acceptable under WCAG 1.4.1.
export function SiteFooter() {
    return (
        <FooterVariant>
            <div className="shell-bar flex flex-col gap-1">
                <nav aria-label="Footer" className="flex min-w-0 flex-wrap gap-x-6">
                    {FOOTER_LINKS.map(({ href, label }) => (
                        <Link
                            key={href}
                            href={href}
                            className="text-secondary inline-flex min-h-11 min-w-0 items-center text-sm [overflow-wrap:anywhere]"
                        >
                            {label}
                        </Link>
                    ))}
                </nav>
                <p className="text-xs leading-normal text-(--color-text-tertiary)">{FOOTER_NOTE}</p>
            </div>
        </FooterVariant>
    );
}
