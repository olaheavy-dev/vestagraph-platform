import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ArrowLink } from "@/components/layout/ArrowLink";
import { InnerPage } from "@/components/layout/InnerPage";

export const metadata: Metadata = { title: "How it works" };

// How it works (HOW-01 to HOW-14, docs/specs/pilot/public-pages.feature). Static text, no figures, no illustration (HOW-11
// allows at most one; images wait for #174). The section names are the scenarios' (HOW-02); the sentences are the
// scenarios' "it says" clauses in plain wording (copy review 4). The board's own sentences are used where a link moved onto its
// own line (HWW-2, 4 and 5; founder, 30 Nov 2026, W6-1); HWW-1 and 3 keep the approved sentences. The three page links are
// stand-alone arrow links (HW-5) and the "Not yet covered" paragraph is split as drawn (HW-6, look only).
// Where the scenarios give no sentence (the example fact under "Not yet covered", the second step of the stamp), none is written.

function Section({ title, children }: { title: string; children: ReactNode }) {
    const id = title.toLowerCase().replace(/[^a-z]+/g, "-");
    return (
        <section aria-labelledby={id}>
            <h2 id={id}>{title}</h2>
            {children}
        </section>
    );
}

export default function HowItWorks() {
    return (
        <InnerPage
            title="How it works"
            intro="What Vestagraph is, where its facts come from and what it will never do."
        >
            <Section title="What Vestagraph is">
                <p>
                    Vestagraph shows facts about an area in England, each with where it came from
                    and its date. You do not need an account to check an area.
                </p>
                <p>Other parts of the UK show “Not yet covered”.</p>
            </Section>

            <Section title="Where the facts come from">
                <p>
                    The facts come from named official and open sources. Each fact shows its source
                    and date.
                </p>
                <ArrowLink href="/about-the-data">About the data</ArrowLink>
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
                <p>“Not yet covered” means we do not cover that place or that topic yet.</p>
                <p>
                    Wales, Scotland and Northern Ireland are not covered yet. A topic can also be
                    not covered for a place in England.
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
                    council facts.
                </p>
                <ArrowLink href="/use-in-chatgpt-or-claude">Use in ChatGPT or Claude</ArrowLink>
            </Section>

            <Section title="Report a problem">
                <p>
                    A fact’s detail has a “Report a problem” link with three choices: “Wrong”, “Out
                    of date” and “Missing something”. There is no free text and no reply.
                </p>
                <p>
                    We only count reports for each fact, to see what needs checking. What is kept is
                    in the Privacy notice.
                </p>
                <ArrowLink href="/privacy">Privacy notice</ArrowLink>
            </Section>
        </InnerPage>
    );
}
