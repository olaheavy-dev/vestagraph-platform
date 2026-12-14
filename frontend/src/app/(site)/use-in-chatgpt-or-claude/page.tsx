import type { Metadata } from "next";
import Link from "next/link";
import { Icon, type IconName } from "@/components/art/Icon";
import { SERVER_ADDRESS } from "@/components/assistant/content";
import { Disclosures } from "@/components/assistant/Disclosures";
import { StepBoard } from "@/components/assistant/StepBoard";
import { ArrowLink } from "@/components/layout/ArrowLink";
import { ASSISTANT_ART_ALT } from "@/components/landing/UseInChatGptOrClaude";
import "./use-in-chatgpt-or-claude.css";

export const metadata: Metadata = { title: "Use in ChatGPT or Claude" };

// Use in ChatGPT or Claude (HOWTO-01 to HOWTO-28, HOWTO-31, HOWTO-35, HOWTO-37, HOWTO-38 and HOWTO-40;
// docs/specs/pilot/use-in-chatgpt-or-claude.feature; decisions 0056 and 0057), in the approved Papercraft Hero + Visual Stepboard
// design (docs/reviews/2026-12-12-use-in-chatgpt-or-claude-review.md, issue #603, founder decision FE-111). Three surfaces: the forest
// atlas header with the speaking-street illustration floating on it, the warm paper stepboard, and the quiet linen (dark: slate) row of
// disclosures with the privacy link. The page quotes no figure (rule 2) and shows no server address until the server is built (HOWTO-22).
// The words and links live in components/assistant/content.ts and Disclosures.tsx.

// The approved render draws a plug on the first chip and a lock on the second (FE-121 (1)); the third has no icon. Decorative.
const CHIPS: readonly { label: string; icon?: IconName }[] = [
    { label: "Public area data only", icon: "plug" },
    { label: "Read only", icon: "lock" },
    { label: "No account or keys" },
];

export default function UseInChatgptOrClaude() {
    return (
        <div className="howto-page" data-howto-page="">
            <div className="land-hero">
                <div className="howto-rail grid items-center gap-8 py-8 md:py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:gap-12">
                    <div data-page-head="" className="land-copy flex flex-col items-start gap-4">
                        <Link
                            href="/"
                            className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
                        >
                            ← Back to Vestagraph
                        </Link>
                        <h1 className="type-display howto-title">
                            <span className="land-underline">Use in ChatGPT or Claude</span>
                        </h1>
                        <p className="land-subline m-0">
                            Connect your own ChatGPT or Claude to Vestagraph’s public area and
                            council facts.
                        </p>
                        {/* FE-117 (founder, 13 Dec 2026): the landing's "In development" pill, while the connection is not live. It is not a
                            launch-guard line (PD-22's 13 Dec amendment). */}
                        <p className="m-0" data-in-development="">
                            <span className="land-pill">In development</span>
                        </p>
                        <ul
                            role="list"
                            aria-label="In short"
                            className="m-0 flex list-none flex-wrap gap-2 p-0"
                        >
                            {CHIPS.map(({ label, icon }) => (
                                <li key={label} className="howto-trust">
                                    {icon ? <Icon name={icon} size={14} /> : null}
                                    {label}
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div className="min-w-0">
                        <picture>
                            <img
                                src="/images/speaking-street.webp"
                                alt={ASSISTANT_ART_ALT}
                                width={780}
                                height={429}
                                decoding="async"
                                className="howto-art land-art mx-auto max-w-[22rem] lg:max-w-none"
                            />
                        </picture>
                    </div>
                </div>
            </div>
            <section className="land-paper" aria-label="How to connect">
                <div className="howto-rail py-8 md:py-10">
                    <StepBoard serverAddress={SERVER_ADDRESS} />
                </div>
            </section>
            <section className="howto-linen" aria-labelledby="howto-more">
                <div className="howto-rail flex flex-col gap-4 py-8 md:py-10">
                    <h2 id="howto-more" className="sr-only">
                        What is shared and kept
                    </h2>
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <Disclosures />
                        <div className="howto-privacy flex-none">
                            <ArrowLink href="/privacy">Read the privacy notice</ArrowLink>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
}
