import Link from "next/link";
import { Icon } from "@/components/art/Icon";
import { Container } from "@/components/layout/Container";

// The links under the search box (board L-4; founder, 30 Nov 2026, W3-2: "Show, link to draft stubs"): Try a sample and the chat, with
// one line that says what is still in development (v2 design review, 12 Dec 2026). The energy certificate link is the forest hero's
// bottom bar (HeroEnergy). The chat page is built (#600) but its server is not, so it opens on "Chat unavailable right now". No
// link carries a postcode, search text or certificate number (LAND-21, LAND-27), and none sits inside the search form, so the form
// holds the field and Search only.
const LINK =
    "inline-flex min-h-11 items-center gap-2 text-sm font-medium underline underline-offset-3";

export function HeroLinks() {
    return (
        <div className="flex flex-col gap-1">
            <div className="flex flex-col items-start md:flex-row md:flex-wrap md:items-center md:gap-x-5">
                <Link href="/area#sample" className={LINK}>
                    Try a sample
                </Link>
                <Link href="/chat" className={LINK}>
                    <Icon name="chat" size={18} />
                    <span>Ask about an area in the chat</span>
                    <span className="sr-only">, </span>
                    <span className="inline-block rounded-md border border-current px-1.5 py-px font-mono text-xs leading-normal no-underline">
                        AI
                    </span>
                </Link>
            </div>
            <p className="m-0 text-sm leading-normal text-(--color-text-secondary)">
                Full results, town and city search, and chat are in development.
            </p>
        </div>
    );
}

/** The energy certificate link, anchored in the bottom bar of the forest hero. The status pill sits outside the link, so the link's name is its words. */
export function HeroEnergy() {
    return (
        <div className="land-energy">
            <Container width="landing" className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <Link
                    href="/energy-certificate"
                    className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-3"
                    aria-describedby="hero-energy-note"
                >
                    Check an energy certificate
                </Link>
                <span className="land-pill">In development</span>
                <span id="hero-energy-note" className="text-sm leading-normal">
                    Have a certificate number? See what that home’s energy certificate says.
                </span>
            </Container>
        </div>
    );
}
