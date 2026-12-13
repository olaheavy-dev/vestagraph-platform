import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLink } from "@/components/layout/ArrowLink";
import { ContentsRail } from "./ContentsRail";
import "./how-it-works.css";

export const metadata: Metadata = { title: "How it works" };

// How it works (HOW-01 to HOW-14, docs/specs/pilot/public-pages.feature), in the Editorial Field Guide design (review of 12 Dec 2026,
// docs/reviews/2026-12-12-how-it-works-review.md; founder decision FE-111; #593). Every sentence is the one approved before the
// redesign (copy review 4; the board's own sentences where a link moved onto its own line, W6-1). The design adds only what the review
// draws: a photo, a contents rail, a coverage pair, three pill rows, a key of the gap lines and the stamp, and the three report
// choices. All of these are decorative copies of what the prose already says (`data-specimen`, aria-hidden), and none names a
// source, a date or a figure (HOW-04, rule 1). The only one photo is registered in docs/assets/README.md (HOW-11, FE-94).

const IMAGE = "/images/06-home-viewing";
const IMAGE_WIDTHS = [480, 960] as const;
const IMAGE_SET = (ext: string) => IMAGE_WIDTHS.map((w) => `${IMAGE}-${w}.${ext} ${w}w`).join(", ");
const IMAGE_SIZES = "(min-width: 1024px) 430px, (min-width: 768px) 480px, calc(100vw - 40px)";

const slug = (title: string) => title.toLowerCase().replace(/[^a-z]+/g, "-");

const TITLES = [
    "What Vestagraph is",
    "Where the facts come from",
    "What it never does",
    "What “Not known” and the source stamp mean",
    "Explain this",
    "Use in ChatGPT or Claude",
    "Report a problem",
] as const;

function Section({ title, children }: { title: (typeof TITLES)[number]; children: ReactNode }) {
    const id = slug(title);
    return (
        <section id={`${id}-section`} aria-labelledby={id}>
            <h2 id={id}>{title}</h2>
            {children}
        </section>
    );
}

/** A small round pill; decorative. */
function Pill({ children, icon }: { children: ReactNode; icon?: "shield" | "page" }) {
    return (
        <span className="how-pill">
            {icon === undefined ? null : (
                <svg
                    aria-hidden="true"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                >
                    {icon === "shield" ? (
                        <>
                            <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />
                            <path d="M9 12l2 2 4-4" />
                        </>
                    ) : (
                        <>
                            <path d="M6 4h12v16H6z" />
                            <path d="M9 9h6M9 13h6" />
                        </>
                    )}
                </svg>
            )}
            {children}
        </span>
    );
}

export default function HowItWorks() {
    return (
        <div className="how-page">
            <div className="how-hero" data-page-head="">
                <div className="how-wrap how-hero-inner">
                    <div className="how-hero-text">
                        <Link href="/" className="how-back">
                            ← Back to Vestagraph
                        </Link>
                        <h1 className="how-h1">How it works</h1>
                        <p className="how-lead">
                            What Vestagraph is, where its facts come from and what it will never do.
                        </p>
                    </div>
                    <picture className="how-photo">
                        <source type="image/webp" srcSet={IMAGE_SET("webp")} sizes={IMAGE_SIZES} />
                        <img
                            src={`${IMAGE}-480.jpg`}
                            srcSet={IMAGE_SET("jpg")}
                            sizes={IMAGE_SIZES}
                            width={480}
                            height={320}
                            alt="Illustrative photo: a hand photographing an empty sunlit living room on a phone"
                            decoding="async"
                        />
                    </picture>
                </div>
            </div>

            <div className="how-wrap how-body">
                <aside className="how-rail">
                    <ContentsRail
                        items={TITLES.map((title) => ({ id: `${slug(title)}-section`, title }))}
                    />
                    <div className="how-rail-card">
                        <p>
                            No account needed. Enter any postcode in England to see public facts
                            with their sources.
                        </p>
                        <Link href="/area" className="how-cta">
                            Check an area <span aria-hidden="true">→</span>
                        </Link>
                    </div>
                </aside>

                <div className="how-content">
                    <Section title="What Vestagraph is">
                        <p>
                            Vestagraph shows facts about an area in England, each with where it came
                            from and its date. You do not need an account to check an area.
                        </p>
                        <p>Other parts of the UK show “Not yet covered”.</p>
                        <div className="how-coverage" data-specimen="" aria-hidden="true">
                            <div className="how-card">
                                <span className="how-card-title">England</span>
                                <span>Area facts with source and date, no account needed.</span>
                            </div>
                            <div className="how-card">
                                <span className="how-card-title">
                                    Wales, Scotland &amp; Northern Ireland
                                </span>
                                <span className="how-chip how-chip-gap">Not yet covered</span>
                            </div>
                        </div>
                    </Section>

                    <Section title="Where the facts come from">
                        <p>
                            The facts come from named official and open sources. Each fact shows its
                            source and date.
                        </p>
                        <ArrowLink href="/about-the-data">About the data</ArrowLink>
                    </Section>

                    <Section title="What it never does">
                        <div className="how-boundary">
                            <p data-never-statement>
                                Vestagraph never says a place or a home is “safe”. It never scores
                                or ranks places. It never gives a verdict, so the choice stays
                                yours.
                            </p>
                            <p data-never-statement>
                                Missing data is never shown as zero, a favourable value or a clean
                                result.
                            </p>
                            <div className="how-pills" data-specimen="" aria-hidden="true">
                                <Pill icon="shield">No verdicts</Pill>
                                <Pill icon="shield">No scores or rankings</Pill>
                                <Pill icon="shield">No guessed zeros</Pill>
                            </div>
                        </div>
                    </Section>

                    <Section title="What “Not known” and the source stamp mean">
                        <p>
                            “Not known right now” means we hold no figure for that fact and have not
                            guessed one.
                        </p>
                        <p>“Not yet covered” means we do not cover that place or that topic yet.</p>
                        <p>
                            Wales, Scotland and Northern Ireland are not covered yet. A topic can
                            also be not covered for a place in England.
                        </p>
                        <p>
                            The source stamp on a fact shows where the fact came from, with a link
                            to the source.
                        </p>
                        <div className="how-key" data-specimen="" aria-hidden="true">
                            <div className="how-key-row">
                                <span className="how-chip how-chip-gap">Not known right now</span>
                                <span>No figure held for this fact; nothing guessed.</span>
                            </div>
                            <div className="how-key-row">
                                <span className="how-chip how-chip-gap">Not yet covered</span>
                                <span>Place or topic not covered yet.</span>
                            </div>
                            <div className="how-key-row">
                                <span className="how-chip how-chip-stamp">Named source ↗</span>
                                <span>Links directly to the published record behind the fact.</span>
                            </div>
                        </div>
                    </Section>

                    <Section title="Explain this">
                        <p>
                            Each “Explain this” is a short text written in advance and reviewed by a
                            person. It is not written by an AI at the time you read it.
                        </p>
                        <p>A topic with no reviewed text says it is not yet available.</p>
                        <div className="how-pills" data-specimen="" aria-hidden="true">
                            <Pill icon="page">Written in advance</Pill>
                            <Pill>Reviewed by a person</Pill>
                            <Pill>Not live AI</Pill>
                        </div>
                    </Section>

                    <Section title="Use in ChatGPT or Claude">
                        <p>
                            You can connect your own ChatGPT or Claude to Vestagraph’s public area
                            and council facts.
                        </p>
                        <ArrowLink href="/use-in-chatgpt-or-claude">
                            Use in ChatGPT or Claude
                        </ArrowLink>
                    </Section>

                    <Section title="Report a problem">
                        <p>
                            A fact’s detail has a “Report a problem” link with three choices:
                            “Wrong”, “Out of date” and “Missing something”. There is no free text
                            and no reply.
                        </p>
                        <div className="how-choices" data-specimen="" aria-hidden="true">
                            {["Wrong", "Out of date", "Missing something"].map((choice) => (
                                <span key={choice} className="how-choice">
                                    <span className="how-radio" />
                                    {choice}
                                </span>
                            ))}
                        </div>
                        <p>
                            We only count reports for each fact, to see what needs checking. What is
                            kept is in the Privacy notice.
                        </p>
                        <ArrowLink href="/privacy">Privacy notice</ArrowLink>
                    </Section>
                </div>
            </div>
        </div>
    );
}
