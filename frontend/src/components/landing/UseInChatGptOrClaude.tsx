import Link from "next/link";
import { Container } from "@/components/layout/Container";

// The short assistant section (decision 0056; HOWTO-32 to HOWTO-34). The illustration beside the button waits for its asset.
export function UseInChatGptOrClaude() {
    return (
        <section aria-labelledby="in-assistant" className="bg-band py-12">
            <Container width="landing" className="flex flex-col items-start gap-3">
                <p className="text-sm font-medium tracking-wide text-(--color-accent-complement)">
                    IN YOUR OWN ASSISTANT
                </p>
                <h2 id="in-assistant" className="type-section">
                    Use Vestagraph in ChatGPT or Claude
                </h2>
                <p>Use Vestagraph’s area and council facts in your own ChatGPT or Claude.</p>
                <Link
                    href="/use-in-chatgpt-or-claude"
                    className="inline-flex min-h-11 items-center rounded-md bg-(--color-accent-primary) px-5 font-medium text-(--color-on-accent-primary)"
                >
                    How to connect
                </Link>
                <p className="text-sm text-(--color-text-secondary)">
                    Your assistant app sees what it sends us. We keep only anonymous daily totals,
                    shown as “fewer than 10” below 10.
                </p>
            </Container>
        </section>
    );
}
