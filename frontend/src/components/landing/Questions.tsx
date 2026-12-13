import { Container } from "@/components/layout/Container";
import { PhotoBand } from "./PhotoBand";

// "Questions" (LAND-19; board L-23 to L-25). The first answer is the board's; "Do you keep my search?" is LAND-19's approved
// wording; the other three were drafted from the records and approved by the founder on 30 Nov 2026 (W4-3). The board draws
// the first and third items open, to show both signs. The kitchen photo sits beside the list from `md` and above it on phones (v2 design review, 12 Dec 2026: it is no longer left out on phones).
const QUESTIONS: readonly { question: string; answer: string; open?: boolean }[] = [
    {
        question: "Is it free?",
        answer: "Yes. Checking an area is free and needs no account.",
        open: true,
    },
    {
        question: "Where does the data come from?",
        answer: "From named official and open sources, such as HM Land Registry, the Department for Education, Ofsted, NaPTAN and OpenStreetMap. Each fact shows where it came from and its date, and About the data lists every source.",
    },
    {
        question: "Do you keep my search?",
        answer: "No. What you type, a postcode or a place name, is only used to show your result. We don’t keep it or link it to you.",
        open: true,
    },
    {
        question: "Why England only?",
        answer: "Several of the sources we use cover England only, so England is where our facts are strongest. Wales, Scotland and Northern Ireland aren’t covered yet.",
    },
    {
        question: "Can I save or share the results?",
        answer: "Not yet. A printable summary and a link to share a result are planned, but they aren’t built yet.",
    },
];

export function Questions() {
    return (
        <section aria-labelledby="questions" className="py-8 md:py-16">
            <Container
                width="landing"
                className="grid grid-cols-1 items-start gap-3 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-8 lg:grid-cols-[22.5rem_minmax(0,1fr)] lg:gap-16"
            >
                <div className="flex flex-col gap-6">
                    <h2 id="questions" className="type-section">
                        Questions
                    </h2>
                    <PhotoBand
                        src="/images/02-kitchen-table"
                        widths={[400, 800]}
                        alt="Illustrative photo: a kitchen table by a window with tea, a notebook, house keys and a folded map"
                        height={300}
                        radius="lg"
                        phoneHeight={220}
                        sizes="(min-width: 1024px) 360px, (min-width: 768px) 224px, 100vw"
                    />
                </div>
                <div className="flex flex-col border-t border-(--color-border-secondary)">
                    {QUESTIONS.map(({ question, answer, open }) => (
                        <details
                            key={question}
                            open={open}
                            className="group border-b border-(--color-border-secondary)"
                        >
                            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 text-lg font-medium [&::-webkit-details-marker]:hidden">
                                <span>{question}</span>
                                <span aria-hidden="true" className="text-(--color-text-link)">
                                    <span className="group-open:hidden">+</span>
                                    <span className="hidden group-open:inline">−</span>
                                </span>
                            </summary>
                            <p className="mb-4 max-w-160 text-(--color-text-secondary)">{answer}</p>
                        </details>
                    ))}
                </div>
            </Container>
        </section>
    );
}
