import { StepArt, type StepNumber } from "@/components/art/StepArt";
import { ArrowLink } from "@/components/layout/ArrowLink";
import { Container } from "@/components/layout/Container";

// How it works (LAND-18, LAND-26; board L-11 to L-13). Words from the feature file and the board. Step 3 is the board's
// wording, kept as launch wording by the founder's answer (30 Nov 2026, W4-2): printing and saving are not built yet, so
// launch needs a check that they exist (a blocker recorded in the status file).
const STEPS: readonly { step: StepNumber; title: string; text: string }[] = [
    {
        step: 1,
        title: "Type a postcode or town",
        text: "Any postcode, town or city in England. No account, nothing to install.",
    },
    {
        step: 2,
        title: "See what’s around",
        text: "For a postcode: transport, shops, parks, health, schools, places of worship, flood risk and recorded crime. For a town or city: its council’s published figures. Each with its source.",
    },
    {
        step: 3,
        title: "Print or save it",
        text: "A tidy summary with a map and every source.",
    },
];

const DELAYS = ["rise-d1", "rise-d2", "rise-d3"] as const;

export function HowItWorks() {
    return (
        <section aria-labelledby="how-it-works" className="py-6 md:py-16">
            <Container width="landing" className="flex flex-col gap-4 md:gap-8">
                <h2 id="how-it-works" className="type-section">
                    How it works
                </h2>
                <ol role="list" className="grid list-none grid-cols-1 gap-6 p-0 md:grid-cols-3">
                    {STEPS.map(({ step, title, text }, index) => (
                        <li key={step} className={`rise ${DELAYS[index]} flex flex-col gap-3`}>
                            <StepArt step={step} />
                            <div className="flex items-baseline gap-3">
                                <span
                                    aria-hidden
                                    className="type-section text-[1.75rem] text-(--color-accent-complement)"
                                >
                                    {step}
                                </span>
                                <div className="flex min-w-0 flex-col gap-1">
                                    <h3 className="text-lg font-medium">{title}</h3>
                                    <p className="text-(--color-text-secondary)">{text}</p>
                                </div>
                            </div>
                        </li>
                    ))}
                </ol>
                <ArrowLink href="/how-it-works">More on how it works</ArrowLink>
            </Container>
        </section>
    );
}
