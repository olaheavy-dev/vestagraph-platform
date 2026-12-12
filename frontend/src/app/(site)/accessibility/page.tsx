import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ArrowLink } from "@/components/layout/ArrowLink";
import { Placeholder } from "@/components/Placeholder";
import { PLACEHOLDERS } from "@/lib/placeholders";
import { InnerPage } from "@/components/layout/InnerPage";

export const metadata: Metadata = { title: "Accessibility" };

// Accessibility statement (A11Y-01 to A11Y-09, docs/specs/pilot/public-pages.feature). Static text, no figures. The intro, the
// aim sentence, the standard's link and the "Where we are" heading are the board's (founder, 30 Nov 2026, W6-3 "Use the board's");
// the two placeholders keep their fixed SE-07 text. Rule 1: no conformance claim before a test (A11Y-04), and no
// regulator, complaints route or legal duty, because no record decides one (A11Y-06).

const WCAG = "https://www.w3.org/TR/WCAG22/";

function Section({ title, children }: { title: string; children: ReactNode }) {
    const id = title.toLowerCase().replace(/[^a-z]+/g, "-");
    return (
        <section aria-labelledby={id}>
            <h2 id={id}>{title}</h2>
            {children}
        </section>
    );
}

export default function Accessibility() {
    return (
        <InnerPage
            title="Accessibility"
            intro="What we aim for, where we are, and how to tell us about a problem."
        >
            <Section title="Our aim">
                <p>
                    The aim for Vestagraph is to meet WCAG 2.2 level AA, the Web Content
                    Accessibility Guidelines.
                </p>
                <ArrowLink href={WCAG} external>
                    W3C: WCAG 2.2 (opens w3.org)
                </ArrowLink>
            </Section>

            <Section title="Where we are">
                <p>Vestagraph has not been tested yet.</p>
            </Section>

            <Section title="Test results and known issues">
                <Placeholder
                    text={PLACEHOLDERS.testingToComplete}
                    label="Placeholder · Test results and known issues"
                />
            </Section>

            <Section title="Report an accessibility problem">
                <Placeholder text={PLACEHOLDERS.contactToAdd} label="Placeholder · Contact" />
            </Section>
        </InnerPage>
    );
}
