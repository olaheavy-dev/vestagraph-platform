import type { TopicRegistry } from "@/lib/area/types";

/**
 * One loading placeholder per topic (AREA-06): a topic never shows as an empty row while it loads. Each is named for a screen
 * reader ("Loading <topic>") and the bars are decoration.
 */
export function TopicSkeletons({ registry }: { registry: TopicRegistry }) {
    return (
        <ul role="list" className="m-0 flex list-none flex-col gap-3 p-0">
            {registry.topics.map((topic) => (
                <li
                    key={topic.key}
                    data-skeleton
                    className="surface-card flex flex-col gap-2 p-4 motion-safe:animate-pulse"
                >
                    <span className="sr-only">Loading {topic.name}</span>
                    <span
                        aria-hidden="true"
                        className="h-4 w-1/3 rounded-full bg-(--color-bg-tertiary)"
                    />
                    <span
                        aria-hidden="true"
                        className="h-3 w-3/4 rounded-full bg-(--color-bg-tertiary)"
                    />
                </li>
            ))}
        </ul>
    );
}
