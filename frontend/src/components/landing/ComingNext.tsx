import { Container } from "@/components/layout/Container";

// "Coming next" (LAND-05, decision 0046; board L-21, L-22, LW-12; founder's answers W5-2 and W5-3, 30 Nov 2026; v2 design review,
// 12 Dec 2026, issue #581): described, never offered, so the row holds no link, button or field. It is the second borderless row on the
// showcase band, mirrored: the viewing-notebook illustration floats on the band on the left and the words are on the right (the picture
// comes after the words on a phone). The words are the board's without "free" (W5-2). The uppercase eyebrow is replaced by a plain
// "Coming next — not available yet" status mark. The picture is decoration with a name for a screen reader.
export const COMING_NEXT_ALT =
    "A fold-out viewing notebook with a lit terraced home rising from its centre, a cost slip, two floor plans and a question tab";

export function ComingNext() {
    return (
        <section
            aria-labelledby="coming-next"
            className="border-t border-(--color-hairline) py-8 md:py-14"
        >
            <Container
                width="landing"
                className="grid grid-cols-1 items-center gap-6 md:grid-cols-[minmax(0,min(26rem,45%))_minmax(0,1fr)] md:gap-14"
            >
                <div className="min-w-0 max-md:order-last">
                    <picture>
                        <img
                            src="/images/viewing-notebook.webp"
                            alt={COMING_NEXT_ALT}
                            width={1320}
                            height={795}
                            loading="lazy"
                            decoding="async"
                            className="land-art mx-auto max-w-[26rem]"
                        />
                    </picture>
                </div>
                <div className="flex min-w-0 flex-col items-start gap-4">
                    <h2 id="coming-next" className="type-section">
                        Found a home you like?
                    </h2>
                    <span className="land-pill text-(--color-text-secondary)">
                        Coming next — not available yet
                    </span>
                    <p className="m-0 max-w-[34rem] text-lg leading-[1.55] text-(--color-text-secondary)">
                        With an account you’ll be able to build a monthly cost estimate with every
                        assumption shown, compare homes side by side, and keep track of your
                        questions to agents until you decide.
                    </p>
                </div>
            </Container>
        </section>
    );
}
