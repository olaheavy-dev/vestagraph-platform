import { Container } from "@/components/layout/Container";
// "Questions" (LAND-19). Only the answer the specification carries is written; the other questions exist on the canvas boards
// only, which could not be read, and the photo beside the list waits for #174.
export function Questions() {
    return (
        <section aria-labelledby="questions" className="bg-band py-12">
            <Container width="landing" className="flex flex-col gap-4">
                <h2 id="questions" className="type-section">
                    Questions
                </h2>
                <details className="rounded-lg border border-(--color-border-primary) bg-(--color-bg-secondary) p-4">
                    <summary className="min-h-11 cursor-pointer font-medium">
                        Do you keep my search?
                    </summary>
                    <p className="mt-2">
                        No. What you type, a postcode or a place name, is only used to show your
                        result. We don’t keep it or link it to you.
                    </p>
                </details>
            </Container>
        </section>
    );
}
