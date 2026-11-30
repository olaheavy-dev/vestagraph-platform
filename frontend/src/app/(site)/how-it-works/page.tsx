import Link from "next/link";
import type { ReactNode } from "react";

// How it works (HOW-01 to HOW-14, docs/specs/pilot/public-pages.feature). Static text, no figures, no illustration (HOW-11
// allows at most one; images wait for #174). The section names are the scenarios' (HOW-02); the sentences are the
// scenarios' "it says" clauses in plain wording, for the founder's copy review, because the design canvas could not be read.
// Where the scenarios give no sentence (the example fact under "Not yet covered", the second step of the stamp), none is written.

const LINK = "text-link underline underline-offset-4";

function Section({ title, children }: { title: string; children: ReactNode }) {
    const id = title.toLowerCase().replace(/[^a-z]+/g, "-");
    return (
        <section aria-labelledby={id} className="flex flex-col gap-3">
            <h2 id={id} className="font-display text-2xl font-semibold">
                {title}
            </h2>
            {children}
        </section>
    );
}

export default function HowItWorks() {
    return (
        <div className="mx-auto flex max-w-(--max-width-page) flex-col items-start gap-8 px-4 py-8 sm:px-8 [&>*]:max-w-(--max-width-wide)">
            <Link
                href="/"
                className="text-link inline-flex min-h-11 items-center underline underline-offset-4"
            >
                ← Back to Vestagraph
            </Link>
            <header className="flex flex-col gap-2">
                <h1 className="font-display text-3xl font-semibold">How it works</h1>
                <p>What Vestagraph is, where its facts come from and what it will never do.</p>
            </header>

            <Section title="What Vestagraph is">
                <p>
                    Vestagraph shows facts about an area in England, each with where it came from
                    and its date. You do not need an account to check an area.
                </p>
                <p>Other parts of the UK show “Not yet covered”.</p>
            </Section>

            <Section title="Where the facts come from">
                <p>
                    The facts come from named official and open sources. See{" "}
                    <Link href="/about-the-data" className={LINK}>
                        About the data
                    </Link>
                    .
                </p>
            </Section>

            <Section title="What it never does">
                <p data-never-statement>
                    Vestagraph never says a place or a home is “safe”. It never scores or ranks
                    places. It never gives a verdict, so the choice stays yours.
                </p>
                <p data-never-statement>
                    Missing data is never shown as zero, a favourable value or a clean result.
                </p>
            </Section>

            <Section title="What “Not known” and the source stamp mean">
                <p>
                    “Not known right now” means we hold no figure for that fact and have not guessed
                    one.
                </p>
                <p>
                    “Not yet covered” means we do not cover that place or that topic yet. Wales,
                    Scotland and Northern Ireland are not covered yet. A topic can also be not
                    covered for a place in England.
                </p>
                <p>
                    The source stamp on a fact shows where the fact came from, with a link to the
                    source.
                </p>
            </Section>

            <Section title="Explain this">
                <p>
                    Each “Explain this” is a short text written in advance and reviewed by a person.
                    It is not written by an AI at the time you read it.
                </p>
                <p>A topic with no reviewed text says it is not yet available.</p>
            </Section>

            <Section title="Use in ChatGPT or Claude">
                <p>
                    You can connect your own ChatGPT or Claude to Vestagraph’s public area and
                    council facts. Read how at{" "}
                    <Link href="/use-in-chatgpt-or-claude" className={LINK}>
                        Use in ChatGPT or Claude
                    </Link>
                    .
                </p>
            </Section>

            <Section title="Report a problem">
                <p>
                    A fact’s detail has a “Report a problem” link with three choices: “Wrong”, “Out
                    of date” and “Missing something”. There is no free text and no reply.
                </p>
                <p>
                    We only count reports for each fact to see what needs checking. See the{" "}
                    <Link href="/privacy" className={LINK}>
                        Privacy notice
                    </Link>{" "}
                    for what is kept.
                </p>
            </Section>
        </div>
    );
}
