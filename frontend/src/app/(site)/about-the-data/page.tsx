import type { Metadata } from "next";
import Link from "next/link";
import { ProvenanceStepper } from "@/components/about/ProvenanceStepper";
import { SourceRegister } from "@/components/about/SourceRegister";
import { PhotoBand } from "@/components/landing/PhotoBand";
import { aboutTheData } from "@/lib/about-data";

export const metadata: Metadata = { title: "About the data" };

// About the data (ABOUT-01 to ABOUT-11, docs/specs/pilot/about-the-data.feature; register line FE-106). The rows are built from the sample data's
// own sources and dates by `about-data.ts`, so nothing here names a real dataset, link or licence (rule 1). Look follows the approved Option 1
// design (Data Transparency Hub; docs/reviews/2026-12-12-about-the-data-review.md, issue #590, founder decision FE-111): the forest atlas
// header with the banner photo, the "How a fact reaches your screen" flow on the linen band, then the filterable Source register on warm paper.
// Differences from the review's render, for the copy review, are listed in the pull request and in about-the-data.feature's 13 Dec 2026 note.
// Proposed wording: the "Sample data" sentence, the three "… not recorded yet" lines, the stage texts and the header strip.

export default function AboutTheData() {
    const rows = aboutTheData();
    // The label only shows while every source is synthetic (FE-106); a real source would need its own wording.
    const allSample = rows.every((row) => row.sources.every((source) => source.sample));
    return (
        <div className="about-data" data-about-data="">
            <div className="land-hero">
                <div className="about-rail-box grid gap-6 pt-8 pb-8 md:pb-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,32.5rem)] lg:items-center lg:gap-12">
                    <div data-page-head="" className="land-copy flex flex-col gap-4">
                        <div className="flex flex-wrap items-center gap-x-5">
                            <Link
                                href="/"
                                className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
                            >
                                ← Back to Vestagraph
                            </Link>
                            <Link
                                href="/area"
                                className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
                            >
                                Check an area
                            </Link>
                        </div>
                        <h1 className="type-display about-title">
                            <span className="land-underline">About the data</span>
                        </h1>
                        <p className="land-subline m-0">
                            Where each fact comes from, the date of the data we hold, how we use it
                            and what it can’t tell you. The same for every postcode. Tap a topic to
                            open it.
                        </p>
                    </div>
                    <PhotoBand
                        src="/images/07-about-the-data-banner"
                        widths={[720, 1440]}
                        alt="Illustrative photo: a tree-lined high street in morning light, with a greengrocer’s awning, a bakery, a pharmacy and a bus shelter."
                        height={240}
                        phoneHeight={200}
                        sizes="(min-width: 1024px) 520px, 100vw"
                        radius="lg"
                    />
                </div>
                <div className="about-strip">
                    <div className="about-rail-box flex flex-wrap items-center gap-x-6 gap-y-2 py-3 text-sm">
                        <p className="m-0">{rows.length} topics documented</p>
                        <p className="m-0">England-first public &amp; open sources</p>
                        {allSample ? (
                            <p className="about-pill m-0 text-xs md:ml-auto">
                                Sample data: a made-up town
                            </p>
                        ) : null}
                    </div>
                </div>
            </div>
            <section className="about-linen" aria-labelledby="about-flow-heading">
                <div className="about-rail-box flex flex-col gap-6 py-10 md:py-14">
                    <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between md:gap-8">
                        <h2 id="about-flow-heading" className="type-section">
                            How a fact reaches your screen
                        </h2>
                        <p className="m-0 text-sm text-(--color-text-secondary) md:max-w-md md:text-right">
                            Select a stage to highlight it. No AI guessing, no hidden scores.
                        </p>
                    </div>
                    <ProvenanceStepper />
                    {allSample ? (
                        <div className="about-notice flex flex-col gap-1 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-3">
                            <p className="m-0 text-sm font-semibold text-(--color-text-primary)">
                                Sample data
                            </p>
                            <p className="m-0 text-sm text-(--color-text-secondary)">
                                The sources and dates below are those of the sample data, a made-up
                                town. They are not a record of the real datasets.
                            </p>
                        </div>
                    ) : null}
                </div>
            </section>
            <section className="land-paper" aria-labelledby="about-register-heading">
                <div className="about-rail-box flex flex-col gap-8 py-10 md:py-14">
                    <SourceRegister rows={rows} headingId="about-register-heading" />
                    <div className="about-handoff flex flex-col gap-4 rounded-2xl p-5 md:flex-row md:items-center md:justify-between">
                        <div className="flex flex-col gap-1">
                            <p className="m-0 text-base font-semibold text-(--color-text-primary)">
                                See how these sources look on a postcode
                            </p>
                            <p className="m-0 text-sm text-(--color-text-secondary)">
                                Try the synthetic sample on Check an area.
                            </p>
                        </div>
                        <Link
                            href="/area"
                            className="btn-primary w-full md:w-auto md:whitespace-nowrap"
                        >
                            Check an area <span aria-hidden="true">→</span>
                        </Link>
                    </div>
                </div>
            </section>
        </div>
    );
}
