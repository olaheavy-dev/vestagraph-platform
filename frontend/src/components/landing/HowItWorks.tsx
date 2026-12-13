import { StepArt, type StepNumber } from "@/components/art/StepArt";
import { ArrowLink } from "@/components/layout/ArrowLink";
import { Container } from "@/components/layout/Container";
import { PhotoBand } from "./PhotoBand";

// How it works (LAND-18, LAND-26; board L-11 to L-13; v2 design review, 12 Dec 2026, issue #581). Words from the feature file and the
// board. Step 3 is the board's wording, kept as launch wording by the founder's answer (30 Nov 2026, W4-2): printing and saving are not
// built yet, so the step carries a visible "Coming next" mark and launch needs a check that they exist (a blocker recorded in the
// status file). From `xl` the steps and their drawings take 7 of 12 columns beside the founder's park-bench photograph in the other 5;
// below that the photograph sits full width inside step 2, under its text. The terraced street is a full-width band below the section.
// Both photos set atmosphere only: no caption, and their alt text starts "Illustrative photo:" (FE-94).
const STEPS: readonly { step: StepNumber; title: string; text: string; soon?: boolean }[] = [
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
        soon: true,
    },
];

const PARK_ALT =
    "Illustrative photo: a park bench under a tree beside a curving path, with a playground and terraced rooftops behind";

const DELAYS = ["rise-d1", "rise-d2", "rise-d3"] as const;

export function HowItWorks() {
    return (
        <section aria-labelledby="how-it-works" className="py-6 md:py-12">
            <Container width="landing" className="flex flex-col gap-6 md:gap-8">
                <div className="flex flex-col items-start gap-y-1 md:flex-row md:flex-wrap md:items-end md:justify-between md:gap-x-6">
                    <h2 id="how-it-works" className="type-section">
                        How it works
                    </h2>
                    <ArrowLink href="/how-it-works" small>
                        More on how it works
                    </ArrowLink>
                </div>
                <div className="grid grid-cols-1 gap-8 xl:grid-cols-12 xl:items-stretch xl:gap-12">
                    <ol
                        role="list"
                        className="m-0 grid list-none grid-cols-1 gap-0 p-0 xl:col-span-7"
                    >
                        {STEPS.map(({ step, title, text, soon }, index) => (
                            <li
                                key={step}
                                className={`rise ${DELAYS[index]} grid grid-cols-1 gap-4 border-b border-(--color-hairline) py-6 first:pt-0 last:border-b-0 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-6`}
                            >
                                <div className="md:self-start">
                                    <StepArt step={step} />
                                </div>
                                <div className="flex min-w-0 flex-col gap-4">
                                    <div className="flex items-baseline gap-3">
                                        <span
                                            aria-hidden
                                            className="type-section text-[1.75rem] text-(--color-accent-complement)"
                                        >
                                            {step}
                                        </span>
                                        <div className="flex min-w-0 flex-col gap-1">
                                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                                <h3 className="text-lg font-medium">{title}</h3>
                                                {soon && (
                                                    <span className="land-pill text-(--color-text-secondary)">
                                                        Coming next
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-(--color-text-secondary)">{text}</p>
                                        </div>
                                    </div>
                                    {step === 2 && (
                                        <PhotoBand
                                            src="/images/08-park-bench"
                                            widths={[600, 1200]}
                                            alt={PARK_ALT}
                                            height={300}
                                            phoneHeight={220}
                                            sizes="(min-width: 768px) 520px, 100vw"
                                            objectPosition="50% 60%"
                                            className="xl:hidden"
                                        />
                                    )}
                                </div>
                            </li>
                        ))}
                    </ol>
                    <PhotoBand
                        src="/images/08-park-bench"
                        widths={[600, 1200]}
                        alt={PARK_ALT}
                        height={520}
                        sizes="(min-width: 1280px) 470px, 1px"
                        objectPosition="50% 60%"
                        className="hidden xl:col-span-5 xl:block xl:h-full!"
                    />
                </div>
                <PhotoBand
                    src="/images/01-terraced-street"
                    widths={[800, 1600]}
                    alt="Illustrative photo: a terraced street of brick houses in early evening light"
                    height={440}
                    objectPosition="50% 60%"
                />
            </Container>
        </section>
    );
}
