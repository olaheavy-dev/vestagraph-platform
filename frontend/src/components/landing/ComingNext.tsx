import { Container } from "@/components/layout/Container";
// "Coming next, with an account" (LAND-05, decision 0046): described, never offered, so the panel holds no link, button or
// field. The items are LAND-05's words.
const ITEMS = ["Cost estimate", "Compare", "Tracking questions and answers per home"];

export function ComingNext() {
    return (
        <section aria-labelledby="coming-next" className="px-4 py-12 md:px-8">
            <Container width="landing">
                <div className="flex flex-col gap-3 rounded-lg border-2 border-(--color-border-complement) bg-(--color-bg-secondary) p-6">
                    <h2 id="coming-next" className="type-section">
                        Coming next, with an account
                    </h2>
                    <p className="font-medium text-(--color-accent-complement)">
                        not available yet
                    </p>
                    <ul className="list-disc pl-5">
                        {ITEMS.map((item) => (
                            <li key={item}>{item}</li>
                        ))}
                    </ul>
                </div>
            </Container>
        </section>
    );
}
