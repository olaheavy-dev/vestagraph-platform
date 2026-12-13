import Link from "next/link";
import { Icon } from "@/components/art/Icon";
import { Container } from "@/components/layout/Container";

// The short assistant section (decision 0056; HOWTO-32 to HOWTO-34; board L-19, L-20; founder's answer W5-4, 30 Nov 2026; v2 design
// review, 12 Dec 2026, issue #581): the first of two borderless rows on the showcase band (the band comes from the page). The words
// are on the left and the speaking-street illustration floats on the band itself on the right (below on a phone), with no panel and no
// background box. "How to connect" is a quiet outline button, so Search keeps the page's one strongest action, and "In development"
// says the setup page is still a draft. The picture is decoration with a name for a screen reader.
export const ASSISTANT_ART_ALT =
    "A miniature terraced street on a speech-bubble-shaped base, with a small paper slip in front of it";

export function UseInChatGptOrClaude() {
    return (
        <section aria-labelledby="in-assistant" className="py-8 md:py-14">
            <Container
                width="landing"
                className="grid grid-cols-1 items-center gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,min(22rem,45%))] md:gap-14"
            >
                <div className="flex flex-col items-start gap-4">
                    <h2 id="in-assistant" className="type-section">
                        Use Vestagraph in ChatGPT or Claude
                    </h2>
                    <p className="m-0 max-w-[34rem] text-lg leading-[1.55] text-(--color-text-secondary)">
                        Bring Vestagraph’s sourced area and council facts directly into your own
                        ChatGPT or Claude conversations.
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                        <Link href="/use-in-chatgpt-or-claude" className="land-outline-button">
                            <Icon name="chevron-right" />
                            How to connect
                        </Link>
                        <span className="land-pill text-(--color-text-secondary)">
                            In development
                        </span>
                    </div>
                    <p className="m-0 max-w-[34rem] text-xs leading-normal text-(--color-text-secondary)">
                        Your assistant app sees what it sends us. We keep only anonymous daily
                        totals, shown as “fewer than 10” below 10.
                    </p>
                </div>
                <div className="min-w-0">
                    <picture>
                        <img
                            src="/images/speaking-street.webp"
                            alt={ASSISTANT_ART_ALT}
                            width={780}
                            height={429}
                            loading="lazy"
                            decoding="async"
                            className="land-art mx-auto max-w-[26rem]"
                        />
                    </picture>
                </div>
            </Container>
        </section>
    );
}
