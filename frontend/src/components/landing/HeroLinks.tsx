import Link from "next/link";
import { Icon } from "@/components/art/Icon";

// The links under the search box (board L-4; founder, 30 Nov 2026, W3-2: "Show, link to draft stubs"): Try a sample, the chat, and the
// energy certificate with its sentence. The chat and energy pages are draft stubs until they are built. No link carries a postcode,
// search text or certificate number (LAND-21, LAND-27), and none sits inside the search form, so the form holds the field and Search only.
const LINK =
    "inline-flex min-h-11 items-center gap-2 text-sm font-medium text-link underline underline-offset-3";

export function HeroLinks() {
    return (
        <>
            <div className="flex flex-wrap items-center gap-x-5">
                <Link href="/area#sample" className={LINK}>
                    Try a sample
                </Link>
                <Link href="/chat" className={LINK} aria-describedby="hero-chat-ai">
                    <Icon name="chat" size={18} />
                    <span>Ask about an area in the chat</span>
                    <span
                        aria-hidden="true"
                        className="rounded-full bg-(--color-bg-tertiary) px-2 py-0.5 text-xs font-semibold tracking-[0.04em] text-(--color-accent-complement) no-underline"
                    >
                        AI
                    </span>
                </Link>
                <span id="hero-chat-ai" className="sr-only">
                    Uses AI
                </span>
            </div>
            <div className="flex flex-col">
                <Link
                    href="/energy-certificate"
                    className={`${LINK} self-start`}
                    aria-describedby="hero-energy-note"
                >
                    Check an energy certificate
                </Link>
                <span
                    id="hero-energy-note"
                    className="text-sm leading-normal text-(--color-text-secondary)"
                >
                    Have a certificate number? See what that home’s energy certificate says.
                </span>
            </div>
        </>
    );
}
