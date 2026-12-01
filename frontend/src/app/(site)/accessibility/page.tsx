import type { ReactNode } from "react";
import { Placeholder } from "@/components/Placeholder";
import { PLACEHOLDERS } from "@/lib/placeholders";
import { InnerPage } from "@/components/layout/InnerPage";

// Accessibility statement (A11Y-01 to A11Y-09, docs/specs/pilot/public-pages.feature). Static text, no figures. Every sentence is
// the scenarios' "it says" clause in plain wording; the design canvas could not be read, so the words around the two fixed
// placeholders are proposed, for the founder's copy review. Rule 1: no conformance claim before a test (A11Y-04), and no
// regulator, complaints route or legal duty, because no record decides one (A11Y-06).

const LINK = "text-link underline underline-offset-4";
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

// A part still to be written, drawn as on the Privacy notice: a "Placeholder" label, then the exact text in its dashed box.
function Pending({ text }: { text: string }) {
    return (
        <div className="flex flex-col items-start gap-1">
            <p className="text-sm">Placeholder</p>
            <Placeholder text={text} />
        </div>
    );
}

export default function Accessibility() {
    return (
        <InnerPage title="Accessibility">
            <Section title="Our aim">
                <p>
                    Our aim is to meet WCAG 2.2 level AA, the standard from the{" "}
                    <a href={WCAG} className={LINK}>
                        W3C
                    </a>
                    .
                </p>
            </Section>

            <Section title="Status">
                <p>Vestagraph has not been tested yet.</p>
            </Section>

            <Section title="Test results and known issues">
                <Pending text={PLACEHOLDERS.testingToComplete} />
            </Section>

            <Section title="Report an accessibility problem">
                <Pending text={PLACEHOLDERS.contactToAdd} />
            </Section>
        </InnerPage>
    );
}
