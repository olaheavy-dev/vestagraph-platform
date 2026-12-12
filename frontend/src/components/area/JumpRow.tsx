import type { ResultView } from "@/lib/area/view";

/**
 * The "Jump to" row (AREA-41, desktop): Questions to ask and Check in person first, then every topic shown in registry order, then
 * "Not yet covered here". Each is a real link to its part of the page; choosing one moves focus to that heading (`onJump`).
 */
export function JumpRow({ view, onJump }: { view: ResultView; onJump: (target: string) => void }) {
    const items: { target: string; label: string }[] = [
        { target: "questions", label: "Questions to ask" },
        { target: "check", label: "Check in person" },
        ...view.topics.map((row) => ({ target: `topic-${row.key}`, label: row.name })),
        { target: "not-yet-covered", label: "Not yet covered here" },
    ];
    return (
        <nav aria-label="Jump to" className="flex flex-col gap-1">
            <p className="text-secondary m-0 text-sm font-medium">Jump to</p>
            <ul role="list" className="m-0 flex list-none flex-wrap gap-x-4 p-0">
                {items.map((item) => (
                    <li key={item.target}>
                        <a
                            href={`#${item.target}`}
                            className="text-link inline-flex min-h-11 min-w-11 items-center justify-center text-sm font-medium"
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
        </nav>
    );
}
