import Link from "next/link";
import type { ResultView } from "@/lib/area/view";
import { OutboundLink } from "./OutboundLink";
import { ShowSources } from "./ShowSources";
import { StampList } from "./SourceStampLink";

function joined(items: string[]): string {
    if (items.length <= 1) return items.join("");
    return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/**
 * "How we got this" (AREA-27, FE-34): a short note on what is specific to this search, then one line per topic with its source stamps
 * and, for the topics we only link to, their official link (the lines fold behind "Show sources", FE-122). The sentences are fixed words;
 * the names and the postcode are the result's.
 */
export function HowWeGotThis({ view }: { view: ResultView }) {
    const { widerAreas, lines } = view.howWeGotThis;
    const hasSquare = view.topics.some((row) => row.level?.startsWith("The 1 km square"));
    return (
        <section id="how-we-got-this" aria-labelledby="how-heading" className="flex flex-col gap-2">
            <h2 id="how-heading" tabIndex={-1} className="type-section outline-none">
                How we got this
            </h2>
            <p className="type-body m-0">
                Distances are straight-line from the centre of{" "}
                <span className="inline-block max-w-full">{view.postcode}</span>.
                {/* A place measured another way says so (a park to its nearest edge, DA-51), in its record's own words (7D). */}
                {view.otherDistanceMethods.length === 0
                    ? null
                    : ` Some distances are measured ${joined(view.otherDistanceMethods)}.`}
                {widerAreas.length === 0
                    ? null
                    : ` Some figures are published for a wider area, named under each fact: ${joined(widerAreas)}.`}
                {hasSquare ? " The 1 km square around the postcode is the area for radon." : null}{" "}
                Rows marked Check this link to an official service; we have not looked up this
                address there. Counts and priority results come from our tested rules, never from
                AI.
                {view.sample ? " Sample data: every place is a made-up example." : null}
            </p>
            {/* The line per topic folds behind "Show sources" (FE-122: "Fold the long lists"); it stays in the page while folded. */}
            <ShowSources subject="and limits for each topic">
                <ul role="list" className="m-0 flex list-none flex-col p-0">
                    {lines.map((line) => (
                        <li key={line.topicKey} className="flex flex-col py-1">
                            <span className="text-sm font-medium">{line.name}</span>
                            <StampList stamps={line.stamps} />
                            {line.limits.map((limit) => (
                                <span key={limit} className="text-secondary text-sm">
                                    {limit}
                                </span>
                            ))}
                            {line.links.map((link) => (
                                <OutboundLink
                                    key={link.url}
                                    href={link.url}
                                    className="text-link inline-flex min-h-11 items-center text-sm font-medium"
                                >
                                    {link.text}
                                </OutboundLink>
                            ))}
                        </li>
                    ))}
                </ul>
            </ShowSources>
            <Link href="/about-the-data" className="arrow-link">
                How each source works and what it can&apos;t tell you: About the data →
            </Link>
        </section>
    );
}
