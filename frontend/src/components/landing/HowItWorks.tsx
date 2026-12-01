import Link from "next/link";
import { Container } from "@/components/layout/Container";

// How it works (LAND-18, LAND-26). Words from the feature file. The third step (print or save, FE-49) has no wording in the
// specifications and the canvas could not be read, so it is not written; the illustrations and the photo band wait (#174).
const STEPS: readonly { title: string; text: string }[] = [
    {
        title: "Type a postcode or town",
        text: "Any postcode, town or city in England. No account, nothing to install.",
    },
    {
        title: "See what’s around",
        text: "For a postcode: transport, shops, parks, health, schools, places of worship, flood risk and recorded crime. For a town or city: its council’s published figures. Each with its source.",
    },
];

export function HowItWorks() {
    return (
        <section aria-labelledby="how-it-works" className="bg-band py-12">
            <Container width="landing" className="flex flex-col gap-6">
                <h2 id="how-it-works" className="type-section">
                    How it works
                </h2>
                <ol className="grid list-none grid-cols-1 gap-4 p-0 md:grid-cols-2">
                    {STEPS.map(({ title, text }, index) => (
                        <li
                            key={title}
                            className="flex flex-col gap-2 rounded-lg border border-(--color-border-primary) bg-(--color-bg-secondary) p-5"
                        >
                            <span
                                aria-hidden
                                className="font-medium text-(--color-accent-complement)"
                            >
                                {index + 1}
                            </span>
                            <h3 className="text-lg font-semibold">{title}</h3>
                            <p>{text}</p>
                        </li>
                    ))}
                </ol>
                <Link
                    href="/how-it-works"
                    className="text-link inline-flex min-h-11 items-center self-start underline underline-offset-4"
                >
                    More on how it works
                </Link>
            </Container>
        </section>
    );
}
