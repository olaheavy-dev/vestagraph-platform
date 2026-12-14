import type { Metadata } from "next";
import Link from "next/link";
import { Icon, type IconName } from "@/components/art/Icon";
import { SiteShell } from "@/components/shell/SiteShell";
import "@/styles/recovery.css";

export const metadata: Metadata = { title: "Page not found" };

// Three ways on for a lost visitor (#608). Each sentence is built from what the site already says about that page: the How it works rail
// card; the landing strip's question with the energy page's own "samples only" line (FE-114: the register is not connected, so the card
// must not promise any certificate); the How it works lead. No new claims (rule 1); the energy sentence is new wording for the copy review.
const WAYS: readonly { href: string; title: string; text: string; icon: IconName }[] = [
    {
        href: "/area",
        title: "Check an area",
        text: "No account needed. Enter any postcode in England to see public facts with their sources.",
        icon: "source-map",
    },
    {
        href: "/energy-certificate",
        title: "Energy certificate",
        text: "Have a certificate number? Only the sample certificates can be shown while the register is not connected.",
        icon: "bolt",
    },
    {
        href: "/how-it-works",
        title: "How it works",
        text: "What Vestagraph is, where its facts come from and what it will never do.",
        icon: "speech-square",
    },
];

// The 404 page (#608; docs/reviews/2026-12-13-recovery-screens-review.md, Screen 1). It sits outside the (site) route group, so it uses
// the same shell itself (skip link, header, one main, footer). A Forest Atlas header with the 404 pill, the one h1 with the clay-hearth
// underline, the approved sentence and the cream home link, and the street illustration beside it (decoration: the heading says it all,
// so alt=""). Below, on Warm Paper, three ways on.
export default function NotFound() {
    return (
        <SiteShell>
            <div className="rec-page">
                <div className="rec-hero" data-page-head="">
                    <div className="rec-wrap rec-hero-inner">
                        <div className="rec-hero-copy">
                            <p className="rec-code">404</p>
                            <h1 className="rec-h1">
                                <span className="rec-hearth">Page not found</span>
                            </h1>
                            <p className="rec-lead">
                                There is nothing at this address. It may have moved, or the link may
                                be wrong.
                            </p>
                            <Link href="/" className="rec-cta">
                                Go to the home page <span aria-hidden="true">→</span>
                            </Link>
                        </div>
                        <div className="rec-hero-art">
                            {/* eslint-disable-next-line @next/next/no-img-element -- a fixed, pre-sized file in public/, as the landing's illustrations */}
                            <img
                                src="/images/not-found-street.webp"
                                alt=""
                                width={960}
                                height={679}
                                decoding="async"
                            />
                        </div>
                    </div>
                </div>

                <section className="rec-wrap rec-ways" aria-labelledby="rec-ways-title">
                    <h2 id="rec-ways-title" className="rec-ways-title">
                        Or jump straight to
                    </h2>
                    <ul role="list" className="rec-way-list">
                        {WAYS.map(({ href, title, text, icon }) => (
                            <li key={href} className="rec-way">
                                <span className="rec-way-top" aria-hidden="true">
                                    <span className="rec-way-icon">
                                        <Icon name={icon} size={18} />
                                    </span>
                                    <span className="rec-way-arrow">→</span>
                                </span>
                                <h3 className="rec-way-title">
                                    <Link href={href}>{title}</Link>
                                </h3>
                                <p className="rec-way-text">{text}</p>
                            </li>
                        ))}
                    </ul>
                </section>
            </div>
        </SiteShell>
    );
}
