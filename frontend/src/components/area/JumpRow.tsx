import type { Chapter } from "@/lib/area/chapters";

/**
 * The Chapters bar (v3 review, "4 Atlas Chapters"; it replaces the per-topic "Jump to" row of AREA-41): the four chapters, then "Not yet
 * covered" and "How we got this". Each is a real link to its part of the page; choosing one scrolls to that heading (smoothly, or at once
 * under reduced motion) and moves focus to it (`onJump`).
 */
export function JumpRow({
    chapters,
    onJump,
}: {
    chapters: Chapter[];
    onJump: (target: string) => void;
}) {
    const items: { target: string; label: string }[] = [
        ...chapters.map((chapter) => ({ target: `chapter-${chapter.key}`, label: chapter.short })),
        { target: "not-yet-covered", label: "Not yet covered" },
        { target: "how-we-got-this", label: "How we got this" },
    ];
    return (
        <nav
            aria-labelledby="chapters-label"
            className="border-y border-(--color-divider) bg-(--atlas-paper)"
        >
            <div className="atlas-rail flex flex-wrap items-center gap-x-5">
                <p id="chapters-label" className="text-secondary m-0 text-sm">
                    Chapters
                </p>
                <ul role="list" className="m-0 flex list-none flex-wrap gap-x-5 p-0">
                    {items.map((item) => (
                        <li key={item.target}>
                            <a
                                href={`#${item.target}`}
                                className="text-link inline-flex min-h-11 min-w-11 items-center text-sm font-medium no-underline hover:underline"
                                onClick={(event) => {
                                    event.preventDefault();
                                    onJump(item.target);
                                }}
                            >
                                {item.label}
                            </a>
                        </li>
                    ))}
                </ul>
            </div>
        </nav>
    );
}
