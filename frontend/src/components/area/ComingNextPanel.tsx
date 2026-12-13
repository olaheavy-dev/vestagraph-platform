/**
 * "Coming next — not available yet" (AREA-11; the v3 review drops the middot): saving a home, and tracking questions and answers for each
 * home, are described and never offered. No button, link or field. A full-width Quiet Linen/Slate band with the transparent
 * viewing-notebook illustration floating on it, with no box behind it; the picture is decoration (the words say what is coming), so its
 * `alt` is empty.
 */
export function ComingNextPanel() {
    return (
        <section aria-labelledby="coming-next-heading" className="atlas-linen">
            <div className="atlas-rail grid items-center gap-6 py-8 md:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] md:py-10">
                <div className="flex flex-col gap-2">
                    <h2 id="coming-next-heading" className="type-section">
                        Coming next — not available yet
                    </h2>
                    <p className="type-body text-secondary m-0">
                        Saving a home, and tracking questions and answers for each home, are coming
                        next. They are not available yet.
                    </p>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element -- a fixed, pre-sized file in public/, as the landing's illustrations */}
                <img
                    src="/images/viewing-notebook.webp"
                    alt=""
                    width={1320}
                    height={795}
                    loading="lazy"
                    decoding="async"
                    className="h-auto w-full max-w-[20rem] justify-self-center md:justify-self-end"
                />
            </div>
        </section>
    );
}
