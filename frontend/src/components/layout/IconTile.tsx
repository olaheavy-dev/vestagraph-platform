import type { ReactNode } from "react";

/**
 * The 40 px rounded tile that holds a line icon (board L-8): radius 10, the sage tint, a lit top edge and a faint ring.
 * TEMPORARY SHAPE: the interface in the plan is `{ icon: IconName }`, drawn with T2's `Icon`. Until T2 merges, the icon is
 * passed in as a node; the merge step turns it into `icon: IconName` and renders `<Icon name={icon} />`.
 */
export function IconTile({ icon }: { icon: ReactNode }) {
    return (
        <span
            aria-hidden="true"
            className="inline-flex size-10 flex-none items-center justify-center rounded-[10px] bg-(--color-bg-tint-sage) text-(--color-accent-primary) shadow-[inset_0_1px_0_var(--color-bg-secondary),inset_0_0_0_1px_var(--color-border-primary)]"
        >
            {icon}
        </span>
    );
}
