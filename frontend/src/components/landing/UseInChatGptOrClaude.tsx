import Link from "next/link";
import { AssistantArt } from "@/components/art/AssistantArt";
import { Icon } from "@/components/art/Icon";
import { Container } from "@/components/layout/Container";

// The short assistant section (decision 0056; HOWTO-32 to HOWTO-34; board L-19, L-20; founder's answer W5-4, 30 Nov 2026): a panel
// with the words on the left and a small scene on the right (below on a phone). "How to connect" is the glowing main button as
// drawn, which the founder accepted as a second glow on the landing. The band behind it comes from the page, not from here.
export function UseInChatGptOrClaude() {
    return (
        <section aria-labelledby="in-assistant" className="py-4 md:py-8">
            <Container width="landing">
                <div className="surface-panel grid grid-cols-1 items-center gap-5 p-5 md:grid-cols-[minmax(0,1fr)_300px] md:gap-10 md:p-10">
                    <div className="flex flex-col items-start gap-3">
                        <p className="eyebrow !text-(--color-text-tertiary)">
                            IN YOUR OWN ASSISTANT
                        </p>
                        <h2
                            id="in-assistant"
                            className="type-subsection text-[1.375rem] md:text-[length:var(--font-size-lg)]"
                        >
                            Use Vestagraph in ChatGPT or Claude
                        </h2>
                        <p className="leading-[1.55] text-(--color-text-secondary)">
                            Use Vestagraph’s area and council facts in your own ChatGPT or Claude.
                        </p>
                        <Link href="/use-in-chatgpt-or-claude" className="btn-primary">
                            <Icon name="chevron-right" />
                            How to connect
                        </Link>
                        <p className="text-xs leading-normal text-(--color-text-tertiary)">
                            Your assistant app sees what it sends us. We keep only anonymous daily
                            totals, shown as “fewer than 10” below 10.
                        </p>
                    </div>
                    <div className="rise min-w-0">
                        <AssistantArt />
                    </div>
                </div>
            </Container>
        </section>
    );
}
