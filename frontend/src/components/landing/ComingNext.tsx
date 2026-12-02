import { ComingNextArt } from "@/components/art/ComingNextArt";
import { Container } from "@/components/layout/Container";

// "Coming next" (LAND-05, decision 0046; board L-21, L-22, LW-12; founder's answers W5-2 and W5-3, 30 Nov 2026): described, never
// offered, so the panel holds no link, button or field. The words are the board's without "free" (W5-2); the edge is the light
// panel edge as drawn (W5-3), not slate. From 1024 px the scene is at most 420 px (26.25rem) and shrinks first: the words keep at
// least 18rem, so at the larger text sizes no word splits (review F3). The scene beside the words has its own name for a screen reader.
export function ComingNext() {
    return (
        <section aria-labelledby="coming-next" className="pt-8 md:pt-[4.5rem]">
            <Container width="landing">
                <div className="surface-panel rise grid grid-cols-1 items-center gap-3 px-4 py-6 md:gap-10 md:p-10 lg:grid-cols-[minmax(min(100%,18rem),1fr)_minmax(0,26.25rem)]">
                    <div className="flex min-w-0 flex-col gap-3">
                        <p className="eyebrow self-start">COMING NEXT · NOT AVAILABLE YET</p>
                        <h2 id="coming-next" className="type-subsection">
                            Found a home you like?
                        </h2>
                        <p className="leading-[1.55] text-(--color-text-secondary)">
                            With an account you’ll be able to build a monthly cost estimate with
                            every assumption shown, compare homes side by side, and keep track of
                            your questions to agents until you decide.
                        </p>
                    </div>
                    <div className="min-w-0">
                        <ComingNextArt />
                    </div>
                </div>
            </Container>
        </section>
    );
}
