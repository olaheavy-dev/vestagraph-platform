import { sampleSchool } from "@/lib/sample-school";
import { Container } from "@/components/layout/Container";

// "How to read a result" (LAND-09, LAND-13, FE-36): the Schools card from the sample data, labelled Sample, with numbered callouts.
// Every value comes from the generated files through sampleSchool (rule 2); a missing value reads "Not known" (rule 7). No label
// words are written for callouts 1 to 3 (none is approved in the specifications; the canvas boards could not be read), so they show
// their values, numbered. Callout 3 links the source's own page only when the data carries a citation URL (FE-33); the sample record
// has none, so the name shows without a link. Callout 4 is the approved sentence. Leader lines and the isometric icon wait for assets.
const NOT_KNOWN = "Not known";

export function HowToReadAResult() {
    const school = sampleSchool();
    const values: readonly { n: number; value: string; href?: string }[] = [
        { n: 1, value: school.distance ?? NOT_KNOWN },
        { n: 2, value: school.inspected ?? NOT_KNOWN },
        { n: 3, value: school.sourceName ?? NOT_KNOWN, href: school.sourceUrl },
    ];
    return (
        <section aria-labelledby="how-to-read" className="px-4 py-12 md:px-8">
            <Container width="landing" className="flex flex-col gap-6">
                <h2 id="how-to-read" className="type-section">
                    How to read a result
                </h2>
                <div className="grid grid-cols-1 gap-6 [overflow-wrap:anywhere] md:grid-cols-2">
                    <article
                        aria-labelledby="sample-schools"
                        className="flex flex-col gap-3 rounded-lg border border-(--color-border-primary) bg-(--color-bg-secondary) p-5"
                    >
                        <div className="flex items-center justify-between gap-3">
                            <h3 id="sample-schools" className="text-lg font-semibold">
                                Schools
                            </h3>
                            <span className="rounded-md border border-(--color-border-complement) px-2 py-1 text-sm font-medium text-(--color-accent-complement)">
                                Sample
                            </span>
                        </div>
                        <p className="font-medium">{school.name ?? NOT_KNOWN}</p>
                        {/* The numbered callouts beside the card say the same values; hidden here so a screen reader hears each once. */}
                        <ul aria-hidden className="flex list-none flex-col gap-2 p-0">
                            {values.map(({ n, value }) => (
                                <li key={n}>
                                    <span aria-hidden className="text-(--color-text-secondary)">
                                        {n}{" "}
                                    </span>
                                    {value}
                                </li>
                            ))}
                        </ul>
                    </article>
                    <ol className="grid min-w-0 list-none grid-cols-1 gap-3 p-0">
                        {values.map(({ n, value, href }) => (
                            <li key={n} className="flex gap-3">
                                <span
                                    aria-hidden
                                    className="font-medium text-(--color-accent-complement)"
                                >
                                    {n}
                                </span>
                                {href ? (
                                    <a
                                        href={href}
                                        className="text-link inline-flex min-h-11 items-center underline underline-offset-4"
                                    >
                                        {value}
                                    </a>
                                ) : (
                                    <span>{value}</span>
                                )}
                            </li>
                        ))}
                        <li data-callout="4" className="flex gap-3">
                            <span
                                aria-hidden
                                className="font-medium text-(--color-accent-complement)"
                            >
                                4
                            </span>
                            <span>
                                <span className="block font-medium">How we got this</span>
                                <span className="block">
                                    At the bottom of every result: a short note on how this search
                                    was worked out. The full method and what each source can&apos;t
                                    tell you are on About the data.
                                </span>
                            </span>
                        </li>
                    </ol>
                </div>
            </Container>
        </section>
    );
}
