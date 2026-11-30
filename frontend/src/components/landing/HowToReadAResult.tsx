import Link from "next/link";
import { sampleSchool } from "@/lib/sample-school";

// "How to read a result" (LAND-09, LAND-13, FE-36): the Schools card from the sample data, labelled Sample, with numbered callouts.
// Every value comes from the generated files through sampleSchool (rule 2); a missing value reads "Not known" (rule 7). The
// callouts show the values themselves and callout 4's approved sentence: the other callout sentences exist only on the canvas
// boards, which could not be read, so they are not written. The leader lines and the school's isometric icon wait for the assets.
const NOT_KNOWN = "Not known";

export function HowToReadAResult() {
    const school = sampleSchool();
    const rows: readonly { n: number; label: string; value: string; link?: boolean }[] = [
        { n: 1, label: "Distance", value: school.distance ?? NOT_KNOWN },
        { n: 2, label: "Inspection", value: school.inspected ?? NOT_KNOWN },
        { n: 3, label: "Source", value: school.sourceName ?? NOT_KNOWN, link: true },
    ];
    return (
        <section aria-labelledby="how-to-read" className="px-4 py-12 sm:px-8">
            <div className="mx-auto flex max-w-(--max-width-page) flex-col gap-6">
                <h2 id="how-to-read" className="font-display text-2xl font-semibold">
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
                        <dl className="flex flex-col gap-2">
                            {rows.map(({ n, label, value }) => (
                                <div key={n} className="flex flex-wrap gap-x-2">
                                    <dt className="text-(--color-text-secondary)">
                                        <span aria-hidden>{n} </span>
                                        {label}
                                    </dt>
                                    <dd>{value}</dd>
                                </div>
                            ))}
                        </dl>
                    </article>
                    <ol className="grid min-w-0 list-none grid-cols-1 gap-3 p-0">
                        {rows.map(({ n, label, value, link }) => (
                            <li key={n} className="flex gap-3">
                                <span
                                    aria-hidden
                                    className="font-medium text-(--color-accent-complement)"
                                >
                                    {n}
                                </span>
                                <span>
                                    <span className="font-medium">{label}</span>: {value}
                                    {link && (
                                        <>
                                            {" "}
                                            <Link
                                                href="/about-the-data"
                                                className="text-link inline-flex min-h-11 items-center underline underline-offset-4"
                                            >
                                                About the data
                                            </Link>
                                        </>
                                    )}
                                </span>
                            </li>
                        ))}
                        <li className="flex gap-3">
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
            </div>
        </section>
    );
}
